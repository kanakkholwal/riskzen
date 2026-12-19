// Usage: node scripts/build-index.ts  (reads data/raw/{sanctions,peps}.csv, writes data/seed/*.sql)
import { createReadStream, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import Papa from 'papaparse';
import { nameKeys } from '../src/lib/matching/normalise.ts';

const SCHEMAS = new Set(['Person', 'Organization', 'Company', 'LegalEntity']);
// Decision (product): PEPs only for demo markets; the full PEP file is 2M entities, too big for a 6h D1 load.
const PEP_COUNTRIES = new Set(['in', 'gb', 'us', 'ae', 'sg', 'ru']);
const ROWS_PER_INSERT = 40;
const STATEMENTS_PER_FILE = 400;
const OUT = 'data/seed';

type Row = Record<string, string>;
const split = (v: string | undefined) => (v ? v.split(';').filter(Boolean) : []);
const sql = (v: string | null) => (v === null ? 'NULL' : `'${v.replaceAll("'", "''")}'`);

let fileNo = 0;
let statements: string[] = [];
let entityValues: string[] = [];
const keyValues: string[] = [];
const counts = { sanction: 0, pep: 0, keys: 0 };

function flushStatements(force = false) {
	if (statements.length >= STATEMENTS_PER_FILE || (force && statements.length)) {
		writeFileSync(`${OUT}/${String(++fileNo).padStart(4, '0')}_seed.sql`, `${statements.join('\n')}\n`);
		statements = [];
	}
}

function flushRows(force = false) {
	if (entityValues.length >= ROWS_PER_INSERT || (force && entityValues.length)) {
		statements.push(
			`INSERT OR IGNORE INTO entities (id, schema, name, aliases, birth_dates, countries, datasets, programs, kind) VALUES ${entityValues.join(',')};`
		);
		entityValues = [];
	}
	while (keyValues.length >= ROWS_PER_INSERT * 4 || (force && keyValues.length)) {
		const batch = keyValues.splice(0, ROWS_PER_INSERT * 4);
		statements.push(`INSERT OR IGNORE INTO name_keys (key, entity_id) VALUES ${batch.join(',')};`);
	}
	flushStatements(force);
}

function addRow(row: Row, kind: 'sanction' | 'pep') {
	if (!SCHEMAS.has(row.schema)) return;
	const countries = split(row.countries);
	if (kind === 'pep' && !countries.some((c) => PEP_COUNTRIES.has(c))) return;

	const aliases = split(row.aliases).slice(0, 15);
	entityValues.push(
		`(${[
			sql(row.id),
			sql(row.schema),
			sql(row.name),
			sql(JSON.stringify(aliases)),
			sql(JSON.stringify(split(row.birth_date))),
			sql(JSON.stringify(countries)),
			sql(JSON.stringify(split(row.dataset))),
			sql(row.program_ids || null),
			sql(kind)
		].join(',')})`
	);
	const keys = new Set([row.name, ...aliases].flatMap(nameKeys));
	for (const key of keys) keyValues.push(`(${sql(key)},${sql(row.id)})`);
	counts[kind]++;
	counts.keys += keys.size;
	flushRows();
}

function load(path: string, kind: 'sanction' | 'pep') {
	return new Promise<void>((resolve, reject) => {
		Papa.parse<Row>(createReadStream(path), {
			header: true,
			skipEmptyLines: true,
			step: ({ data }) => addRow(data, kind),
			complete: () => resolve(),
			error: reject
		});
	});
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
await load('data/raw/sanctions.csv', 'sanction');
await load('data/raw/peps.csv', 'pep');
flushRows(true);
console.log({ ...counts, files: fileNo });
