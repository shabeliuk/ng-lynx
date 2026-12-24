// The service against the package's own fake phone, and without a native module.
// Runs on the built dist, as an app gets it: `npm run build` first.
import '@angular/compiler';

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { Injector } from '@angular/core';
import { LYNX_NATIVE_MODULES } from 'ng-lynx';
import { BiometricsError, LynxBiometrics } from 'ng-lynx-biometrics';
import { fakeBiometrics } from 'ng-lynx-biometrics/testing';

const service = (modules) =>
  Injector.create({
    providers: [
      { provide: LYNX_NATIVE_MODULES, useValue: modules },
      { provide: LynxBiometrics, useClass: LynxBiometrics },
    ],
  }).get(LynxBiometrics);
const code = (expected) => (error) => error instanceof BiometricsError && error.code === expected;

test('without a native module it says so, and never throws', async () => {
  for (const modules of [{}, undefined, { NgLynxBiometrics: null }]) {
    const biometrics = service(modules);
    assert.deepEqual(await biometrics.availability(), { type: 'none', status: 'unavailable', deviceCredential: false });
    await assert.rejects(biometrics.authenticate({ reason: 'Unlock' }), (error) => code('unavailable')(error) && /Autolink/.test(error.message));
  }
});

test('availability comes from the phone, and is asked again each time', async () => {
  const phone = fakeBiometrics();
  const biometrics = service(phone.modules);
  assert.deepEqual(await biometrics.availability(), { type: 'faceID', status: 'ready', deviceCredential: true });
  phone.setAvailability({ status: 'notEnrolled' });
  assert.equal((await biometrics.availability()).status, 'notEnrolled');
});

test('authenticate resolves, and sends only the options that are set', async () => {
  const phone = fakeBiometrics();
  const biometrics = service(phone.modules);
  assert.equal(await biometrics.authenticate({ reason: ' Unlock your notes ' }), undefined);
  await biometrics.authenticate({ reason: 'Pay', title: 'Shop', cancelLabel: 'Not now', allowDeviceCredential: true });
  assert.deepEqual(phone.prompts, [
    { reason: 'Unlock your notes', allowDeviceCredential: false },
    { reason: 'Pay', allowDeviceCredential: true, title: 'Shop', cancelLabel: 'Not now' },
  ]);
});

test('every code becomes a BiometricsError with the message from native', async () => {
  const phone = fakeBiometrics();
  const biometrics = service(phone.modules);
  for (const each of ['canceled', 'failed', 'busy', 'notEnrolled', 'lockout', 'denied', 'unavailable']) {
    phone.answerNext(each, `native says ${each}`);
    await assert.rejects(
      biometrics.authenticate({ reason: 'Unlock' }),
      (error) => code(each)(error) && error.message === `native says ${each}` && error.name === 'BiometricsError',
    );
  }
  assert.equal(phone.prompts.length, 2, 'only canceled and failed had shown a prompt');
});

test('an empty reason is a TypeError, before any prompt', async () => {
  const phone = fakeBiometrics();
  const biometrics = service(phone.modules);
  for (const options of [undefined, {}, { reason: '' }, { reason: '  ' }]) {
    await assert.rejects(biometrics.authenticate(options), TypeError);
  }
  assert.equal(phone.prompts.length, 0);
});

test('the fake lets a passcode stand in for biometrics that are locked', async () => {
  const phone = fakeBiometrics({ status: 'lockout' });
  const biometrics = service(phone.modules);
  await assert.rejects(biometrics.authenticate({ reason: 'Unlock' }), code('lockout'));
  await biometrics.authenticate({ reason: 'Unlock', allowDeviceCredential: true });
});

// The two native halves can't run here. What can be checked is that they still speak the same
// language as src/native.ts and src/types.ts: names, methods, and no code JavaScript doesn't know.
test('the native halves use the module name, methods and codes JavaScript knows', () => {
  const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const types = read('src/types.ts');
  const union = (name) => [...types.match(new RegExp(`export type ${name} =([^;]*);`))[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  const known = new Set(['ok', ...union('BiometricsErrorCode'), ...union('BiometricsStatus'), ...union('BiometryType')]);
  const manifest = JSON.parse(read('lynx.lib.json')).platforms;

  const ios = read('ios/src/NgLynxBiometricsModule.m');
  assert.match(read('ios/src/NgLynxBiometricsModule.h'), /@LynxNativeModule\("NgLynxBiometrics"\)\s*@interface NgLynxBiometricsModule/);
  assert.match(read(manifest.ios.podspecPath), /\.name = 'NgLynxBiometrics'/);
  const iosCodes = [...ios.matchAll(/(?:return |finish\(|@"(?:code)" : |\? |: |= )@"(\w+)"/g)].map((m) => m[1]);

  const java = read(`${manifest.android.sourceDir}/src/main/java/${manifest.android.packageName.replaceAll('.', '/')}/NgLynxBiometricsModule.java`);
  assert.match(java, /@LynxNativeModule\(name = "NgLynxBiometrics"\)/);
  const javaCodes = [...java.matchAll(/(?:return |finish\(callback, |answer\(callback, )"(\w+)"/g)].map((m) => m[1]);

  for (const [where, codes, source] of [['iOS', iosCodes, ios], ['Android', javaCodes, java]]) {
    assert.ok(codes.length > 8, `${where}: found its codes`);
    for (const each of codes) assert.ok(known.has(each) || each === 'NgLynxBiometrics', `${where} answers "${each}", which JavaScript doesn't know`);
    for (const method of ['availability', 'authenticate']) assert.match(source, new RegExp(`\\b${method}\\b`), `${where} has ${method}`);
  }
});
