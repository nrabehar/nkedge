import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(
  process.argv[2] ?? '../web/src/features/workbench/library/nks',
);
const base = process.argv[3] ?? 'http://localhost:8090/api/v1';

const META = /^\/\/ @(\w+) (.+)$/gm;
const HEADER =
  /^\s*(indicator|strategy|library|tool)(?:\s+|\s*\(\s*)"((?:[^"\\]|\\.)*)"/m;

const meta = (source) =>
  Object.fromEntries(
    [...source.matchAll(META)].map((match) => [match[1], match[2]]),
  );

const seedOf = (value) => {
  if (!value) return null;
  const pairs = value.split(' ').flatMap((token) => {
    const [name, pair] = token.split('=');
    const [bars, price] = (pair ?? '').split(',').map(Number);
    return name && Number.isFinite(bars) && Number.isFinite(price)
      ? [[name, { bars, price }]]
      : [];
  });
  return pairs.length === 0 ? null : Object.fromEntries(pairs);
};

const entries = [];
for (const area of ['tools', 'indicators']) {
  for (const category of readdirSync(join(root, area))) {
    for (const file of readdirSync(join(root, area, category)).toSorted()) {
      const match = /^(\d+)-(.+)\.nks$/.exec(file);
      if (!match) continue;
      const source = readFileSync(join(root, area, category, file), 'utf8')
        .replace(/\r\n/g, '\n')
        .trim();
      const header = HEADER.exec(source);
      if (!header) throw new Error(`${file}: no header`);
      const info = meta(source);
      entries.push({
        family: header[1],
        slug: match[2],
        category,
        name: header[2],
        source,
        icon: info.icon ?? null,
        seed: seedOf(info.seed),
        enabled: true,
      });
    }
  }
}

if (process.argv.includes('--dry')) {
  console.log(`${entries.length} entries from ${root}`);
  process.exit(0);
}

const response = await fetch(`${base}/admin/library`, {
  method: 'PUT',
  headers: {
    'content-type': 'application/json',
    ...(process.env.NKEDGE_TOKEN
      ? { authorization: `Bearer ${process.env.NKEDGE_TOKEN}` }
      : {}),
  },
  body: JSON.stringify({ entries }),
});
console.log(response.status, await response.text());
process.exit(response.ok ? 0 : 1);
