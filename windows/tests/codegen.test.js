const test = require('node:test');
const assert = require('node:assert/strict');
const codegen = require('../main/services/codegen');

test('formatHtml formats nested structure and strips editor attributes', () => {
  const html = '<main class="page-content"><h1 contenteditable="true" class="wf-foo title" data-wf-id="1">Hello <strong>World</strong></h1><p draggable="true">line one</p><div><img data-asset-path="assets/a.png" src="file:///tmp/x.png" alt="x"><p>嵌套段落</p></div></main>';
  const out = codegen.formatHtml(html);
  assert.match(out, /<h1 class="title">Hello <strong>World<\/strong><\/h1>/);
  assert.ok(!out.includes('contenteditable'));
  assert.ok(!out.includes('data-wf-'));
  assert.ok(!out.includes('wf-foo'));
  assert.match(out, /<img src="assets\/a\.png" alt="x">/);
  assert.ok(out.includes('  <p>line one</p>'));
  assert.ok(out.includes('  <div>\n    <img src="assets/a.png" alt="x">\n    <p>嵌套段落</p>\n  </div>'));
});

test('generate wraps complete document with css and js links', () => {
  const result = codegen.generate({
    html: '<main class="page-content"><h1>标题</h1><p>内容</p></main>',
    title: '测试 & <页面>',
    page: { background: '#000000', accent: '#ff0000' },
    css: codegen.buildInitialCss({ background: '#000000', accent: '#ff0000' }, '.hero { color: red; }'),
    js: 'console.log(1);'
  });
  assert.ok(result.html.startsWith('<!DOCTYPE html>'));
  assert.ok(result.html.includes('<title>测试 &amp; &lt;页面&gt;</title>'));
  assert.ok(result.html.includes('<link rel="stylesheet" href="styles.css">'));
  assert.ok(result.html.includes('<script src="script.js"></script>'));
  assert.ok(result.html.includes('  <main class="page-content">'));
  assert.ok(result.css.includes('background: #000000;'));
  assert.ok(result.css.includes('.hero { color: red; }'));
  assert.ok(result.js.includes('console.log(1);'));
});

test('page settings update base CSS without losing custom CSS', () => {
  const page1 = { background: '#ffffff', color: '#111111', accent: '#4f46e5' };
  const css1 = codegen.buildInitialCss(page1, '.custom { color: pink; }');
  assert.ok(css1.includes('background: #ffffff;'));
  const result = codegen.generate({
    html: '<main class="page-content"><p>hi</p></main>',
    title: 't',
    page: { ...page1, background: '#101010', accent: '#22c55e' },
    css: css1,
    js: '',
    updateBase: true
  });
  assert.ok(result.css.includes('background: #101010;'));
  assert.ok(result.css.includes('color: #22c55e;'));
  assert.ok(result.css.includes('.custom { color: pink; }'));
  assert.ok(result.css.includes('/* wf:base-start */'));
  // Without updateBase the existing base must remain untouched.
  const result2 = codegen.generate({
    html: '<main class="page-content"><p>hi</p></main>',
    title: 't',
    page: { ...page1, background: '#202020' },
    css: css1,
    js: ''
  });
  assert.ok(result2.css.includes('background: #ffffff;'));
  assert.ok(!result2.css.includes('background: #202020;'));
});

test('extractPageFromCss restores normalized page settings', () => {
  const page = { background: '#111111', color: '#eeeeee', accent: '#ff0000', maxWidth: '1000px', padding: '20px' };
  const css = codegen.buildBaseCss({ ...page, fontFamily: 'Arial' });
  const extracted = codegen.extractPageFromCss(css);
  assert.equal(extracted.background, '#111111');
  assert.equal(extracted.maxWidth, '1000px');
  assert.equal(extracted.fontFamily, 'Arial');
  assert.equal(extracted.accent, '#ff0000');
});

test('parseDocumentParts extracts title and body from full document', () => {
  const full = codegen.generate({ html: '<main class="page-content"><h1>标题</h1><p>正文</p></main>', title: '我的页面', js: '' }).html;
  const parts = codegen.parseDocumentParts(full);
  assert.equal(parts.title, '我的页面');
  assert.ok(parts.bodyHtml.includes('<h1>标题</h1>'));
  assert.ok(parts.bodyHtml.includes('<p>正文</p>'));
  assert.ok(!parts.bodyHtml.includes('<script'));
});

test('normalizePage strips dangerous html and invalid values', () => {
  const page = codegen.normalizePage({ accent: 'red;}</style><script>x</script>', maxWidth: '  1200px ', padding: '' });
  assert.ok(!page.accent.includes('<'));
  assert.ok(!page.accent.includes('</style'));
  assert.equal(page.maxWidth, '1200px');
  assert.equal(page.padding, codegen.DEFAULT_PAGE.padding);
});
