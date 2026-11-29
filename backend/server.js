'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const pkg = require('./package.json');

const DEFAULT_CONFIG_PATH = path.join(__dirname, 'config', 'release-config.json');

/**
 * Reads the release rules from disk on every request, so changing the file
 * (for example to block a bad build) takes effect without a restart.
 */
function loadConfig(configPath = DEFAULT_CONFIG_PATH) {
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  return {
    minBuild: Number.isInteger(raw.minBuild) ? raw.minBuild : 1,
    message: typeof raw.message === 'string' ? raw.message : '',
    blockedBuilds: Array.isArray(raw.blockedBuilds)
      ? raw.blockedBuilds.filter(Number.isInteger)
      : [],
  };
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function createServer({ configPath = DEFAULT_CONFIG_PATH } = {}) {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');

    if (req.method !== 'GET') {
      return sendJson(res, 405, { error: 'method not allowed' });
    }

    if (url.pathname === '/health') {
      return sendJson(res, 200, { status: 'ok', version: pkg.version });
    }

    if (url.pathname === '/api/min-version') {
      try {
        return sendJson(res, 200, loadConfig(configPath));
      } catch (error) {
        console.error('Could not load release config:', error.message);
        return sendJson(res, 500, { error: 'release config unavailable' });
      }
    }

    return sendJson(res, 404, { error: 'not found' });
  });
}

module.exports = { createServer, loadConfig };

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createServer().listen(port, () => {
    console.log(`release-pulse backend listening on port ${port}`);
  });
}
