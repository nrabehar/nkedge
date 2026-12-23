import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';

import { Client } from 'pg';

const { values } = parseArgs({
  options: {
    relation: { type: 'string', default: 'owner' },
    email: { type: 'string' },
    days: { type: 'string', default: '1' },
    note: { type: 'string', default: '' },
  },
});

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
const origin = (process.env.PUBLIC_ORIGIN ?? 'http://localhost:8090').replace(
  /\/$/,
  '',
);
const days = Number(values.days);
if (!Number.isFinite(days) || days <= 0 || days > 90) {
  throw new Error('--days must be between 1 and 90');
}

const code = `nki_${randomBytes(32).toString('base64url')}`;
const hash = createHash('sha256').update(code, 'utf8').digest('hex');
const grants = [
  { objectType: 'platform', objectId: 'root', relation: values.relation },
];

const client = new Client({ connectionString: url });
await client.connect();
try {
  await client.query(
    `INSERT INTO auth.invitations (id, code_hash, email, note, grants, max_uses, uses, expires_at)
     VALUES ($1, $2, $3, $4, $5, 1, 0, now() + make_interval(days => $6))`,
    [
      randomUUID(),
      hash,
      values.email?.toLowerCase() ?? null,
      values.note,
      JSON.stringify(grants),
      days,
    ],
  );
} finally {
  await client.end();
}

process.stdout.write(
  `Invitation for platform#${values.relation}, single use, valid ${days} day(s):\n${origin}/invite/${code}\n`,
);
