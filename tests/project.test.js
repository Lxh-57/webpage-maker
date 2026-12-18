const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { SettingsService } = require('../main/services/settings');
const { ProjectService, sanitizeName } = require('../main/services/project');
const codegen = require('../main/services/codegen');

const templatesRoot = path.join(__dirname, '..', 'assets', 'templates');

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wf-project-'));
  const userData = path.join(dir, 'userdata');
  fs.mkdirSync(userData, { recursive: true });
  const settings = new SettingsService(userData);
  const projects = new ProjectService({ settings, templatesRoot });
  return { dir, settings, projects };
}

test('createProject writes standard folder structure and opens it', () => {
  const { dir, projects, settings } = setup();
  try {
    const parent = path.join(dir, 'pages');
    fs.mkdirSync(parent, { recursive: true });
    const opened = projects.createProject({ parentDir: parent, name: '我的网页', templateId: 'blank' });
    assert.equal(opened.name, '我的网页');
    assert.equal(opened.title, '我的网页');
    assert.equal(opened.bodyHtml.includes('欢迎使用网页工坊'), true);
    const projectDir = opened.path;
    for (const file of ['index.html', 'styles.css', 'script.js']) {
      assert.ok(fs.existsSync(path.join(projectDir, file)), `${file} should exist`);
    }
    assert.ok(fs.existsSync(path.join(projectDir, 'assets')));
    const html = fs.readFileSync(path.join(projectDir, 'index.html'), 'utf8');
    assert.ok(html.startsWith('<!DOCTYPE html>'));
    assert.ok(html.includes('<link rel="stylesheet" href="styles.css">'));
    assert.ok(html.includes('<script src="script.js"></script>'));
    assert.ok(settings.getLastSaved().path === path.resolve(projectDir));

    // Duplicate names get unique folders
    const second = projects.createProject({ parentDir: parent, name: '我的网页', templateId: 'blank' });
    assert.notEqual(second.path, projectDir);
    assert.ok(second.name.startsWith('我的网页-'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('createProject with template copies template content', () => {
  const { dir, projects } = setup();
  try {
    const parent = path.join(dir, 'tpl');
    fs.mkdirSync(parent, { recursive: true });
    const opened = projects.createProject({ parentDir: parent, name: '作品集项目', templateId: 'portfolio' });
    assert.equal(opened.templateId, 'portfolio');
    assert.ok(opened.bodyHtml.includes('你好，我是林夏'));
    assert.ok(opened.css.includes('.hero'));
    const html = fs.readFileSync(path.join(opened.path, 'index.html'), 'utf8');
    assert.ok(html.includes('林夏 · 个人作品集'));

    const landing = projects.createProject({ parentDir: parent, name: '落地页', templateId: 'landing' });
    assert.ok(landing.bodyHtml.includes('FlowNote'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('openProject loads existing webpage and initializes folders without index.html', () => {
  const { dir, projects } = setup();
  try {
    const customDir = path.join(dir, 'existing-site');
    fs.mkdirSync(customDir, { recursive: true });
    fs.writeFileSync(path.join(customDir, 'index.html'), `<!DOCTYPE html><html><head><title>旧网页</title></head><body><h1>旧内容</h1><p>第一段</p></body></html>`, 'utf8');
    fs.writeFileSync(path.join(customDir, 'styles.css'), 'h1 { color: red; }', 'utf8');
    const opened = projects.openProject(customDir);
    assert.equal(opened.title, '旧网页');
    assert.ok(opened.bodyHtml.includes('<h1>旧内容</h1>'));
    assert.ok(opened.css.includes('h1 { color: red; }'));
    assert.ok(opened.css.includes('wf:base-start'));

    const emptyDir = path.join(dir, 'empty-folder');
    fs.mkdirSync(emptyDir, { recursive: true });
    const initialized = projects.openProject(emptyDir);
    assert.equal(initialized.isNew, true);
    assert.ok(fs.existsSync(path.join(emptyDir, 'index.html')));
    assert.ok(fs.existsSync(path.join(emptyDir, 'styles.css')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('saveProject writes formatted files and keeps custom CSS up to date', () => {
  const { dir, projects } = setup();
  try {
    const parent = path.join(dir, 'save');
    fs.mkdirSync(parent, { recursive: true });
    const project = projects.createProject({ parentDir: parent, name: '保存测试', templateId: 'blank' });
    const page = { ...project.page, accent: '#ff0000' };
    const css = codegen.buildInitialCss(page, '.my-box { padding: 10px; }');
    const saved = projects.saveProject(project.path, {
      html: '<main class="page-content"><h1>新标题</h1><p>段落</p><div><span>内联</span></div></main>',
      title: '新标题',
      page,
      css,
      js: 'window.x = 1;\n'
    });
    assert.equal(saved.ok, true);
    const html = fs.readFileSync(path.join(project.path, 'index.html'), 'utf8');
    assert.ok(html.includes('<h1>新标题</h1>'));
    assert.ok(html.includes('<title>新标题</title>'));
    assert.ok(html.includes('\n    <div>'));
    const cssFile = fs.readFileSync(path.join(project.path, 'styles.css'), 'utf8');
    assert.ok(cssFile.includes('background: #ffffff;'));
    assert.ok(cssFile.includes('.my-box { padding: 10px; }'));
    const jsFile = fs.readFileSync(path.join(project.path, 'script.js'), 'utf8');
    assert.ok(jsFile.includes('window.x = 1;'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('addImageAsset copies images with unique names', () => {
  const { dir, projects } = setup();
  try {
    const parent = path.join(dir, 'imgproj');
    fs.mkdirSync(parent, { recursive: true });
    const project = projects.createProject({ parentDir: parent, name: '图片项目', templateId: 'blank' });
    const source = path.join(dir, 'photo.png');
    fs.writeFileSync(source, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const first = projects.addImageAsset(project.path, source);
    const second = projects.addImageAsset(project.path, source);
    assert.equal(first.relPath, 'assets/photo.png');
    assert.equal(second.relPath, 'assets/photo-2.png');
    assert.ok(fs.existsSync(path.join(project.path, first.relPath)));
    assert.throws(() => projects.addImageAsset(project.path, path.join(dir, 'bad.txt')), /不支持的图片格式/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('importHtmlFile imports inline styles, linked css, scripts and images', () => {
  const { dir, projects } = setup();
  try {
    const sourceDir = path.join(dir, 'source-site');
    fs.mkdirSync(path.join(sourceDir, 'img'), { recursive: true });
    fs.writeFileSync(path.join(sourceDir, 'theme.css'), 'body { background: #fafafa; }', 'utf8');
    fs.writeFileSync(path.join(sourceDir, 'app.js'), 'console.log("hi");', 'utf8');
    fs.writeFileSync(path.join(sourceDir, 'img', 'logo.png'), Buffer.from([1, 2, 3, 4]));
    fs.writeFileSync(path.join(sourceDir, 'about.html'), `<!DOCTYPE html>
<html><head><title>导入测试</title>
<link rel="stylesheet" href="theme.css">
<style>.inline { color: green; }</style>
</head><body>
<main class="page-content"><h1>导入的页面</h1><img src="img/logo.png" alt="logo"></main>
<script src="app.js"></script>
</body></html>`, 'utf8');
    const destParent = path.join(dir, 'dest');
    fs.mkdirSync(destParent, { recursive: true });
    const imported = projects.importHtmlFile(path.join(sourceDir, 'about.html'), destParent);
    assert.equal(imported.title, '导入测试');
    assert.ok(imported.bodyHtml.includes('<h1>导入的页面</h1>'));
    assert.ok(imported.bodyHtml.includes('src="assets/logo.png"'));
    assert.ok(imported.css.includes('body { background: #fafafa; }'));
    assert.ok(imported.css.includes('.inline { color: green; }'));
    assert.ok(imported.js.includes('console.log("hi");'));
    assert.ok(fs.existsSync(path.join(imported.path, 'assets', 'logo.png')));
    assert.ok(!imported.bodyHtml.includes('<script'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sanitizeName handles invalid characters and reserved Windows names', () => {
  assert.equal(sanitizeName('a<b>:c'), 'a b c');
  assert.equal(sanitizeName('CON'), 'CON-项目');
  assert.equal(sanitizeName('   '), '未命名网页');
});
