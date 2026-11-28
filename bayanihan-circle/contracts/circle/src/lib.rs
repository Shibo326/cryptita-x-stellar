#![no_std]

//! Bayanihan Circle: a paluwagan (rotating savings group) on Soroban.
//!
//! - An organizer creates a circle: a name, a fixed `amount` per round, and an
//!   ordered list of members. The order is the payout order.
//! - Each round, every member contributes `amount` ("hulog"). The contract
//!   holds the money, not the organizer.
//! - When the last member of the round pays, the contract automatically sends
//!   the whole pot (`amount * members`) to that round's member.
//! - After every member has received the pot once, the circle is completed.

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, token, Address, Env, String,
    Vec,
};

pub const MIN_MEMBERS: u32 = 2;
pub const MAX_MEMBERS: u32 = 12;
pub const MAX_NAME_LEN: u32 = 60;
pub const MAX_PAGE: u32 = 20;

const TTL_THRESHOLD: u32 = 17_280; // ~1 day of ledgers
const TTL_EXTEND_TO: u32 = 518_400; // ~30 days of ledgers

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Payout {
    pub round: u32,
    pub to: Address,
    pub amount: i128,
    pub ledger: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Circle {
    pub id: u32,
    pub name: String,
    pub organizer: Address,
    pub token: Address,
    /// Payout order: members[r] receives the pot of round r.
    pub members: Vec<Address>,
    /// Contribution per member per round, in the token's smallest unit.
    pub amount: i128,
    /// Current round (0-based). Equals members.len() once completed.
    pub round: u32,
    /// Members who already paid in the current round.
    pub paid: Vec<Address>,
    pub payouts: Vec<Payout>,
    pub completed: bool,
    pub ledger: u32,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Count,
    Circle(u32),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    BadName = 1,
    TooFewMembers = 2,
    TooManyMembers = 3,
    DuplicateMember = 4,
    InvalidAmount = 5,
    CircleNotFound = 6,
    NotMember = 7,
    AlreadyPaid = 8,
    Completed = 9,
}

fn load(env: &Env, id: u32) -> Result<Circle, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Circle(id))
        .ok_or(Error::CircleNotFound)
}

fn save(env: &Env, c: &Circle) {
    let key = DataKey::Circle(c.id);
    env.storage().persistent().set(&key, c);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
}

#[contract]
pub struct BayanihanCircle;

#[contractimpl]
impl BayanihanCircle {
    /// Create a circle. `members` order is the payout order. Returns the circle id.
    pub fn create_circle(
        env: Env,
        organizer: Address,
        token: Address,
        name: String,
        members: Vec<Address>,
        amount: i128,
    ) -> Result<u32, Error> {
        organizer.require_auth();

        if name.len() == 0 || name.len() > MAX_NAME_LEN {
            return Err(Error::BadName);
        }
        let n = members.len();
        if n < MIN_MEMBERS {
            return Err(Error::TooFewMembers);
        }
        if n > MAX_MEMBERS {
            return Err(Error::TooManyMembers);
        }
        for i in 0..n {
            for j in (i + 1)..n {
                if members.get(i).unwrap() == members.get(j).unwrap() {
                    return Err(Error::DuplicateMember);
                }
            }
        }
        if amount <= 0 || amount.checked_mul(n as i128).is_none() {
            return Err(Error::InvalidAmount);
        }

        let id = Self::circle_count(env.clone());
        let circle = Circle {
            id,
            name,
            organizer: organizer.clone(),
            token,
            members,
            amount,
            round: 0,
            paid: Vec::new(&env),
            payouts: Vec::new(&env),
            completed: false,
            ledger: env.ledger().sequence(),
        };
        save(&env, &circle);
        env.storage().instance().set(&DataKey::Count, &(id + 1));
        env.events()
            .publish((symbol_short!("created"), organizer), id);
        Ok(id)
    }

    /// A member pays this round's hulog. If they are the last one to pay,
    /// the pot is sent to this round's member right away.
    /// Returns true when this contribution triggered a payout.
    pub fn contribute(env: Env, circle_id: u32, member: Address) -> Result<bool, Error> {
        member.require_auth();
        let mut c = load(&env, circle_id)?;
        if c.completed {
            return Err(Error::Completed);
        }
        if !c.members.contains(&member) {
            return Err(Error::NotMember);
        }
        if c.paid.contains(&member) {
            return Err(Error::AlreadyPaid);
        }

        let tok = token::Client::new(&env, &c.token);
        tok.transfer(&member, &env.current_contract_address(), &c.amount);
        c.paid.push_back(member.clone());
        env.events()
            .publish((symbol_short!("hulog"), circle_id, member), c.round);

        let n = c.members.len();
        let mut paid_out = false;
        if c.paid.len() == n {
            let to = c.members.get(c.round).unwrap();
            let pot = c.amount * n as i128; // overflow checked at creation
            tok.transfer(&env.current_contract_address(), &to, &pot);
            c.payouts.push_back(Payout {
                round: c.round,
                to: to.clone(),
                amount: pot,
                ledger: env.ledger().sequence(),
            });
            env.events()
                .publish((symbol_short!("payout"), circle_id, to), pot);
            c.round += 1;
            c.paid = Vec::new(&env);
            if c.round == n {
                c.completed = true;
            }
            paid_out = true;
        }

        save(&env, &c);
        Ok(paid_out)
    }

    pub fn get_circle(env: Env, circle_id: u32) -> Result<Circle, Error> {
        load(&env, circle_id)
    }

    pub fn circle_count(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::Count).unwrap_or(0)
    }

    /// Newest circles first, up to `limit` (capped at 20).
    pub fn latest_circles(env: Env, limit: u32) -> Vec<Circle> {
        let total = Self::circle_count(env.clone());
        let take = limit.min(MAX_PAGE).min(total);
        let mut out = Vec::new(&env);
        for i in 0..take {
            if let Ok(c) = load(&env, total - 1 - i) {
                out.push_back(c);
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

    struct T<'a> {
        env: Env,
        bc: BayanihanCircleClient<'a>,
        token: TokenClient<'a>,
        org: Address,
        a: Address,
        b: Address,
        c: Address,
    }

    fn setup() -> T<'static> {
        let env = Env::default();
        env.mock_all_auths();
        let admin = Address::generate(&env);
        let sac = env.register_stellar_asset_contract_v2(admin);
        let token_addr = sac.address();
        let mint = StellarAssetClient::new(&env, &token_addr);
        let org = Address::generate(&env);
        let a = Address::generate(&env);
        let b = Address::generate(&env);
        let c = Address::generate(&env);
        for m in [&a, &b, &c] {
            mint.mint(m, &1_000);
        }
        let id = env.register(BayanihanCircle, ());
        T {
            bc: BayanihanCircleClient::new(&env, &id),
            token: TokenClient::new(&env, &token_addr),
            org,
            a,
            b,
            c,
            env,
        }
    }

    fn create(t: &T) -> u32 {
        t.bc.create_circle(
            &t.org,
            &t.token.address,
            &String::from_str(&t.env, "Barkada"),
            &vec![&t.env, t.a.clone(), t.b.clone(), t.c.clone()],
            &100,
        )
    }

    #[test]
    fn last_hulog_of_round_pays_the_pot() {
        let t = setup();
        let id = create(&t);
        assert_eq!(id, 0);
        assert!(!t.bc.contribute(&id, &t.b));
        assert!(!t.bc.contribute(&id, &t.c));
        assert_eq!(t.token.balance(&t.bc.address), 200);
        assert!(t.bc.contribute(&id, &t.a));
        // a is first in order and receives the 300 pot
        assert_eq!(t.token.balance(&t.a), 1_000 - 100 + 300);
        assert_eq!(t.token.balance(&t.bc.address), 0);
        let c = t.bc.get_circle(&id);
        assert_eq!(c.round, 1);
        assert_eq!(c.paid.len(), 0);
        assert_eq!(c.payouts.len(), 1);
        assert_eq!(c.payouts.get(0).unwrap().to, t.a);
        assert_eq!(c.payouts.get(0).unwrap().amount, 300);
    }

    #[test]
    fn full_cycle_completes_and_everyone_breaks_even() {
        let t = setup();
        let id = create(&t);
        for _ in 0..3 {
            for m in [&t.a, &t.b, &t.c] {
                t.bc.contribute(&id, m);
            }
        }
        let c = t.bc.get_circle(&id);
        assert!(c.completed);
        assert_eq!(c.round, 3);
        assert_eq!(c.payouts.get(2).unwrap().to, t.c);
        for m in [&t.a, &t.b, &t.c] {
            assert_eq!(t.token.balance(m), 1_000);
        }
        assert_eq!(t.bc.try_contribute(&id, &t.a), Err(Ok(Error::Completed)));
    }

    #[test]
    fn contribute_requires_member_auth() {
        let t = setup();
        let id = create(&t);
        t.bc.contribute(&id, &t.b);
        let auths = t.env.auths();
        assert_eq!(auths.len(), 1);
        assert_eq!(auths[0].0, t.b);
    }

    #[test]
    fn rejects_outsiders_and_double_hulog() {
        let t = setup();
        let id = create(&t);
        assert_eq!(t.bc.try_contribute(&id, &t.org), Err(Ok(Error::NotMember)));
        t.bc.contribute(&id, &t.a);
        assert_eq!(t.bc.try_contribute(&id, &t.a), Err(Ok(Error::AlreadyPaid)));
        assert_eq!(t.bc.try_contribute(&7, &t.a), Err(Ok(Error::CircleNotFound)));
        // nothing extra was taken
        assert_eq!(t.token.balance(&t.a), 900);
    }

    #[test]
    fn validates_new_circles() {
        let t = setup();
        let e = &t.env;
        let name = String::from_str(e, "C");
        let tok = &t.token.address;
        assert_eq!(
            t.bc.try_create_circle(&t.org, tok, &String::from_str(e, ""), &vec![e, t.a.clone(), t.b.clone()], &1),
            Err(Ok(Error::BadName))
        );
        assert_eq!(
            t.bc.try_create_circle(&t.org, tok, &name, &vec![e, t.a.clone()], &1),
            Err(Ok(Error::TooFewMembers))
        );
        assert_eq!(
            t.bc.try_create_circle(&t.org, tok, &name, &vec![e, t.a.clone(), t.a.clone()], &1),
            Err(Ok(Error::DuplicateMember))
        );
        assert_eq!(
            t.bc.try_create_circle(&t.org, tok, &name, &vec![e, t.a.clone(), t.b.clone()], &0),
            Err(Ok(Error::InvalidAmount))
        );
        let mut many = Vec::new(e);
        for _ in 0..13 {
            many.push_back(Address::generate(e));
        }
        assert_eq!(
            t.bc.try_create_circle(&t.org, tok, &name, &many, &1),
            Err(Ok(Error::TooManyMembers))
        );
        assert_eq!(t.bc.circle_count(), 0);
    }

    #[test]
    fn latest_circles_newest_first() {
        let t = setup();
        create(&t);
        create(&t);
        let page = t.bc.latest_circles(&10);
        assert_eq!(page.len(), 2);
        assert_eq!(page.get(0).unwrap().id, 1);
        assert_eq!(t.bc.circle_count(), 2);
    }
}
