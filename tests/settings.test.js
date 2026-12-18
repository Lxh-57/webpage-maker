const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { SettingsService, sanitizeSettings, clampBlur } = require('../main/services/settings');

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'wf-settings-'));
}

test('settings persist nickname, mode and background across reloads', () => {
  const dir = tempDir();
  try {
    const svc = new SettingsService(dir);
    assert.equal(svc.get().nickname, '');
    assert.equal(svc.get().onboardingComplete, false);
    const updated = svc.update({
      nickname: '  小明  ',
      onboardingComplete: true,
      defaultMode: 'developer',
      background: { preset: 'ocean', blur: 50 }
    });
    assert.equal(updated.nickname, '小明');
    assert.equal(updated.onboardingComplete, true);
    assert.equal(updated.defaultMode, 'developer');
    assert.equal(updated.background.preset, 'ocean');
    assert.equal(updated.background.blur, 30);
    const reloaded = new SettingsService(dir).get();
    assert.equal(reloaded.nickname, '小明');
    assert.equal(reloaded.defaultMode, 'developer');
    assert.equal(reloaded.background.blur, 30);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('onboardingComplete requires a nickname and getLastSaved returns newest save', () => {
  const dir = tempDir();
  try {
    const svc = new SettingsService(dir);
    assert.equal(sanitizeSettings({ nickname: '', onboardingComplete: true }).onboardingComplete, false);
    svc.update({ nickname: 'Alice', onboardingComplete: true });
    const p1 = path.join(dir, 'proj-a');
    const p2 = path.join(dir, 'proj-b');
    fs.mkdirSync(p1, { recursive: true });
    fs.mkdirSync(p2, { recursive: true });
    svc.recordRecent(p1, 'A', { saved: true });
    svc.recordRecent(p2, 'B', { saved: true });
    const last = svc.getLastSaved();
    assert.ok(last);
    assert.equal(last.path, path.resolve(p2));
    assert.equal(svc.getRecentWithStatus().length, 2);
    svc.removeRecent(p2);
    assert.equal(svc.getLastSaved().path, path.resolve(p1));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('clampBlur handles invalid values', () => {
  assert.equal(clampBlur('abc'), 8);
  assert.equal(clampBlur(-5), 0);
  assert.equal(clampBlur(100), 30);
  assert.equal(clampBlur('12.6'), 13);
});
