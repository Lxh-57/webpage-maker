const { parse } = require('node-html-parser');

const DEFAULT_PAGE = Object.freeze({
  background: '#ffffff',
  color: '#1f2937',
  fontFamily: "'Microsoft YaHei', 'PingFang SC', 'Segoe UI', system-ui, sans-serif",
  maxWidth: '960px',
  padding: '48px 32px',
  accent: '#4f46e5'
});

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta',
  'param', 'source', 'track', 'wbr'
]);

const INLINE_TAGS = new Set([
  'a', 'abbr', 'b', 'br', 'code', 'em', 'i', 'img', 'kbd', 'mark', 's', 'small',
  'span', 'strong', 'sub', 'sup', 'time', 'u'
]);

const EDITOR_ATTRS = new Set([
  'contenteditable', 'spellcheck', 'draggable', 'tabindex', 'autocorrect',
  'autocapitalize', 'data-wf-selected', 'data-wf-editor'
]);

function normalizePage(page) {
  const source = page && typeof page === 'object' ? page : {};
  const out = {};
  for (const key of Object.keys(DEFAULT_PAGE)) {
    let value = source[key];
    if (typeof value !== 'string' || !value.trim()) value = DEFAULT_PAGE[key];
    value = value.replace(/<\/?[a-z][^>]*>/gi, '').replace(/[\r\n]+/g, ' ').trim();
    out[key] = value;
  }
  return out;
}

function buildBaseCss(page) {
  const p = normalizePage(page);
  const pageComment = JSON.stringify(p).replace(/\*\//g, '* /');
  return [
    `/* wf:page ${pageComment} */`,
    '/* wf:base-start */',
    '*,',
    '*::before,',
    '*::after {',
    '  box-sizing: border-box;',
    '}',
    '',
    'html,',
    'body {',
    '  margin: 0;',
    '  padding: 0;',
    '}',
    '',
    'body {',
    `  min-height: 100vh;`,
    `  background: ${p.background};`,
    `  color: ${p.color};`,
    `  font-family: ${p.fontFamily};`,
    '  line-height: 1.7;',
    '  -webkit-font-smoothing: antialiased;',
    '}',
    '',
    '.page-content {',
    `  max-width: ${p.maxWidth};`,
    '  margin: 0 auto;',
    `  padding: ${p.padding};`,
    '}',
    '',
    '.page-content img {',
    '  display: block;',
    '  max-width: 100%;',
    '  height: auto;',
    '  border-radius: 10px;',
    '}',
    '',
    '.page-content h1 {',
    '  margin: 0 0 0.6em;',
    '  font-size: 2.5rem;',
    '  line-height: 1.25;',
    '  letter-spacing: -0.02em;',
    '}',
    '',
    '.page-content h2 {',
    '  margin: 1.6em 0 0.6em;',
    '  font-size: 1.75rem;',
    '  line-height: 1.3;',
    '}',
    '',
    '.page-content h3 {',
    '  margin: 1.4em 0 0.5em;',
    '  font-size: 1.3rem;',
    '  line-height: 1.4;',
    '}',
    '',
    '.page-content p {',
    '  margin: 0 0 1em;',
    '}',
    '',
    '.page-content a {',
    `  color: ${p.accent};`,
    '  text-decoration: none;',
    '}',
    '',
    '.page-content a:hover {',
    '  text-decoration: underline;',
    '}',
    '',
    '.page-content button {',
    `  background: ${p.accent};`,
    '  color: #ffffff;',
    '  border: 0;',
    '  border-radius: 10px;',
    '  padding: 0.7em 1.5em;',
    '  font: inherit;',
    '  font-weight: 600;',
    '  cursor: pointer;',
    '  transition: filter 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;',
    '  box-shadow: 0 6px 18px rgba(79, 70, 229, 0.22);',
    '}',
    '',
    '.page-content button:hover {',
    '  filter: brightness(1.08);',
    '  transform: translateY(-1px);',
    '}',
    '',
    '.page-content button:active {',
    '  transform: translateY(0);',
    '}',
    '',
    '.page-content ul,',
    '.page-content ol {',
    '  margin: 0 0 1em;',
    '  padding-left: 1.5em;',
    '}',
    '',
    '.page-content li {',
    '  margin: 0.25em 0;',
    '}',
    '',
    '.page-content hr {',
    '  margin: 2rem 0;',
    '  border: 0;',
    '  border-top: 1px solid #e5e7eb;',
    '}',
    '',
    '.page-content blockquote {',
    '  margin: 1.4em 0;',
    '  padding: 0.6em 1.1em;',
    '  border-left: 4px solid ' + p.accent + ';',
    '  background: rgba(127, 127, 127, 0.08);',
    '  border-radius: 0 8px 8px 0;',
    '}',
    '',
    '.page-content pre {',
    '  margin: 0 0 1em;',
    '  padding: 1rem;',
    '  overflow-x: auto;',
    '  background: #111827;',
    '  color: #e5e7eb;',
    '  border-radius: 10px;',
    "  font-family: 'Cascadia Code', 'Consolas', monospace;",
    '  font-size: 0.9rem;',
    '  line-height: 1.6;',
    '}',
    '',
    '.page-content code {',
    "  font-family: 'Cascadia Code', 'Consolas', monospace;",
    '  font-size: 0.92em;',
    '}',
    '',
    '.page-content table {',
    '  width: 100%;',
    '  border-collapse: collapse;',
    '  margin: 0 0 1em;',
    '}',
    '',
    '.page-content th,',
    '.page-content td {',
    '  padding: 0.6em 0.8em;',
    '  border: 1px solid #e5e7eb;',
    '  text-align: left;',
    '}',
    '',
    '@media (max-width: 640px) {',
    '  .page-content {',
    '    padding: 28px 18px;',
    '  }',
    '',
    '  .page-content h1 {',
    '    font-size: 2rem;',
    '  }',
    '}',
    '/* wf:base-end */'
  ].join('\n');
}

function replaceBaseCss(css, page) {
  const base = buildBaseCss(page);
  if (css === undefined || css === null || !String(css).trim()) return base;
  const source = String(css);
  const fullBlock = /\/\* wf:page[\s\S]*?\/\* wf:base-start \*\/[\s\S]*?\/\* wf:base-end \*\//;
  if (fullBlock.test(source)) return source.replace(fullBlock, () => base);
  const baseOnly = /\/\* wf:base-start \*\/[\s\S]*?\/\* wf:base-end \*\//;
  if (baseOnly.test(source)) return source.replace(baseOnly, () => base);
  return source;
}

function extractPageFromCss(css) {
  if (!css) return normalizePage(null);
  const match = String(css).match(/\/\* wf:page (\{[\s\S]*?\}) \*\//);
  if (!match) return normalizePage(null);
  try {
    return normalizePage(JSON.parse(match[1]));
  } catch {
    return normalizePage(null);
  }
}

function buildInitialCss(page, customCss = '') {
  const base = buildBaseCss(page);
  const custom = String(customCss || '').trim();
  return custom ? `${base}\n\n${custom}\n` : `${base}\n`;
}

function buildDefaultJs() {
  return [
    '// 网页工坊生成的交互脚本',
    "document.addEventListener('DOMContentLoaded', () => {",
    "  document.querySelectorAll('a[href^=\"#\"]').forEach((link) => {",
    "    link.addEventListener('click', (event) => {",
    '      const target = document.querySelector(link.getAttribute(\'href\'));',
    '      if (target) {',
    '        event.preventDefault();',
    "        target.scrollIntoView({ behavior: 'smooth' });",
    '      }',
    '    });',
    '  });',
    '});',
    ''
  ].join('\n');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function attrString(node) {
  const attrs = node.attributes || {};
  const pairs = [];
  for (const [rawName, rawValue] of Object.entries(attrs)) {
    const name = rawName;
    if (!name || name.startsWith('data-wf-') || EDITOR_ATTRS.has(name)) continue;
    if (name === 'class') {
      const kept = String(rawValue || '')
        .split(/\s+/)
        .filter((token) => token && !token.startsWith('wf-'));
      if (!kept.length) continue;
      pairs.push(`class="${escapeAttr(kept.join(' '))}"`);
      continue;
    }
    if (rawValue === '' || rawValue === undefined || rawValue === null) {
      pairs.push(name);
    } else {
      pairs.push(`${name}="${escapeAttr(rawValue)}"`);
    }
  }
  return pairs.length ? ' ' + pairs.join(' ') : '';
}

function getTag(node) {
  return String(node.rawTagName || node.tagName || '').toLowerCase();
}

function isComment(node) {
  return node.nodeType === 8;
}

function isText(node) {
  return node.nodeType === 3;
}

function nodeText(node) {
  if (typeof node.textContent === 'string') return node.textContent;
  return node.rawText || node.text || '';
}

function isInlineNode(node) {
  if (isText(node)) return true;
  if (!node.tagName) return false;
  return INLINE_TAGS.has(getTag(node));
}

function hasOnlyInline(node) {
  if (isText(node) || isComment(node)) return true;
  const children = node.childNodes || [];
  return children.every((child) => isInlineNode(child));
}

function serializeInline(node) {
  if (isText(node)) {
    return escapeHtml(nodeText(node).replace(/\s+/g, ' '));
  }
  if (isComment(node)) return `<!--${node.rawText || ''}-->`;
  const tag = getTag(node);
  if (!tag) return escapeHtml(nodeText(node));
  if (VOID_TAGS.has(tag)) return `<${tag}${attrString(node)}>`;
  const inner = (node.childNodes || []).map(serializeInline).join('');
  return `<${tag}${attrString(node)}>${inner}</${tag}>`;
}

function formatPre(node, indent, lines) {
  const tag = getTag(node);
  const raw = nodeText(node).replace(/^\r?\n/, '').replace(/\s+$/, '');
  const open = `${indent}<${tag}${attrString(node)}>`;
  if (!raw) {
    lines.push(`${open}</${tag}>`);
    return;
  }
  lines.push(open);
  for (const part of raw.split(/\r?\n/)) lines.push(`${indent}  ${part}`);
  lines.push(`${indent}</${tag}>`);
}

function formatNode(node, indent, lines) {
  if (!node) return;
  if (isComment(node)) {
    lines.push(`${indent}<!--${String(node.rawText || '').trim()}-->`);
    return;
  }
  if (isText(node)) {
    const text = nodeText(node).replace(/\s+/g, ' ').trim();
    if (text) lines.push(`${indent}${escapeHtml(text)}`);
    return;
  }
  const tag = getTag(node);
  if (!tag) {
    for (const child of node.childNodes || []) formatNode(child, indent, lines);
    return;
  }
  if (VOID_TAGS.has(tag)) {
    lines.push(`${indent}<${tag}${attrString(node)}>`);
    return;
  }
  if (tag === 'pre') {
    formatPre(node, indent, lines);
    return;
  }
  const children = node.childNodes || [];
  const meaningful = children.filter((child) => {
    if (isText(child)) return nodeText(child).trim().length > 0;
    return true;
  });
  if (meaningful.length === 0) {
    lines.push(`${indent}<${tag}${attrString(node)}></${tag}>`);
    return;
  }
  if (meaningful.every((child) => isInlineNode(child))) {
    let inner = meaningful.map(serializeInline).join('');
    inner = inner.replace(/\s+/g, ' ').trim();
    lines.push(`${indent}<${tag}${attrString(node)}>${inner}</${tag}>`);
    return;
  }
  if (meaningful.every((child) => isText(child))) {
    const text = meaningful.map((child) => nodeText(child)).join(' ').replace(/\s+/g, ' ').trim();
    lines.push(`${indent}<${tag}${attrString(node)}>${escapeHtml(text)}</${tag}>`);
    return;
  }
  lines.push(`${indent}<${tag}${attrString(node)}>`);
  for (const child of children) formatNode(child, indent + '  ', lines);
  lines.push(`${indent}</${tag}>`);
}

function sanitizeNode(node) {
  if (!node || !node.childNodes) return;
  for (const child of [...node.childNodes]) {
    if (isComment(child)) continue;
    if (isText(child)) continue;
    const tag = getTag(child);
    if (['script', 'link', 'meta', 'title', 'style', 'base'].includes(tag)) {
      child.remove();
      continue;
    }
    const attrs = child.attributes || {};
    if (attrs['data-wf-editor'] !== undefined) {
      child.remove();
      continue;
    }
    if (tag === 'img' && attrs['data-asset-path']) {
      child.setAttribute('src', attrs['data-asset-path']);
      child.removeAttribute('data-asset-path');
    }
    for (const name of Object.keys(attrs)) {
      if (name.startsWith('data-wf-') || EDITOR_ATTRS.has(name)) child.removeAttribute(name);
    }
    sanitizeNode(child);
  }
}

function formatHtml(html) {
  const text = String(html ?? '');
  if (!text.trim()) return '';
  const source = /<body[\s>]/i.test(text) || /<html[\s>]/i.test(text)
    ? text
    : `<body>${text}</body>`;
  const root = parse(source);
  const body = root.querySelector('body');
  const container = body || root;
  if (body) {
    for (const extra of [...root.childNodes]) {
      if (extra === body) continue;
      if (extra.tagName && ['script', 'style', 'link'].includes(getTag(extra))) extra.remove();
    }
  }
  sanitizeNode(container);
  const lines = [];
  for (const child of container.childNodes || []) formatNode(child, '', lines);
  return lines.join('\n');
}

function resolveCss(css, page, updateBase = false) {
  if (css === undefined || css === null || !String(css).trim()) return buildBaseCss(page);
  const source = String(css);
  if (!source.includes('wf:base-start')) {
    return buildInitialCss(page, source.replace(/\/\* wf:page \{[\s\S]*?\} \*\/\s*/, ''));
  }
  if (updateBase) return replaceBaseCss(source, page);
  const trimmed = source.replace(/\s+$/, '');
  return `${trimmed}\n`;
}

function buildDocument({ title, bodyHtml, css }) {
  const safeTitle = escapeHtml(String(title || '未命名网页').trim() || '未命名网页');
  const formattedBody = formatHtml(bodyHtml);
  const bodyLines = formattedBody
    ? formattedBody.split('\n').map((line) => `  ${line}`).join('\n')
    : '  <main class="page-content"></main>';
  return [
    '<!DOCTYPE html>',
    '<html lang="zh-CN">',
    '<head>',
    '  <meta charset="UTF-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
    `  <title>${safeTitle}</title>`,
    '  <link rel="stylesheet" href="styles.css">',
    '</head>',
    '<body>',
    bodyLines,
    '  <script src="script.js"></script>',
    '</body>',
    '</html>',
    ''
  ].join('\n');
}

function generate({ html = '', title = '', page, css, js, updateBase = false } = {}) {
  const normalizedPage = normalizePage(page);
  const finalCss = resolveCss(css, normalizedPage, updateBase);
  const finalJs = js === undefined || js === null ? buildDefaultJs() : String(js);
  const bodyHtml = formatHtml(html);
  const document = buildDocument({ title, bodyHtml, css: finalCss, page: normalizedPage });
  return {
    html: document,
    css: finalCss,
    js: finalJs,
    body: bodyHtml,
    page: normalizedPage
  };
}

function parseDocumentParts(html) {
  const source = String(html ?? '');
  const root = parse(source);
  const titleNode = root.querySelector('title');
  const title = titleNode ? titleNode.textContent.trim() : '';
  const body = root.querySelector('body');
  const bodySource = body ? body.innerHTML : source;
  // Strip scripts/styles from extracted body before formatting.
  const cleaned = parse(`<body>${bodySource}</body>`);
  const cleanedBody = cleaned.querySelector('body');
  for (const el of [...cleanedBody.querySelectorAll('script, style, link')]) el.remove();
  const bodyHtml = formatHtml(cleanedBody.innerHTML);
  return { title, bodyHtml };
}

module.exports = {
  DEFAULT_PAGE,
  VOID_TAGS,
  INLINE_TAGS,
  normalizePage,
  buildBaseCss,
  replaceBaseCss,
  extractPageFromCss,
  buildInitialCss,
  buildDefaultJs,
  formatHtml,
  generate,
  parseDocumentParts,
  escapeHtml,
  escapeAttr
};
