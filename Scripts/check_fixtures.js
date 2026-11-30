import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';

// Collect all fixture manifests
// Each fixture.json is at fixtures/sysex/<model>/fixture.json
const fixturesDir = path.resolve('fixtures/sysex');
const fixtureManifests = [];

// Read all fixture.json files
const sysexDirs = fs.readdirSync(fixturesDir, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => path.join(fixturesDir, entry.name));

for (const sysexDir of sysexDirs) {
  const fixtureJsonPath = path.join(sysexDir, 'fixture.json');
  if (fs.existsSync(fixtureJsonPath)) {
    const manifest = JSON.parse(fs.readFileSync(fixtureJsonPath, 'utf8'));
    manifest._sysexDir = sysexDir; // Remember the sysex directory for golden path computation
    fixtureManifests.push(manifest);
  } else {
    // Recurse into subdirectories
    const entries = fs.readdirSync(sysexDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const subDir = path.join(sysexDir, entry.name);
        const subFixtureJsonPath = path.join(subDir, 'fixture.json');
        if (fs.existsSync(subFixtureJsonPath)) {
          const manifest = JSON.parse(fs.readFileSync(subFixtureJsonPath, 'utf8'));
          manifest._sysexDir = sysexDir;
          fixtureManifests.push(manifest);
        }
      }
    }
  }
}

let passed = 0;
let failed = 0;

console.log(`Checking ${fixtureManifests.length} fixture manifests...\n`);

for (const manifest of fixtureManifests) {
  // The fixture field is relative to the sysex directory, e.g. "golden/microkorg-table1.syx"
  const fixtureRelative = manifest.fixture; // e.g. "golden/microkorg-table1.syx"

  if (!fixtureRelative) {
    console.log(`⚠️  SKIP: ${manifest.modelId} - no fixture field`);
    failed++;
    continue;
  }

  const goldenPath = path.join(manifest._sysexDir, 'golden', path.basename(fixtureRelative));

  if (!fs.existsSync(goldenPath)) {
    console.log(`❌ MISSING: ${fixtureRelative} (referenced in ${manifest.modelId})`);
    failed++;
    continue;
  }

  const goldenBytes = fs.readFileSync(goldenPath);
  const computedHash = createHash('sha256').update(goldenBytes).digest('hex');
  const expectedHash = manifest.sha256;

  if (computedHash === expectedHash) {
    console.log(`✅ PASS: ${fixtureRelative} (${manifest.modelId})`);
    passed++;
  } else {
    console.log(`❌ FAIL: ${fixtureRelative} (${manifest.modelId})`);
    console.log(`   Expected: ${expectedHash}`);
    console.log(`   Computed: ${computedHash}`);
    failed++;
  }
}

console.log(`\n${passed} passed, ${failed} failed out of ${fixtureManifests.length} fixtures`);

if (failed > 0) {
  process.exit(1);
}