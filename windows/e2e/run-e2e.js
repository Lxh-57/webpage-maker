const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { _electron: electron } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PACKAGED_EXE = process.env.WEBCRAFT_E2E_EXE || '';
const ELECTRON_EXE = PACKAGED_EXE || path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe');

const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

function log(step) {
  console.log(`\n▶ ${step}`);
}

async function launch(userDataDir) {
  const env = {
    ...process.env,
    WEBCRAFT_TEST_MODE: '1',
    WEBCRAFT_USER_DATA: userDataDir
  };
  // 在已经设置 Electron 运行环境的终端中（例如 IDE 集成终端）避免 Electron 被当成 Node 运行。
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({
    executablePath: ELECTRON_EXE,
    args: PACKAGED_EXE ? ['--no-sandbox'] : [ROOT, '--no-sandbox'],
    cwd: PACKAGED_EXE ? path.dirname(PACKAGED_EXE) : ROOT,
    env,
    timeout: 60000
  });
  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  return { app, page };
}

async function pushDialog(page, kind, value) {
  await page.evaluate(([k, v]) => window.webcraft.test.pushDialog(k, v), [kind, value]);
}

async function getCanvasFrame(page) {
  for (let i = 0; i < 120; i += 1) {
    const frames = page.frames().filter((f) => f !== page.mainFrame());
    for (const frame of frames) {
      try {
        const ok = await frame.evaluate(() => Boolean(
          document.getElementById('wf-editor-style') && document.querySelector('.wf-editor-handle')
        ));
        if (ok) return frame;
      } catch {
        // frame not ready
      }
    }
    await page.waitForTimeout(100);
  }
  throw new Error('未找到画布 iframe');
}

async function waitForSync(page) {
  await page.waitForFunction(() => {
    const el = document.querySelector('#sync-text');
    return el && el.textContent === '已实时同步';
  }, null, { timeout: 8000 });
}

async function waitForCode(page, lang, needle, timeout = 6000) {
  await page.waitForFunction(([l, n]) => {
    const el = document.querySelector(`#code-${l} .CodeMirror`);
    if (!el || !el.CodeMirror) return false;
    return el.CodeMirror.getValue().includes(n);
  }, [lang, needle], { timeout });
}

async function codeValue(page, lang) {
  return page.evaluate((l) => {
    const el = document.querySelector(`#code-${l} .CodeMirror`);
    return el && el.CodeMirror ? el.CodeMirror.getValue() : '';
  }, lang);
}

async function waitWelcome(page) {
  await page.waitForSelector('#welcome-screen:not(.hidden)', { timeout: 15000 });
}

async function waitEditor(page) {
  await page.waitForSelector('#editor-screen:not(.hidden)[data-loading="0"]', { timeout: 15000 });
  await page.waitForTimeout(120);
  const frame = await getCanvasFrame(page);
  await page.waitForTimeout(450);
  await waitForSync(page);
  return frame;
}

async function closeOnboarding(page, nickname, mode) {
  await page.waitForSelector('.modal.onboarding #onboard-nickname', { timeout: 15000 });
  const disabled = await page.locator('#onboard-next').isDisabled();
  assert.equal(disabled, true, '昵称未填写时继续按钮应禁用');
  await page.fill('#onboard-nickname', nickname);
  await page.click('#onboard-next');
  await page.waitForSelector('#onboard-skip');
  await page.click('#onboard-next');
  await page.waitForSelector('[data-onboard-mode]');
  await page.click(`[data-onboard-mode="${mode}"]`);
  await page.click('#onboard-next');
  await page.waitForSelector('.guide-check-list');
  const steps = mode === 'developer' ? 3 : 3;
  for (let i = 0; i < steps; i += 1) {
    const label = await page.locator('#onboard-next').innerText();
    await page.click('#onboard-next');
    if (label.includes('完成')) break;
    await page.waitForTimeout(80);
  }
  await page.waitForSelector('.modal.onboarding', { state: 'detached', timeout: 8000 });
}

async function main() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wf-e2e-'));
  const userData = path.join(base, 'userdata');
  const projectsParent = path.join(base, 'projects');
  const importDest = path.join(base, 'imported');
  const sourceDir = path.join(base, 'source-site');
  fs.mkdirSync(projectsParent, { recursive: true });
  fs.mkdirSync(importDest, { recursive: true });
  fs.mkdirSync(path.join(sourceDir, 'img'), { recursive: true });
  fs.writeFileSync(path.join(sourceDir, 'theme.css'), 'body { background: #fefce8; }\n', 'utf8');
  fs.writeFileSync(path.join(sourceDir, 'app.js'), 'console.log("imported");\n', 'utf8');
  fs.writeFileSync(path.join(sourceDir, 'img', 'logo.png'), PNG_1PX);
  fs.writeFileSync(path.join(sourceDir, 'about.html'), `<!DOCTYPE html>
<html><head><title>导入示例</title><link rel="stylesheet" href="theme.css"></head>
<body><main class="page-content"><h1>导入的页面</h1><p>来自本地 HTML</p><img src="img/logo.png" alt="logo"></main><script src="app.js"></script></body></html>`, 'utf8');

  let app = null;
  let page = null;
  try {
    log('启动应用（首次启动）');
    ({ app, page } = await launch(userData));
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log('[renderer error]', msg.text());
    });
    page.on('pageerror', (err) => console.log('[pageerror]', err.message));

    log('首次启动：强制昵称 + 引导（开发者模式）');
    await closeOnboarding(page, '测试用户', 'developer');
    await waitWelcome(page);
    const greeting = await page.locator('#welcome-greeting').innerText();
    assert.match(greeting, /^Hi，(早上|中午|晚上)好，测试用户$/);
    assert.equal(await page.locator('.feature-card').count(), 4);
    assert.equal(await page.locator('#card-last').isDisabled(), true, '无保存记录时上次保存应禁用');
    const bgInfo = await page.evaluate(() => {
      const el = document.querySelector('#welcome-bg');
      return { image: el.style.backgroundImage, filter: el.style.filter };
    });
    assert.match(bgInfo.image, /aurora\.svg/);
    assert.equal(bgInfo.filter, 'blur(8px)');

    log('新建网页');
    await pushDialog(page, 'folder', projectsParent);
    await page.click('#card-new');
    await page.waitForSelector('#prompt-input');
    await page.fill('#prompt-input', '测试页面');
    await page.click('.modal [data-submit]');
    let frame = await waitEditor(page);
    const projectDir = path.join(projectsParent, '测试页面');
    assert.ok(fs.existsSync(path.join(projectDir, 'index.html')));
    assert.equal(await page.locator('#project-title-input').inputValue(), '测试页面');
    assert.ok((await page.locator('#editor-screen').getAttribute('class')).includes('mode-developer'), '应处于开发者模式');
    await page.click('[data-panel-tab="inspector"]');
    await page.waitForTimeout(120);
    await frame.waitForSelector('.page-content h1');
    assert.equal((await frame.locator('.page-content h1').innerText()).trim(), '欢迎使用网页工坊');

    log('画布选择 + 双击编辑文字 + 实时代码同步');
    await frame.locator('.page-content h1').click();
    assert.ok(await frame.locator('.page-content h1').getAttribute('data-wf-selected'));
    await page.waitForSelector('#inspector-form:not(.hidden)');
    assert.equal(await page.locator('#inspector-form .insp-tag').innerText(), 'h1');
    await frame.locator('.page-content h1').dblclick();
    await page.waitForTimeout(120);
    assert.equal(await frame.locator('.page-content h1').getAttribute('contenteditable'), 'true');
    await page.keyboard.press('Control+A');
    await page.keyboard.type('夏日新标题');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    assert.equal((await frame.locator('.page-content h1').innerText()).trim(), '夏日新标题');
    assert.equal(await frame.locator('.page-content h1').getAttribute('contenteditable'), null);
    await waitForCode(page, 'html', '夏日新标题');

    log('工具栏插入元素、排序、复制、删除');
    await page.click('#ribbon-tabs [data-ribbon="insert"]');
    await page.click('[data-insert="heading"]');
    await page.waitForTimeout(150);
    let headings = await frame.locator('.page-content h2').count();
    assert.equal(headings, 1, '应插入一个新标题');
    assert.equal((await frame.locator('.page-content h2').innerText()).trim(), '这是新的标题');
    await waitForCode(page, 'html', '<h2>这是新的标题</h2>');
    await page.click('#ribbon-tabs [data-ribbon="element"]');
    await page.click('.tool-btn[data-action="move-up"]');
    await page.waitForTimeout(120);
    const order = await frame.evaluate(() => Array.from(document.querySelector('.page-content').children).map((el) => el.tagName));
    assert.equal(order[0], 'H2', '上移后新标题应排在最前');
    assert.equal(order[1], 'H1');
    await page.click('.tool-btn[data-action="duplicate"]');
    await page.waitForTimeout(120);
    assert.equal(await frame.locator('.page-content h2').count(), 2, '复制后应有两个 h2');
    await page.click('.tool-btn[data-action="delete"]');
    await page.waitForTimeout(120);
    assert.equal(await frame.locator('.page-content h2').count(), 1, '删除后应剩一个 h2');

    log('工具栏样式 + 撤销/重做');
    await frame.locator('.page-content h1').click();
    await page.click('#ribbon-tabs [data-ribbon="style"]');
    await page.click('[data-style-cmd="bold"]');
    await page.waitForTimeout(100);
    assert.equal(await frame.locator('.page-content h1').evaluate((el) => el.style.fontWeight), '700');
    await page.selectOption('#font-size-select', '32px');
    await page.waitForTimeout(100);
    assert.equal(await frame.locator('.page-content h1').evaluate((el) => el.style.fontSize), '32px');
    await page.click('[data-align="center"]');
    await page.waitForTimeout(100);
    assert.equal(await frame.locator('.page-content h1').evaluate((el) => el.style.textAlign), 'center');
    await waitForCode(page, 'html', 'font-size: 32px');
    // Undo/redo (focus is not in a typing target)
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(180);
    assert.notEqual(await frame.locator('.page-content h1').evaluate((el) => el.style.textAlign), 'center', '撤销应恢复对齐');
    await page.keyboard.press('Control+y');
    await page.waitForTimeout(180);
    assert.equal(await frame.locator('.page-content h1').evaluate((el) => el.style.textAlign), 'center', '重做应恢复对齐');

    log('属性面板修改样式与文本');
    await frame.locator('.page-content p').first().click();
    await page.waitForSelector('#inspector-form [data-prop="text"]');
    await page.fill('#inspector-form [data-prop="text"]', '这是通过属性面板改写的段落。');
    await page.fill('#inspector-form [data-style="borderRadius"]', '14px');
    await page.locator('#inspector-form [data-style="borderRadius"]').press('Tab');
    await page.waitForTimeout(200);
    assert.equal((await frame.locator('.page-content p').first().innerText()).trim(), '这是通过属性面板改写的段落。');
    assert.equal(await frame.locator('.page-content p').first().evaluate((el) => el.style.borderRadius), '14px');
    await waitForCode(page, 'html', 'border-radius: 14px');

    log('鼠标拖拽手柄调整元素顺序');
    const buttonEl = frame.locator('.page-content button').first();
    await buttonEl.click();
    await page.waitForTimeout(120);
    const handleBox = await frame.locator('.wf-editor-handle').boundingBox();
    assert.ok(handleBox && handleBox.width > 0, '选中元素后应显示拖拽手柄');
    const h1Box = await frame.locator('.page-content h1').boundingBox();
    assert.ok(h1Box, '应能获取 h1 位置');
    await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(h1Box.x + h1Box.width / 2, h1Box.y + 6, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    const orderAfterDrag = await frame.evaluate(() => Array.from(document.querySelector('.page-content').children).map((el) => el.tagName));
    assert.ok(orderAfterDrag.indexOf('BUTTON') < orderAfterDrag.indexOf('H1'), `按钮应被拖到标题之前：${orderAfterDrag.join(',')}`);

    log('开发者模式：高级属性（id / 自定义属性）');
    await frame.locator('.page-content h1').click();
    await page.waitForSelector('#inspector-form .insp-dev');
    await page.fill('#inspector-form [data-attr="id"]', 'hero-title');
    await page.locator('#inspector-form [data-attr="id"]').press('Tab');
    await page.fill('#inspector-form [data-new-attr-name]', 'data-test');
    await page.fill('#inspector-form [data-new-attr-value]', 'ok');
    await page.click('#inspector-form [data-add-attr]');
    await page.waitForTimeout(200);
    assert.equal(await frame.locator('.page-content h1').getAttribute('id'), 'hero-title');
    assert.equal(await frame.locator('.page-content h1').getAttribute('data-test'), 'ok');
    await waitForCode(page, 'html', 'id="hero-title"');
    await waitForCode(page, 'html', 'data-test="ok"');

    log('插入图片并复制到 assets');
    await page.click('#ribbon-tabs [data-ribbon="insert"]');
    await pushDialog(page, 'image', path.join(sourceDir, 'img', 'logo.png'));
    await page.click('[data-insert="image"]');
    await frame.waitForSelector('.page-content img');
    await page.waitForTimeout(250);
    const imgSrc = await frame.locator('.page-content img').first().getAttribute('src');
    assert.equal(imgSrc, 'assets/logo.png');
    assert.ok(fs.existsSync(path.join(projectDir, 'assets', 'logo.png')));
    await waitForCode(page, 'html', 'src="assets/logo.png"');

    log('开发者模式：直接编辑 CSS / JS / HTML 源码并回写画布');
    const cssReplace = await page.evaluate(() => {
      const cm = document.querySelector('#code-css .CodeMirror').CodeMirror;
      const last = cm.lastLine();
      const add = '\n.test-class { color: rgb(1, 2, 3); letter-spacing: 2px; }\n';
      cm.replaceRange(add, { line: last, ch: cm.getLine(last).length }, { line: last, ch: cm.getLine(last).length }, '+input');
      return cm.getValue().includes('.test-class');
    });
    assert.equal(cssReplace, true);
    await page.waitForTimeout(750);
    // Apply the class to an element through CodeMirror HTML editing as well
    const htmlEdit = await page.evaluate(() => {
      const cm = document.querySelector('#code-html .CodeMirror').CodeMirror;
      const val = cm.getValue();
      const updated = val.replace('</main>', '    <p class="test-class" id="from-code">来自源码的段落</p>\n    </main>');
      const last = cm.lastLine();
      cm.replaceRange(updated, { line: 0, ch: 0 }, { line: last, ch: cm.getLine(last).length }, '+input');
      return cm.getValue().includes('from-code');
    });
    assert.equal(htmlEdit, true);
    await page.waitForTimeout(900);
    await frame.waitForSelector('#from-code');
    assert.equal((await frame.locator('#from-code').innerText()).trim(), '来自源码的段落');
    const colorComputed = await frame.locator('#from-code').evaluate((el) => getComputedStyle(el).color);
    assert.equal(colorComputed, 'rgb(1, 2, 3)');
    const jsEdit = await page.evaluate(() => {
      const cm = document.querySelector('#code-js .CodeMirror').CodeMirror;
      const last = cm.lastLine();
      const add = "\nwindow.__wfE2E = '已注入';\n";
      cm.replaceRange(add, { line: last, ch: cm.getLine(last).length }, { line: last, ch: cm.getLine(last).length }, '+input');
      return cm.getValue().includes('__wfE2E');
    });
    assert.equal(jsEdit, true);
    await page.waitForTimeout(700);
    assert.ok((await codeValue(page, 'js')).includes('__wfE2E'));

    log('页面设置更新基座样式并保留自定义 CSS');
    await page.click('#ribbon-tabs [data-ribbon="page"]');
    await page.click('.tool-btn[data-action="page-settings"]');
    await page.waitForSelector('#page-bg-text');
    await page.fill('#page-bg-text', '#112233');
    await page.locator('#page-bg-text').dispatchEvent('input');
    await page.fill('#page-width', '1000');
    await page.click('.modal [data-apply]');
    await page.waitForSelector('.modal', { state: 'detached' });
    await page.waitForTimeout(500);
    const bodyBg = await frame.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(bodyBg, 'rgb(17, 34, 51)');
    const cssAfter = await codeValue(page, 'css');
    assert.ok(cssAfter.includes('background: #112233;'));
    assert.ok(cssAfter.includes('max-width: 1000px;'));
    assert.ok(cssAfter.includes('.test-class { color: rgb(1, 2, 3); letter-spacing: 2px; }'));
    await frame.waitForSelector('#from-code');

    log('修改网页标题并保存导出');
    await page.fill('#project-title-input', '最终标题');
    await page.locator('#project-title-input').press('Enter');
    await page.click('#btn-save');
    await page.waitForFunction(() => {
      const el = document.querySelector('#status-saved');
      return el && el.textContent.includes('已保存');
    }, null, { timeout: 8000 });
    await page.waitForTimeout(200);
    const savedHtml = fs.readFileSync(path.join(projectDir, 'index.html'), 'utf8');
    const savedCss = fs.readFileSync(path.join(projectDir, 'styles.css'), 'utf8');
    const savedJs = fs.readFileSync(path.join(projectDir, 'script.js'), 'utf8');
    assert.ok(savedHtml.startsWith('<!DOCTYPE html>'));
    assert.ok(savedHtml.includes('<title>最终标题</title>'));
    assert.ok(savedHtml.includes('夏日新标题'));
    assert.ok(savedHtml.includes('id="hero-title"'));
    assert.ok(savedHtml.includes('data-test="ok"'));
    assert.ok(savedHtml.includes('src="assets/logo.png"'));
    assert.ok(savedHtml.includes('来自源码的段落'));
    assert.ok(!savedHtml.includes('data-wf-'));
    assert.ok(!savedHtml.includes('contenteditable'));
    assert.ok(savedHtml.includes('\n    <h1'), '导出的 HTML 应有标准缩进');
    assert.ok(savedCss.includes('background: #112233;'));
    assert.ok(savedCss.includes('max-width: 1000px;'));
    assert.ok(savedCss.includes('.test-class'));
    assert.ok(savedJs.includes('__wfE2E'));
    assert.ok(fs.existsSync(path.join(projectDir, 'assets', 'logo.png')));

    log('返回欢迎页并检查上次保存卡片');
    await page.click('#editor-back');
    await waitWelcome(page);
    assert.equal(await page.locator('#card-last').isDisabled(), false);
    assert.match(await page.locator('#card-last-desc').innerText(), /最终标题/);

    log('套用模板（个人作品集）');
    await pushDialog(page, 'folder', projectsParent);
    await page.click('#card-template');
    await page.waitForSelector('.templates-modal');
    assert.equal(await page.locator('.templates-modal .template-card').count(), 6);
    await page.click('[data-use-template="portfolio"]');
    frame = await waitEditor(page);
    await frame.waitForSelector('.content, .page-content');
    await frame.waitForSelector('.page-content h1');
    assert.match(await frame.locator('.page-content h1').innerText(), /林夏/);
    assert.equal(await frame.locator('.page-content .hero').count(), 1);
    const tplCss = await codeValue(page, 'css');
    assert.ok(tplCss.includes('.hero'));
    assert.ok(fs.existsSync(path.join(projectsParent, '个人作品集', 'index.html')));
    await page.click('#editor-back');
    await waitWelcome(page);

    log('导入网页');
    await pushDialog(page, 'html', path.join(sourceDir, 'about.html'));
    await pushDialog(page, 'folder', importDest);
    await page.click('#card-import');
    frame = await waitEditor(page);
    await frame.waitForSelector('.page-content h1');
    assert.equal((await frame.locator('.page-content h1').innerText()).trim(), '导入的页面');
    const importedImg = await frame.locator('.page-content img').first().getAttribute('src');
    assert.equal(importedImg, 'assets/logo.png');
    assert.ok((await codeValue(page, 'css')).includes('background: #fefce8'));
    assert.ok((await codeValue(page, 'js')).includes('imported'));
    assert.ok(fs.existsSync(path.join(importDest, 'about', 'index.html')));
    await page.click('#editor-back');
    await waitWelcome(page);

    log('点击虚线框通过资源管理器打开已有项目');
    await pushDialog(page, 'folder', projectDir);
    await page.click('#welcome-dropzone');
    frame = await waitEditor(page);
    await frame.waitForSelector('.page-content h1');
    assert.equal((await frame.locator('.page-content h1').innerText()).trim(), '夏日新标题');
    assert.equal(await page.locator('#project-title-input').inputValue(), '最终标题');
    assert.equal(await frame.locator('.page-content #from-code').innerText(), '来自源码的段落');
    assert.ok((await codeValue(page, 'css')).includes('background: #112233;'));
    assert.ok((await codeValue(page, 'js')).includes('__wfE2E'));
    assert.equal((await frame.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor)), 'rgb(17, 34, 51)');
    await page.click('#editor-back');
    await waitWelcome(page);

    log('上次保存卡片重新打开最近保存的项目（导入示例）');
    await page.click('#card-last');
    frame = await waitEditor(page);
    await frame.waitForSelector('.page-content h1');
    assert.equal((await frame.locator('.page-content h1').innerText()).trim(), '导入的页面');
    await page.click('#editor-back');
    await waitWelcome(page);

    log('设置：修改昵称、背景预设、模糊度 + 上传自定义背景');
    await page.click('#welcome-btn-settings');
    await page.waitForSelector('#settings-nickname');
    await page.fill('#settings-nickname', '新昵称');
    await page.click('#settings-bg-grid [data-bg-id="sunset"]');
    await page.evaluate(() => {
      const range = document.querySelector('#settings-blur');
      range.value = '0';
      range.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.click('.modal [data-save]');
    await page.waitForSelector('.modal', { state: 'detached' });
    await page.waitForTimeout(200);
    assert.equal(await page.locator('#welcome-greeting').innerText(), `Hi，${await page.evaluate(() => { const h = new Date().getHours(); return h >= 5 && h < 12 ? '早上' : h >= 12 && h < 18 ? '中午' : '晚上'; })}好，新昵称`);
    let welcomeBg = await page.evaluate(() => {
      const el = document.querySelector('#welcome-bg');
      return { image: el.style.backgroundImage, filter: el.style.filter };
    });
    assert.match(welcomeBg.image, /sunset\.svg/);
    assert.equal(welcomeBg.filter, 'blur(0px)');

    await page.click('#welcome-btn-bg');
    await page.waitForSelector('#settings-bg-upload');
    await pushDialog(page, 'background', path.join(sourceDir, 'img', 'logo.png'));
    await page.click('#settings-bg-upload');
    await page.waitForTimeout(400);
    const customTiles = await page.locator('#settings-bg-grid [data-bg-type="custom"]').count();
    assert.equal(customTiles, 1);
    await page.click('.modal [data-save]');
    await page.waitForSelector('.modal', { state: 'detached' });
    await page.waitForTimeout(200);
    welcomeBg = await page.evaluate(() => document.querySelector('#welcome-bg').style.backgroundImage);
    assert.match(welcomeBg, /backgrounds/);
    assert.match(welcomeBg, /logo\.png/);
    assert.ok(fs.existsSync(path.join(userData, 'backgrounds', 'logo.png')));
    const savedSettings = JSON.parse(fs.readFileSync(path.join(userData, 'settings.json'), 'utf8'));
    assert.equal(savedSettings.nickname, '新昵称');
    assert.equal(savedSettings.background.customFile, 'logo.png');
    assert.ok(savedSettings.background.preset === '' || savedSettings.background.preset === 'aurora');
    assert.equal(savedSettings.background.blur, 0);

    log('重新观看引导（简约模式）');
    await page.click('#welcome-btn-guide');
    await page.waitForSelector('[data-onboard-mode="simple"]');
    await page.click('[data-onboard-mode="simple"]');
    await page.click('#onboard-next');
    await page.waitForSelector('.guide-check-list');
    for (let i = 0; i < 3; i += 1) {
      const label = await page.locator('#onboard-next').innerText();
      await page.click('#onboard-next');
      if (label.includes('完成')) break;
      await page.waitForTimeout(80);
    }
    await page.waitForSelector('.modal.onboarding', { state: 'detached' });
    await page.waitForTimeout(200);
    const settingsAfterGuide = JSON.parse(fs.readFileSync(path.join(userData, 'settings.json'), 'utf8'));
    assert.equal(settingsAfterGuide.defaultMode, 'simple');

    log('简约模式与开发者模式切换');
    await pushDialog(page, 'folder', projectDir);
    await page.click('#welcome-dropzone');
    frame = await waitEditor(page);
    await frame.waitForSelector('.page-content h1');
    assert.ok((await page.locator('#editor-screen').getAttribute('class')).includes('mode-simple'));
    assert.equal(await page.locator('[data-panel-tab="html"]').isVisible(), false, '简约模式下源码标签应隐藏');
    await page.click('.mode-btn[data-mode="developer"]');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('[data-panel-tab="html"]').isVisible(), true);
    assert.ok((await page.locator('.panel-pane[data-pane="html"]').getAttribute('class')).includes('active'));
    await page.click('.mode-btn[data-mode="simple"]');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('[data-panel-tab="html"]').isVisible(), false);
    await page.click('#editor-back');
    await waitWelcome(page);

    log('关于对话框');
    await page.click('#welcome-btn-about');
    await page.waitForSelector('.modal');
    assert.match(await page.locator('.modal-title').innerText(), /关于网页工坊/);
    await page.click('.modal [data-modal-ok]');
    await page.waitForSelector('.modal', { state: 'detached' });

    log('关闭应用并再次启动（应直接进入欢迎页）');
    await app.close();
    app = null;
    ({ app, page } = await launch(userData));
    page.on('pageerror', (err) => console.log('[pageerror-2]', err.message));
    await waitWelcome(page);
    assert.equal(await page.locator('.modal.onboarding').count(), 0, '后续启动不应再弹出引导');
    assert.equal(await page.locator('#welcome-greeting').innerText(), `Hi，${await page.evaluate(() => { const h = new Date().getHours(); return h >= 5 && h < 12 ? '早上' : h >= 12 && h < 18 ? '中午' : '晚上'; })}好，新昵称`);
    await page.click('#card-last');
    const frame2 = await waitEditor(page);
    await frame2.waitForSelector('.page-content h1');
    assert.equal((await frame2.locator('.page-content h1').innerText()).trim(), '导入的页面');
    await page.click('#editor-back');
    await waitWelcome(page);
    await pushDialog(page, 'folder', projectDir);
    await page.click('#welcome-dropzone');
    const frame3 = await waitEditor(page);
    await frame3.waitForSelector('.page-content h1');
    assert.equal((await frame3.locator('.page-content h1').innerText()).trim(), '夏日新标题');
    assert.ok((await codeValue(page, 'css')).includes('background: #112233;'));
    await page.click('#editor-back');
    await waitWelcome(page);

    await app.close();
    app = null;
    fs.rmSync(base, { recursive: true, force: true });
    console.log('\n✅ E2E 全部通过');
  } catch (error) {
    console.error('\n❌ E2E 失败：', error);
    if (app) {
      try {
        if (page && !page.isClosed()) {
          const shot = path.join(ROOT, 'e2e', 'failure.png');
          await page.screenshot({ path: shot });
          console.error('已保存失败截图：', shot);
        }
      } catch {
        // ignore
      }
      try {
        await app.close();
      } catch {
        // ignore
      }
    }
    process.exitCode = 1;
  }
}

main();
