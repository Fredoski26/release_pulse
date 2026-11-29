#!/usr/bin/env node
'use strict';

/**
 * Makes the Android release build use android/key.properties when it exists
 * and fall back to the debug key otherwise (so local builds still work).
 *
 * `flutter create` generates android/app/build.gradle.kts (newer Flutter) or
 * android/app/build.gradle (older Flutter). Both are handled. The script is
 * idempotent and fails loudly if the file does not look like a Flutter template,
 * so CI never silently ships a debug-signed build.
 */

const fs = require('node:fs');
const path = require('node:path');

function indentBlock(block, indent) {
  return block
    .split('\n')
    .map((line) => (line.length > 0 ? indent + line : line))
    .join('\n');
}

function insertBefore(text, regex, block) {
  const match = regex.exec(text);
  if (!match) {
    return null;
  }
  return text.slice(0, match.index) + block + text.slice(match.index);
}

const KOTLIN = {
  imports: 'import java.util.Properties\n\n',
  props: [
    'val keystoreProperties = Properties().apply {',
    '    val propsFile = rootProject.file("key.properties")',
    '    if (propsFile.exists()) {',
    '        propsFile.inputStream().use { load(it) }',
    '    }',
    '}',
    '',
    '',
  ].join('\n'),
  signingConfigs: [
    'signingConfigs {',
    '    create("release") {',
    '        if (keystoreProperties.containsKey("storeFile")) {',
    '            keyAlias = keystoreProperties["keyAlias"] as String',
    '            keyPassword = keystoreProperties["keyPassword"] as String',
    '            storeFile = file(keystoreProperties["storeFile"] as String)',
    '            storePassword = keystoreProperties["storePassword"] as String',
    '        }',
    '    }',
    '}',
    '',
    '',
  ].join('\n'),
  signingLine: /signingConfig\s*=\s*signingConfigs\.getByName\(["']debug["']\)/,
  signingReplacement:
    'signingConfig = if (keystoreProperties.containsKey("storeFile")) signingConfigs.getByName("release") else signingConfigs.getByName("debug")',
};

const GROOVY = {
  imports: '',
  props: [
    'def keystoreProperties = new Properties()',
    "def keystorePropertiesFile = rootProject.file('key.properties')",
    'if (keystorePropertiesFile.exists()) {',
    '    keystorePropertiesFile.withInputStream { stream -> keystoreProperties.load(stream) }',
    '}',
    '',
    '',
  ].join('\n'),
  signingConfigs: [
    'signingConfigs {',
    '    release {',
    "        if (keystoreProperties['storeFile']) {",
    "            keyAlias keystoreProperties['keyAlias']",
    "            keyPassword keystoreProperties['keyPassword']",
    "            storeFile file(keystoreProperties['storeFile'])",
    "            storePassword keystoreProperties['storePassword']",
    '        }',
    '    }',
    '}',
    '',
    '',
  ].join('\n'),
  signingLine: /signingConfig\s*=?\s*signingConfigs\.(?:debug|getByName\(["']debug["']\))/,
  signingReplacement:
    "signingConfig keystoreProperties['storeFile'] ? signingConfigs.release : signingConfigs.debug",
};

/**
 * @param {string} text  contents of android/app/build.gradle(.kts)
 * @param {'kotlin'|'groovy'} kind
 * @returns {{text: string, changed: boolean}}
 */
function patchGradle(text, kind) {
  const dsl = kind === 'kotlin' ? KOTLIN : GROOVY;

  if (text.includes('keystoreProperties')) {
    return { text, changed: false };
  }

  let out = insertBefore(text, /^android\s*\{/m, dsl.props);
  if (out === null) {
    throw new Error('Could not find the top-level "android {" block.');
  }

  const buildTypes = /^([ \t]*)buildTypes\s*\{/m.exec(out);
  if (!buildTypes) {
    throw new Error('Could not find the "buildTypes {" block.');
  }
  out = insertBefore(out, /^([ \t]*)buildTypes\s*\{/m, indentBlock(dsl.signingConfigs, buildTypes[1]));

  if (!dsl.signingLine.test(out)) {
    throw new Error('Could not find the release "signingConfig" line that uses the debug key.');
  }
  out = out.replace(dsl.signingLine, dsl.signingReplacement);

  if (kind === 'kotlin' && !out.includes('import java.util.Properties')) {
    out = dsl.imports + out;
  }
  return { text: out, changed: true };
}

function main() {
  const appDir = path.join(__dirname, '..', 'android', 'app');
  const candidates = [
    { file: path.join(appDir, 'build.gradle.kts'), kind: 'kotlin' },
    { file: path.join(appDir, 'build.gradle'), kind: 'groovy' },
  ];
  const found = candidates.find((c) => fs.existsSync(c.file));
  if (!found) {
    throw new Error('android/app/build.gradle(.kts) not found. Run scripts/bootstrap.sh first.');
  }
  const result = patchGradle(fs.readFileSync(found.file, 'utf8'), found.kind);
  if (result.changed) {
    fs.writeFileSync(found.file, result.text);
    console.log(`Patched ${path.relative(process.cwd(), found.file)} for release signing.`);
  } else {
    console.log(`${path.relative(process.cwd(), found.file)} is already patched.`);
  }
}

module.exports = { patchGradle };

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(`::error::${error.message}`);
    console.error('Apply the manual steps in RUNBOOK.md ("Android signing, manual fallback").');
    process.exit(1);
  }
}
