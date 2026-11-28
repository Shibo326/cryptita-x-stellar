#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, token, Address, Env};

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Escrow,
}

#[contracttype]
#[derive(Clone)]
pub struct Escrow {
    pub client: Address,
    pub freelancer: Address,
    pub amount: i128,
    pub token: Address,
    pub is_funded: bool,
    pub is_completed: bool,
}

#[contract]
pub struct GigPayEscrow;

#[contractimpl]
impl GigPayEscrow {
    pub fn fund(env: Env, client: Address, freelancer: Address, token: Address, amount: i128) {
        client.require_auth();
        let token_client = token::Client::new(&env, &token);
        token_client.transfer(&client, &env.current_contract_address(), &amount);
        let escrow = Escrow {
            client,
            freelancer,
            amount,
            token,
            is_funded: true,
            is_completed: false,
        };
        env.storage().instance().set(&DataKey::Escrow, &escrow);
    }

    pub fn release(env: Env) {
        let mut escrow: Escrow = env.storage().instance().get(&DataKey::Escrow).unwrap();
        escrow.client.require_auth();
        assert!(escrow.is_funded, "not funded");
        assert!(!escrow.is_completed, "already done");
        let token_client = token::Client::new(&env, &escrow.token);
        token_client.transfer(
            &env.current_contract_address(),
            &escrow.freelancer,
            &escrow.amount,
        );
        escrow.is_completed = true;
        env.storage().instance().set(&DataKey::Escrow, &escrow);
    }

    pub fn get_escrow(env: Env) -> Escrow {
        env.storage().instance().get(&DataKey::Escrow).unwrap()
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{
        testutils::Address as _,
        token::{Client as TokenClient, StellarAssetClient},
        Address, Env,
    };

    #[test]
    fn test_fund_and_release() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register(GigPayEscrow, ());
        let client_contract = GigPayEscrowClient::new(&env, &contract_id);

        let client_addr = Address::generate(&env);
        let freelancer_addr = Address::generate(&env);
        let token_admin = Address::generate(&env);

        let token_id = env
            .register_stellar_asset_contract_v2(token_admin.clone())
            .address();
        let token_admin_client = StellarAssetClient::new(&env, &token_id);
        token_admin_client.mint(&client_addr, &1000);

        client_contract.fund(&client_addr, &freelancer_addr, &token_id, &500);

        let escrow = client_contract.get_escrow();
        assert!(escrow.is_funded);
        assert_eq!(escrow.amount, 500);

        client_contract.release();

        let escrow = client_contract.get_escrow();
        assert!(escrow.is_completed);

        let token = TokenClient::new(&env, &token_id);
        assert_eq!(token.balance(&freelancer_addr), 500);
    }
}
