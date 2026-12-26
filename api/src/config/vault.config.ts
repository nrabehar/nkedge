import { loadEnv } from './env';
import type { MasterKey } from './master-keys';

export interface VaultConfig {
  vault: {
    masterKeys: MasterKey[];
  };
}

export default (): VaultConfig => ({
  vault: { masterKeys: loadEnv().VAULT_MASTER_KEYS },
});
