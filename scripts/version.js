#!/usr/bin/env node
'use strict';

/**
 * Version helper for the release pipeline. No dependencies.
 *
 *   node scripts/version.js current            prints the pubspec version, e.g. 1.2.3+4
 *   node scripts/version.js bump patch         bumps major | minor | patch (and build +1)
 *   node scripts/version.js check-tag v1.2.3   fails unless the tag matches pubspec.yaml
 */

const fs = require('node:fs');
const path = require('node:path');

const PUBSPEC = path.join(__dirname, '..', 'pubspec.yaml');
const VERSION_LINE = /^version:[ \t]*(\d+)\.(\d+)\.(\d+)(?:\+(\d+))?[ \t]*$/m;
const TAG_PATTERN = /^v(\d+)\.(\d+)\.(\d+)$/;

function parseVersion(text) {
  const match = VERSION_LINE.exec(text);
  if (!match) {
    throw new Error('No "version: X.Y.Z+N" line found in pubspec.yaml');
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    build: match[4] === undefined ? 0 : Number(match[4]),
  };
}

function formatVersion(v) {
  return `${v.major}.${v.minor}.${v.patch}+${v.build}`;
}

function bump(v, kind) {
  switch (kind) {
    case 'major':
      return { major: v.major + 1, minor: 0, patch: 0, build: v.build + 1 };
    case 'minor':
      return { major: v.major, minor: v.minor + 1, patch: 0, build: v.build + 1 };
    case 'patch':
      return { major: v.major, minor: v.minor, patch: v.patch + 1, build: v.build + 1 };
    default:
      throw new Error(`Unknown bump "${kind}". Use major, minor or patch.`);
  }
}

function applyVersion(text, v) {
  parseVersion(text); // make sure there is a line to replace
  return text.replace(VERSION_LINE, `version: ${formatVersion(v)}`);
}

function checkTag(text, tag) {
  const match = TAG_PATTERN.exec(tag);
  if (!match) {
    throw new Error(`Tag "${tag}" must look like v1.2.3`);
  }
  const v = parseVersion(text);
  const expected = `${v.major}.${v.minor}.${v.patch}`;
  const actual = `${match[1]}.${match[2]}.${match[3]}`;
  if (expected !== actual) {
    throw new Error(`Tag ${tag} does not match pubspec.yaml version ${expected}`);
  }
  return actual;
}

function main(argv) {
  const [command, arg] = argv;
  const text = fs.readFileSync(PUBSPEC, 'utf8');

  switch (command) {
    case 'current':
      console.log(formatVersion(parseVersion(text)));
      return;
    case 'bump': {
      const next = bump(parseVersion(text), arg);
      fs.writeFileSync(PUBSPEC, applyVersion(text, next));
      const name = `${next.major}.${next.minor}.${next.patch}`;
      console.log(`pubspec.yaml is now ${formatVersion(next)}`);
      console.log('Next steps:');
      console.log(`  git commit -am "Release ${name}"`);
      console.log(`  git tag v${name} && git push origin main v${name}`);
      return;
    }
    case 'check-tag':
      console.log(`Tag ${arg} matches pubspec.yaml (${checkTag(text, arg)})`);
      return;
    default:
      throw new Error('Usage: version.js current | bump <major|minor|patch> | check-tag <vX.Y.Z>');
  }
}

module.exports = { parseVersion, formatVersion, bump, applyVersion, checkTag };

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exit(1);
  }
}
