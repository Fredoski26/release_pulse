'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer, loadConfig } = require('../server');

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function writeTempConfig(contents) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-pulse-'));
  const file = path.join(dir, 'config.json');
  fs.writeFileSync(file, typeof contents === 'string' ? contents : JSON.stringify(contents));
  return file;
}

test('GET /health returns ok', async (t) => {
  const server = createServer();
  const port = await listen(server);
  t.after(() => server.close());

  const res = await fetch(`http://127.0.0.1:${port}/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
});

test('GET /api/min-version returns the configured rules', async (t) => {
  const configPath = writeTempConfig({ minBuild: 7, message: 'hi', blockedBuilds: [3, 5] });
  const server = createServer({ configPath });
  const port = await listen(server);
  t.after(() => server.close());

  const res = await fetch(`http://127.0.0.1:${port}/api/min-version`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { minBuild: 7, message: 'hi', blockedBuilds: [3, 5] });
});

test('config changes apply without a restart', async (t) => {
  const configPath = writeTempConfig({ minBuild: 1, blockedBuilds: [] });
  const server = createServer({ configPath });
  const port = await listen(server);
  t.after(() => server.close());

  fs.writeFileSync(configPath, JSON.stringify({ minBuild: 1, blockedBuilds: [42] }));
  const res = await fetch(`http://127.0.0.1:${port}/api/min-version`);
  const body = await res.json();
  assert.deepEqual(body.blockedBuilds, [42]);
});

test('invalid config values fall back to safe defaults', () => {
  const configPath = writeTempConfig({ minBuild: 'x', message: 5, blockedBuilds: [1, 'a', 2.5] });
  assert.deepEqual(loadConfig(configPath), { minBuild: 1, message: '', blockedBuilds: [1] });
});

test('a broken config file returns 500, not a crash', async (t) => {
  const configPath = writeTempConfig('{not json');
  const server = createServer({ configPath });
  const port = await listen(server);
  t.after(() => server.close());

  const res = await fetch(`http://127.0.0.1:${port}/api/min-version`);
  assert.equal(res.status, 500);
});

test('unknown paths return 404 and other methods return 405', async (t) => {
  const server = createServer();
  const port = await listen(server);
  t.after(() => server.close());

  const notFound = await fetch(`http://127.0.0.1:${port}/nope`);
  assert.equal(notFound.status, 404);

  const wrongMethod = await fetch(`http://127.0.0.1:${port}/health`, { method: 'POST' });
  assert.equal(wrongMethod.status, 405);
});
