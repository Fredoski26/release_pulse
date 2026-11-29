'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseVersion, formatVersion, bump, applyVersion, checkTag } = require('./version');

const PUBSPEC = `name: release_pulse
version: 1.4.2+87

environment:
  sdk: ">=3.4.0 <4.0.0"
`;

test('parseVersion reads name and build number', () => {
  assert.deepEqual(parseVersion(PUBSPEC), { major: 1, minor: 4, patch: 2, build: 87 });
});

test('parseVersion treats a missing build number as 0', () => {
  assert.equal(parseVersion('version: 2.0.0\n').build, 0);
});

test('parseVersion throws when there is no version line', () => {
  assert.throws(() => parseVersion('name: x\n'), /No "version/);
});

test('bump patch, minor and major reset lower parts and increase the build', () => {
  const v = { major: 1, minor: 4, patch: 2, build: 87 };
  assert.equal(formatVersion(bump(v, 'patch')), '1.4.3+88');
  assert.equal(formatVersion(bump(v, 'minor')), '1.5.0+88');
  assert.equal(formatVersion(bump(v, 'major')), '2.0.0+88');
});

test('bump rejects unknown kinds', () => {
  assert.throws(() => bump({ major: 1, minor: 0, patch: 0, build: 1 }, 'huge'), /Unknown bump/);
});

test('applyVersion only changes the version line', () => {
  const updated = applyVersion(PUBSPEC, { major: 1, minor: 5, patch: 0, build: 88 });
  assert.equal(updated, PUBSPEC.replace('1.4.2+87', '1.5.0+88'));
});

test('checkTag accepts a matching tag', () => {
  assert.equal(checkTag(PUBSPEC, 'v1.4.2'), '1.4.2');
});

test('checkTag rejects a mismatched tag', () => {
  assert.throws(() => checkTag(PUBSPEC, 'v1.4.3'), /does not match/);
});

test('checkTag rejects badly formed tags', () => {
  assert.throws(() => checkTag(PUBSPEC, '1.4.2'), /must look like/);
  assert.throws(() => checkTag(PUBSPEC, 'v1.4.2-beta'), /must look like/);
  assert.throws(() => checkTag(PUBSPEC, 'v1.4.2; rm -rf /'), /must look like/);
});
