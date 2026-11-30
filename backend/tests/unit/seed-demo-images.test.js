import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { runImageSeed } from '../../src/scripts/seed-demo-images.js';

const png = Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]);
function fakeApi() {
  const categories = Object.keys({ excavadoras:1,retroexcavadoras:1,'cargadores-frontales':1,bulldozers:1,motoniveladoras:1,'rodillos-compactadores':1,gruas:1,minicargadores:1 }).map((slug, i) => ({ _id:`cat${i}`, slug }));
  const machines = categories.flatMap((c, i) => [1,2].map((n) => ({ _id:`m${i}-${n}`, code:`DEMO-${i}-${n}`, categoryId:c._id, images:[] }))).concat([{ _id:'other', code:'REAL-1', categoryId:'cat0', images:[] }]);
  const state = structuredClone(machines);
  const calls = [];
  const fetchImpl = async (input, options = {}) => {
    const url = new URL(input); const method = options.method || 'GET'; calls.push({ path:url.pathname, method });
    const page = Number(url.searchParams.get('page') || 1);
    if (url.pathname.endsWith('/categories')) return Response.json({ success:true, data:page === 1 ? categories.slice(0,4) : categories.slice(4), pagination:{ totalPages:2 } });
    if (url.pathname.endsWith('/machines') && method === 'GET') return Response.json({ success:true, data:page === 1 ? machines.slice(0,10) : machines.slice(10), pagination:{ totalPages:2 } });
    if (url.pathname.endsWith('/auth/login')) return Response.json({ success:true, data:{ accessToken:'secret-token', user:{ role:'ADMIN' } } });
    if (url.pathname.endsWith('/uploads/images')) return Response.json({ success:true, data:{ url:'https://res.cloudinary.com/demo/image/upload/test.png', publicId:'test' } }, { status:201 });
    const id = decodeURIComponent(url.pathname.split('/').at(-1)); const machine = state.find((m) => m._id === id);
    if (!machine) return Response.json({ success:false, message:'missing' }, { status:404 });
    if (method === 'PUT') machine.images = JSON.parse(options.body).images;
    return Response.json({ success:true, data:machine });
  };
  return { fetchImpl, calls, state };
}

async function setup(t) {
  const imageDir = await mkdtemp(path.join(os.tmpdir(), 'hm-demo-images-'));
  await writeFile(path.join(imageDir, 'excavadora.png'), png);
  t.after(() => rm(imageDir, { recursive:true, force:true }));
  return imageDir;
}

test('preview paginates resources and performs no write or login', async (t) => {
  const imageDir = await setup(t); const api = fakeApi(); const logs = [];
  await runImageSeed({ imageDir, fetchImpl:api.fetchImpl, log:(line) => logs.push(line) });
  assert.equal(api.calls.some((call) => ['POST','PUT','DELETE'].includes(call.method)), false);
  assert.equal(api.calls.some((call) => call.path.endsWith('/auth/login')), false);
  assert.equal(api.calls.filter((call) => call.path.endsWith('/categories')).length, 2);
  assert.equal(api.calls.filter((call) => call.path.endsWith('/machines') && call.method === 'GET').length, 2);
  assert.ok(logs.some((line) => line.includes('retroexcavadora')));
});

test('apply uploads once, modifies only DEMO machines, verifies GET and is idempotent', async (t) => {
  const imageDir = await setup(t); const api = fakeApi(); const logs = [];
  const options = { imageDir, fetchImpl:api.fetchImpl, apply:true, confirm:true, credentials:{ email:'admin@example.test', password:'private' }, log:(line) => logs.push(line) };
  await runImageSeed(options);
  assert.equal(api.calls.filter((call) => call.path.endsWith('/uploads/images')).length, 1);
  assert.equal(api.state.filter((m) => m.code.startsWith('DEMO-') && m.categoryId === 'cat0' && m.images.length).length, 2);
  assert.deepEqual(api.state.find((m) => m._id === 'other').images, []);
  assert.equal(api.calls.filter((call) => call.method === 'PUT').length, 2);
  assert.ok(logs.some((line) => line.includes('asociación verificada')));
  await runImageSeed(options);
  assert.equal(api.calls.filter((call) => call.path.endsWith('/uploads/images')).length, 1);
  assert.equal(api.calls.filter((call) => call.method === 'PUT').length, 2);
});

test('uncertain upload is not retried and no credentials or token are persisted', async (t) => {
  const imageDir = await setup(t); const api = fakeApi(); let uploadAttempts = 0;
  const fetchImpl = async (input, options) => {
    if (String(input).endsWith('/uploads/images')) { uploadAttempts++; throw new TypeError('connection lost'); }
    return api.fetchImpl(input, options);
  };
  const options = { imageDir, fetchImpl, apply:true, confirm:true, credentials:{ email:'admin@example.test', password:'secret-password' }, log:() => {} };
  await runImageSeed(options);
  await runImageSeed(options);
  assert.equal(uploadAttempts, 1);
  const manifest = await readFile(path.join(imageDir, '.seed-demo-images.json'), 'utf8');
  assert.ok(manifest.includes('uploading'));
  assert.ok(!manifest.includes('secret-password'));
  assert.ok(!manifest.includes('secret-token'));
});

test('apply requires explicit confirmation before login or mutation', async (t) => {
  const imageDir = await setup(t); const api = fakeApi();
  await assert.rejects(runImageSeed({ imageDir, fetchImpl:api.fetchImpl, apply:true, credentials:{ email:'a', password:'b' } }), /confirmación explícita/);
  assert.equal(api.calls.some((call) => call.path.endsWith('/auth/login')), false);
});
