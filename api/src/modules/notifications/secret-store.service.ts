import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { VaultService } from '@core/vault';

const PREFIX = 'notify.';
const valuesSchema = z.record(z.string(), z.string());

export type SecretValues = z.infer<typeof valuesSchema>;

@Injectable()
export class SecretStore {
  constructor(private readonly vault: VaultService) {}

  async save(key: string, values: SecretValues): Promise<void> {
    await this.vault.save(`${PREFIX}${key}`, JSON.stringify(values));
  }

  async read(key: string): Promise<SecretValues> {
    const text = await this.vault.resolve(`{{secret:${PREFIX}${key}}}`);
    return valuesSchema.parse(JSON.parse(String(text)));
  }

  forget(key: string): Promise<void> {
    return this.vault.forget(`${PREFIX}${key}`);
  }
}
