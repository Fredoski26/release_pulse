'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { patchGradle } = require('./patch_android_signing');

const KOTLIN_TEMPLATE = `plugins {
    id("com.android.application")
    id("kotlin-android")
    id("dev.flutter.flutter-gradle-plugin")
}

android {
    namespace = "com.example.release_pulse"
    compileSdk = flutter.compileSdkVersion

    defaultConfig {
        applicationId = "com.example.release_pulse"
    }

    buildTypes {
        release {
            // TODO: Add your own signing config for the release build.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

flutter {
    source = "../.."
}
`;

const GROOVY_TEMPLATE = `plugins {
    id "com.android.application"
    id "kotlin-android"
    id "dev.flutter.flutter-gradle-plugin"
}

android {
    namespace "com.example.release_pulse"

    buildTypes {
        release {
            signingConfig signingConfigs.debug
        }
    }
}

flutter {
    source '../..'
}
`;

test('kotlin: adds properties, a release signing config and a safe fallback', () => {
  const { text, changed } = patchGradle(KOTLIN_TEMPLATE, 'kotlin');
  assert.equal(changed, true);
  assert.ok(text.startsWith('import java.util.Properties'));
  assert.match(text, /rootProject\.file\("key\.properties"\)/);
  assert.match(text, /signingConfigs \{\n {8}create\("release"\)/);
  assert.match(text, /signingConfig = if \(keystoreProperties\.containsKey\("storeFile"\)\)/);
  assert.doesNotMatch(text, /signingConfig = signingConfigs\.getByName\("debug"\)\n/);
  // signingConfigs must come before buildTypes
  assert.ok(text.indexOf('signingConfigs {') < text.indexOf('buildTypes {'));
});

test('groovy: adds properties, a release signing config and a safe fallback', () => {
  const { text, changed } = patchGradle(GROOVY_TEMPLATE, 'groovy');
  assert.equal(changed, true);
  assert.match(text, /def keystoreProperties = new Properties\(\)/);
  assert.match(text, /signingConfigs \{\n {8}release \{/);
  assert.match(text, /signingConfig keystoreProperties\['storeFile'\] \? signingConfigs\.release : signingConfigs\.debug/);
  assert.ok(text.indexOf('signingConfigs {') < text.indexOf('buildTypes {'));
});

test('patching twice changes nothing the second time', () => {
  for (const [template, kind] of [[KOTLIN_TEMPLATE, 'kotlin'], [GROOVY_TEMPLATE, 'groovy']]) {
    const once = patchGradle(template, kind);
    const twice = patchGradle(once.text, kind);
    assert.equal(twice.changed, false);
    assert.equal(twice.text, once.text);
  }
});

test('fails loudly when the file is not a recognised template', () => {
  assert.throws(() => patchGradle('android {\n}\n', 'kotlin'), /buildTypes/);
  assert.throws(() => patchGradle('nothing here', 'groovy'), /android \{/);
  const noDebugLine = KOTLIN_TEMPLATE.replace(
    'signingConfig = signingConfigs.getByName("debug")',
    'minifyEnabled = false'
  );
  assert.throws(() => patchGradle(noDebugLine, 'kotlin'), /signingConfig/);
});
