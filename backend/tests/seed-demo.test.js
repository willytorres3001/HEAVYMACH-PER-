import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

test('seed-demo defaults to a no-connection preview',()=>{
 const backend=resolve(dirname(fileURLToPath(import.meta.url)),'..');
 const result=spawnSync(process.execPath,['src/scripts/seed-demo.js'],{cwd:backend,encoding:'utf8',env:{...process.env,NODE_ENV:'test',MONGODB_URI:''}});
 assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/preview-only/);assert.match(result.stdout,/"machines": 16/);assert.match(result.stdout,/"categories": 8/);
});
