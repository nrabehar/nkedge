import { randomBytes } from 'node:crypto';

const version = process.argv[2] ?? 'v1';
process.stdout.write(
  `VAULT_MASTER_KEYS=${version}:${randomBytes(32).toString('base64')}\n`,
);
