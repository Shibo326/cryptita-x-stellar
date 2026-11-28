#![no_std]

//! GigPay+ milestone escrow.
//!
//! A client locks the full job budget up front, split into milestones.
//! - Only the client can `release` a milestone (pays the freelancer).
//! - Only the freelancer can `refund` a milestone (returns it to the client).
//! Neither side can take the money alone, so the freelancer knows the money
//! exists and the client knows it only moves when work is approved.

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, token, Address, Env, String,
    Vec,
};

pub const MAX_MILESTONES: u32 = 10;
pub const MAX_TITLE_LEN: u32 = 80;
pub const MAX_PAGE: u32 = 20;

const TTL_THRESHOLD: u32 = 17_280; // ~1 day
const TTL_EXTEND_TO: u32 = 518_400; // ~30 days

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum MilestoneStatus {
    Locked,
    Released,
    Refunded,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Milestone {
    pub title: String,
    pub amount: i128,
    pub status: MilestoneStatus,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Job {
    pub id: u32,
    pub client: Address,
    pub freelancer: Address,
    pub token: Address,
    pub title: String,
    pub milestones: Vec<Milestone>,
    pub ledger: u32,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Count,
    Job(u32),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NoMilestones = 1,
    LengthMismatch = 2,
    InvalidAmount = 3,
    TooManyMilestones = 4,
    JobNotFound = 5,
    BadIndex = 6,
    NotLocked = 7,
    SameParty = 8,
    BadTitle = 9,
}

#[contract]
pub struct GigPay;

fn check_title(t: &String) -> Result<(), Error> {
    if t.len() == 0 || t.len() > MAX_TITLE_LEN {
        return Err(Error::BadTitle);
    }
    Ok(())
}

fn load(env: &Env, id: u32) -> Result<Job, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Job(id))
        .ok_or(Error::JobNotFound)
}

fn save(env: &Env, job: &Job) {
    let key = DataKey::Job(job.id);
    env.storage().persistent().set(&key, job);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
}

/// Validates that milestone `index` is still locked and marks it with `to`.
fn settle(job: &mut Job, index: u32, to: MilestoneStatus) -> Result<i128, Error> {
    let mut m = job.milestones.get(index).ok_or(Error::BadIndex)?;
    if m.status != MilestoneStatus::Locked {
        return Err(Error::NotLocked);
    }
    m.status = to;
    let amount = m.amount;
    job.milestones.set(index, m);
    Ok(amount)
}

#[contractimpl]
impl GigPay {
    /// Client creates a job and locks the sum of all milestone amounts in escrow.
    pub fn create_job(
        env: Env,
        client: Address,
        freelancer: Address,
        token: Address,
        title: String,
        titles: Vec<String>,
        amounts: Vec<i128>,
    ) -> Result<u32, Error> {
        client.require_auth();

        if client == freelancer {
            return Err(Error::SameParty);
        }
        check_title(&title)?;
        let n = titles.len();
        if n == 0 {
            return Err(Error::NoMilestones);
        }
        if n > MAX_MILESTONES {
            return Err(Error::TooManyMilestones);
        }
        if n != amounts.len() {
            return Err(Error::LengthMismatch);
        }

        let mut milestones = Vec::new(&env);
        let mut total: i128 = 0;
        for i in 0..n {
            let t = titles.get(i).unwrap();
            let a = amounts.get(i).unwrap();
            check_title(&t)?;
            if a <= 0 {
                return Err(Error::InvalidAmount);
            }
            total = total.checked_add(a).ok_or(Error::InvalidAmount)?;
            milestones.push_back(Milestone {
                title: t,
                amount: a,
                status: MilestoneStatus::Locked,
            });
        }

        token::Client::new(&env, &token).transfer(&client, &env.current_contract_address(), &total);

        let id = Self::job_count(env.clone());
        let job = Job {
            id,
            client: client.clone(),
            freelancer: freelancer.clone(),
            token,
            title,
            milestones,
            ledger: env.ledger().sequence(),
        };
        save(&env, &job);
        env.storage().instance().set(&DataKey::Count, &(id + 1));

        env.events()
            .publish((symbol_short!("created"), client, freelancer), (id, total));
        Ok(id)
    }

    /// Client approves milestone `index`: funds go to the freelancer.
    pub fn release(env: Env, job_id: u32, index: u32) -> Result<i128, Error> {
        let mut job = load(&env, job_id)?;
        job.client.require_auth();
        let amount = settle(&mut job, index, MilestoneStatus::Released)?;
        token::Client::new(&env, &job.token).transfer(
            &env.current_contract_address(),
            &job.freelancer,
            &amount,
        );
        save(&env, &job);
        env.events()
            .publish((symbol_short!("released"), job_id, index), amount);
        Ok(amount)
    }

    /// Freelancer gives milestone `index` back: funds return to the client.
    pub fn refund(env: Env, job_id: u32, index: u32) -> Result<i128, Error> {
        let mut job = load(&env, job_id)?;
        job.freelancer.require_auth();
        let amount = settle(&mut job, index, MilestoneStatus::Refunded)?;
        token::Client::new(&env, &job.token).transfer(
            &env.current_contract_address(),
            &job.client,
            &amount,
        );
        save(&env, &job);
        env.events()
            .publish((symbol_short!("refunded"), job_id, index), amount);
        Ok(amount)
    }

    pub fn get_job(env: Env, job_id: u32) -> Result<Job, Error> {
        load(&env, job_id)
    }

    pub fn job_count(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::Count).unwrap_or(0)
    }

    /// Newest jobs first, up to `limit` (capped at 20).
    pub fn latest_jobs(env: Env, limit: u32) -> Vec<Job> {
        let total = Self::job_count(env.clone());
        let take = limit.min(MAX_PAGE).min(total);
        let mut out = Vec::new(&env);
        for i in 0..take {
            if let Ok(job) = load(&env, total - 1 - i) {
                out.push_back(job);
            }
        }
        out
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::testutils::Address as _;
    use soroban_sdk::token::{StellarAssetClient, TokenClient};
    use soroban_sdk::vec;

    struct Setup<'a> {
        env: Env,
        gig: GigPayClient<'a>,
        token: TokenClient<'a>,
        client: Address,
        freelancer: Address,
    }

    fn setup() -> Setup<'static> {
        let env = Env::default();
        env.mock_all_auths();
        let admin = Address::generate(&env);
        let sac = env.register_stellar_asset_contract_v2(admin);
        let token_addr = sac.address();
        let client = Address::generate(&env);
        let freelancer = Address::generate(&env);
        StellarAssetClient::new(&env, &token_addr).mint(&client, &1_000);
        let gig_id = env.register(GigPay, ());
        Setup {
            gig: GigPayClient::new(&env, &gig_id),
            token: TokenClient::new(&env, &token_addr),
            client,
            freelancer,
            env,
        }
    }

    fn s(env: &Env, v: &str) -> String {
        String::from_str(env, v)
    }

    fn create(t: &Setup) -> u32 {
        let e = &t.env;
        t.gig.create_job(
            &t.client,
            &t.freelancer,
            &t.token.address,
            &s(e, "Logo design"),
            &vec![e, s(e, "Sketches"), s(e, "Final files")],
            &vec![e, 300_i128, 200_i128],
        )
    }

    #[test]
    fn create_locks_total_budget() {
        let t = setup();
        let id = create(&t);
        assert_eq!(id, 0);
        assert_eq!(t.gig.job_count(), 1);
        assert_eq!(t.token.balance(&t.client), 500);
        assert_eq!(t.token.balance(&t.gig.address), 500);
        let job = t.gig.get_job(&0);
        assert_eq!(job.milestones.len(), 2);
        assert_eq!(job.milestones.get(0).unwrap().status, MilestoneStatus::Locked);
    }

    #[test]
    fn release_pays_freelancer_and_needs_client_auth() {
        let t = setup();
        create(&t);
        assert_eq!(t.gig.release(&0, &0), 300);
        let auths = t.env.auths();
        assert_eq!(auths[0].0, t.client);
        assert_eq!(t.token.balance(&t.freelancer), 300);
        assert_eq!(t.token.balance(&t.gig.address), 200);
        assert_eq!(
            t.gig.get_job(&0).milestones.get(0).unwrap().status,
            MilestoneStatus::Released
        );
    }

    #[test]
    fn refund_returns_to_client_and_needs_freelancer_auth() {
        let t = setup();
        create(&t);
        assert_eq!(t.gig.refund(&0, &1), 200);
        let auths = t.env.auths();
        assert_eq!(auths[0].0, t.freelancer);
        assert_eq!(t.token.balance(&t.client), 700);
        assert_eq!(
            t.gig.get_job(&0).milestones.get(1).unwrap().status,
            MilestoneStatus::Refunded
        );
    }

    #[test]
    fn cannot_settle_twice_or_bad_index() {
        let t = setup();
        create(&t);
        t.gig.release(&0, &0);
        assert_eq!(t.gig.try_release(&0, &0), Err(Ok(Error::NotLocked)));
        assert_eq!(t.gig.try_refund(&0, &0), Err(Ok(Error::NotLocked)));
        assert_eq!(t.gig.try_release(&0, &5), Err(Ok(Error::BadIndex)));
        assert_eq!(t.gig.try_release(&9, &0), Err(Ok(Error::JobNotFound)));
    }

    #[test]
    fn validates_input() {
        let t = setup();
        let e = &t.env;
        let ok_title = s(e, "Job");
        let one = vec![e, s(e, "M1")];
        assert_eq!(
            t.gig.try_create_job(&t.client, &t.client, &t.token.address, &ok_title, &one, &vec![e, 1_i128]),
            Err(Ok(Error::SameParty))
        );
        assert_eq!(
            t.gig.try_create_job(&t.client, &t.freelancer, &t.token.address, &ok_title, &Vec::new(e), &Vec::new(e)),
            Err(Ok(Error::NoMilestones))
        );
        assert_eq!(
            t.gig.try_create_job(&t.client, &t.freelancer, &t.token.address, &ok_title, &one, &vec![e, 1_i128, 2_i128]),
            Err(Ok(Error::LengthMismatch))
        );
        assert_eq!(
            t.gig.try_create_job(&t.client, &t.freelancer, &t.token.address, &ok_title, &one, &vec![e, 0_i128]),
            Err(Ok(Error::InvalidAmount))
        );
        assert_eq!(
            t.gig.try_create_job(&t.client, &t.freelancer, &t.token.address, &s(e, ""), &one, &vec![e, 1_i128]),
            Err(Ok(Error::BadTitle))
        );
        // nothing moved
        assert_eq!(t.token.balance(&t.client), 1_000);
    }

    #[test]
    fn latest_jobs_newest_first() {
        let t = setup();
        create(&t);
        create(&t);
        let page = t.gig.latest_jobs(&10);
        assert_eq!(page.len(), 2);
        assert_eq!(page.get(0).unwrap().id, 1);
    }
}
