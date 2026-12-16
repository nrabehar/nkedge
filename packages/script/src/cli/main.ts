import { readFileSync } from 'node:fs';
import { stdout } from 'node:process';

import { handle } from './handle';
import { stringify } from './json';

const input = readFileSync(0, 'utf8');
let reply: object;
try {
  reply = handle(JSON.parse(input));
} catch (thrown) {
  reply = {
    ok: false,
    error: {
      code: 'bad-json',
      message: thrown instanceof Error ? thrown.message : 'Unreadable request',
    },
  };
}
stdout.write(`${stringify(reply)}\n`);
