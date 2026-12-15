import { loadEnv } from './env';
import type { MasterKey } from '../core/vault/vault.crypto';

export interface VaultConfig {
  vault: {
    masterKeys: MasterKey[];
  };
}

export default (): VaultConfig => ({
  vault: { masterKeys: loadEnv().VAULT_MASTER_KEYS },
});
