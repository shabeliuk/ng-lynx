// The service against the package's own fake phone, and without a native module.
// Runs on the built dist, as an app gets it: `npm run build` first.
import '@angular/compiler';

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { Injector } from '@angular/core';
import { LYNX_NATIVE_MODULES } from 'ng-lynx';
import { LynxSecureStorage, SecureStorageError } from 'ng-lynx-secure-storage';
import { fakeSecureStorage } from 'ng-lynx-secure-storage/testing';

const service = (modules) =>
  Injector.create({
    providers: [
      { provide: LYNX_NATIVE_MODULES, useValue: modules },
      { provide: LynxSecureStorage, useClass: LynxSecureStorage },
    ],
  }).get(LynxSecureStorage);
const code = (expected) => (error) => error instanceof SecureStorageError && error.code === expected;

test('without a native module every method rejects, and nothing is kept elsewhere', async () => {
  for (const modules of [{}, undefined, { NgLynxSecureStorage: null }]) {
    const storage = service(modules);
    for (const call of [
      () => storage.getItem('a'),
      () => storage.setItem('a', 1),
      () => storage.hasItem('a'),
      () => storage.removeItem('a'),
      () => storage.clear(),
    ]) {
      await assert.rejects(call(), (error) => code('unavailable')(error) && /Autolink/.test(error.message));
    }
  }
});

test('values come back as they went in', async () => {
  const phone = fakeSecureStorage();
  const storage = service(phone.modules);
  for (const value of [{ user: 'u1', roles: ['a', 'b'] }, 'text "quoted" ✓', 0, false, null, []]) {
    await storage.setItem('key', value);
    assert.deepEqual(await storage.getItem('key'), value);
  }
  assert.equal(phone.prompts.length, 0);
});

test('hasItem, removeItem and clear', async () => {
  const storage = service(fakeSecureStorage().modules);
  assert.equal(await storage.hasItem('a'), false);
  assert.equal(await storage.getItem('a'), null);
  await storage.setItem('a', null);
  await storage.setItem('b', 2);
  assert.equal(await storage.hasItem('a'), true, 'a stored null is a value');
  await storage.removeItem('a');
  await storage.removeItem('a');
  assert.equal(await storage.hasItem('a'), false);
  await storage.clear();
  assert.equal(await storage.hasItem('b'), false);
});

test('a value behind biometrics prompts on each read, and only then', async () => {
  const phone = fakeSecureStorage();
  const storage = service(phone.modules);
  await storage.setItem('token', 't', { requireBiometrics: true });
  assert.equal(await storage.hasItem('token'), true);
  assert.equal(phone.prompts.length, 0);
  assert.equal(await storage.getItem('token', { reason: ' Sign in ' }), 't');
  assert.equal(await storage.getItem('token', { reason: 'Pay', title: 'Shop', cancelLabel: 'Not now' }), 't');
  assert.deepEqual(phone.prompts, [
    { key: 'token', reason: 'Sign in' },
    { key: 'token', reason: 'Pay', title: 'Shop', cancelLabel: 'Not now' },
  ]);
  await storage.setItem('token', 'plain');
  assert.equal(await storage.getItem('token'), 'plain', 'a plain setItem takes the biometrics away');
});

test('a value behind biometrics needs a reason', async () => {
  const phone = fakeSecureStorage();
  const storage = service(phone.modules);
  await storage.setItem('token', 't', { requireBiometrics: true });
  for (const options of [undefined, {}, { reason: '  ' }]) await assert.rejects(storage.getItem('token', options), TypeError);
  assert.equal(phone.prompts.length, 0);
});

test('every code becomes a SecureStorageError with the message from native', async () => {
  const phone = fakeSecureStorage();
  const storage = service(phone.modules);
  await storage.setItem('token', 't', { requireBiometrics: true });
  for (const each of ['unavailable', 'failed', 'canceled', 'busy', 'lockout', 'notEnrolled', 'denied']) {
    phone.answerNext(each, `native says ${each}`);
    await assert.rejects(
      storage.getItem('token', { reason: 'Sign in' }),
      (error) => code(each)(error) && error.message === `native says ${each}` && error.name === 'SecureStorageError',
    );
  }
  assert.equal(await storage.getItem('token', { reason: 'Sign in' }), 't', 'a refused read keeps the value');
});

test('without biometrics nothing is stored in their place', async () => {
  const phone = fakeSecureStorage();
  const storage = service(phone.modules);
  phone.setBiometrics('notEnrolled');
  await assert.rejects(storage.setItem('token', 't', { requireBiometrics: true }), code('notEnrolled'));
  assert.equal(phone.items.size, 0);
});

test('another face or finger ends the values behind biometrics, and only those', async () => {
  const phone = fakeSecureStorage();
  const storage = service(phone.modules);
  await storage.setItem('token', 't', { requireBiometrics: true });
  await storage.setItem('theme', 'dark');
  phone.enrolAnother();
  assert.equal(await storage.getItem('token', { reason: 'Sign in' }), null);
  assert.equal(await storage.getItem('theme'), 'dark');
});

test('a key or value that cannot be stored is a TypeError', async () => {
  const phone = fakeSecureStorage();
  const storage = service(phone.modules);
  for (const value of [undefined, () => {}, Symbol('s')]) await assert.rejects(storage.setItem('a', value), TypeError);
  for (const key of ['', undefined, 5]) await assert.rejects(storage.getItem(key), TypeError);
  assert.equal(phone.items.size, 0);
});

// The two native halves can't run here. What can be checked is that they still speak the same
// language as src/native.ts and src/types.ts: names, methods, and no code JavaScript doesn't know.
test('the native halves use the module name, methods and codes JavaScript knows', () => {
  const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const union = read('src/types.ts').match(/export type SecureStorageErrorCode =([^;]*);/)[1];
  const known = new Set(['ok', 'needsReason', ...[...union.matchAll(/'(\w+)'/g)].map((m) => m[1])]);
  const manifest = JSON.parse(read('lynx.lib.json')).platforms;

  const ios = read('ios/src/NgLynxSecureStorageModule.m');
  assert.match(read('ios/src/NgLynxSecureStorageModule.h'), /@LynxNativeModule\("NgLynxSecureStorage"\)\s*@interface NgLynxSecureStorageModule/);
  assert.match(read(manifest.ios.podspecPath), /\.name = 'NgLynxSecureStorage'/);
  const java = read(`${manifest.android.sourceDir}/src/main/java/${manifest.android.packageName.replaceAll('.', '/')}/NgLynxSecureStorageModule.java`);
  assert.match(java, /@LynxNativeModule\(name = "NgLynxSecureStorage"\)/);

  const iosCodes = [...ios.matchAll(/(?:Answer\(|return )@"(\w+)"/g)].map((m) => m[1]);
  const javaCodes = [...java.matchAll(/(?:answer\(callback, |finish\(callback, |return )"(\w+)"/g)].map((m) => m[1]);
  for (const [where, codes, source] of [['iOS', iosCodes, ios], ['Android', javaCodes, java]]) {
    assert.ok(codes.length > 8, `${where}: found its codes`);
    for (const each of codes) assert.ok(known.has(each) || each === 'NgLynxSecureStorage', `${where} answers "${each}", which JavaScript doesn't know`);
    for (const method of ['getItem', 'setItem', 'hasItem', 'removeItem', 'clear']) assert.match(source, new RegExp(`\\b${method}\\b`), `${where} has ${method}`);
  }
});
