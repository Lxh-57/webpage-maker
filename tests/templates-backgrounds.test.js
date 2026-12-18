const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { TemplatesService } = require('../main/services/templates');
const { BackgroundsService } = require('../main/services/backgrounds');

const assetsRoot = path.join(__dirname, '..', 'assets');

test('templates service lists six bundled templates with metadata and thumbnails', () => {
  const svc = new TemplatesService(path.join(assetsRoot, 'templates'));
  const list = svc.list();
  assert.equal(list.length, 6);
  const ids = list.map((item) => item.id);
  for (const id of ['portfolio', 'landing', 'personal', 'blog', 'resume', 'event']) {
    assert.ok(ids.includes(id), `template ${id} should be listed`);
  }
  for (const item of list) {
    assert.ok(item.name.length > 0);
    assert.ok(item.description.length > 0);
    assert.ok(item.thumbUrl.startsWith('file://'), 'thumbnail url should be a file URL');
    const dir = path.join(assetsRoot, 'templates', item.id);
    for (const file of ['index.html', 'styles.css', 'script.js', 'template.json', 'thumb.svg']) {
      assert.ok(fs.existsSync(path.join(dir, file)), `${item.id}/${file} missing`);
    }
    const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    assert.ok(html.includes('class="page-content"'));
    assert.ok(svc.exists(item.id));
  }
  assert.equal(svc.exists('../evil'), false);
  assert.equal(svc.exists('nope'), false);
});

test('backgrounds service lists presets, adds custom images and resolves current', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wf-bg-'));
  try {
    const userData = path.join(tmp, 'userdata');
    const svc = new BackgroundsService({ presetsRoot: path.join(assetsRoot, 'backgrounds'), userDataDir: userData });
    const list = svc.list();
    assert.equal(list.presets.length, 6);
    assert.equal(list.custom.length, 0);
    const resolvedPreset = svc.resolveCurrent({ preset: 'ocean', customFile: '', blur: 5 });
    assert.equal(resolvedPreset.id, 'ocean');
    assert.equal(resolvedPreset.type, 'preset');

    const source = path.join(tmp, 'my photo.png');
    fs.writeFileSync(source, Buffer.from([1, 2, 3]));
    const added = svc.addCustom(source);
    assert.equal(added.type, 'custom');
    assert.ok(added.id.endsWith('.png'));
    assert.ok(fs.existsSync(path.join(userData, 'backgrounds', added.id)));
    const after = svc.list();
    assert.equal(after.custom.length, 1);
    const resolvedCustom = svc.resolveCurrent({ preset: 'ocean', customFile: added.id, blur: 5 });
    assert.equal(resolvedCustom.id, added.id);
    const again = svc.addCustom(source);
    assert.notEqual(again.id, added.id);
    assert.throws(() => svc.addCustom(path.join(tmp, 'bad.txt')), /不支持的背景图片格式/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
