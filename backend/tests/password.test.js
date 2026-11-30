import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, comparePassword, validatePassword } from '../src/utils/password.js';

test('password hashes are asynchronous, salted and verifiable', async () => {
  const hash = await hashPassword('correct horse battery', 8);
  assert.notEqual(hash, 'correct horse battery');
  assert.match(hash, /^\$2[aby]\$08\$/);
  assert.equal(await comparePassword('correct horse battery', hash), true);
  assert.equal(await comparePassword('incorrect horse battery', hash), false);
});

test('password policy counts Unicode characters and caps bcrypt UTF-8 bytes', async () => {
  assert.throws(() => validatePassword('short'), /8 caracteres/);
  assert.throws(() => validatePassword('😀'.repeat(19)), /72 bytes/);
  await assert.rejects(hashPassword('$2b$12$' + 'a'.repeat(53), 8), /hash como contraseña/);
  await assert.rejects(hashPassword('long enough password', 7), /entre 8 y 14/);
});
