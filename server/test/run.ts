import 'dotenv/config';
import { execFileSync } from 'node:child_process';

import { assertTestUrl } from './database.js';

const url = process.env.TEST_DATABASE_URL ?? '';
process.env.DEVELOPMENT_DATABASE_URL = process.env.DATABASE_URL ?? '';
assertTestUrl(url);
process.env.DATABASE_URL = url;
execFileSync('prisma', ['migrate', 'deploy'], { stdio: 'inherit' });
execFileSync(
	'vitest',
	['run', '--no-file-parallelism', ...process.argv.slice(2)],
	{ stdio: 'inherit' },
);
