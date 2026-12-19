const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { parse } = require('node-html-parser');
const codegen = require('./codegen');

const INVALID_NAME_CHARS = /[<>:"/\\|?*\u0000-\u001f]/g;
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.ico', '.avif']);

const STARTER_BODY = [
  '<main class="page-content">',
  '  <h1>欢迎使用网页工坊</h1>',
  '  <p>点击文字即可直接编辑，从顶部工具栏插入标题、图片、按钮等元素，或用鼠标拖拽调整顺序。</p>',
  '  <button type="button">开始探索</button>',
  '</main>'
].join('\n');

function sanitizeName(name, fallback = '未命名网页') {
  let out = String(name || '').replace(INVALID_NAME_CHARS, ' ').replace(/\s+/g, ' ').trim();
  out = out.replace(/^\.+|\.+$/g, '').trim();
  if (!out) out = fallback;
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(out)) out = `${out}-项目`;
  return out.slice(0, 60);
}

function uniqueDir(parentDir, baseName) {
  const safe = sanitizeName(baseName);
  let candidate = path.join(parentDir, safe);
  let index = 2;
  while (fs.existsSync(candidate)) {
    candidate = path.join(parentDir, `${safe}-${index}`);
    index += 1;
  }
  return candidate;
}

function uniqueFileName(dir, originalName) {
  const parsed = path.parse(originalName);
  const base = sanitizeName(parsed.name, 'file').replace(/\s+/g, '-') || 'file';
  const ext = (parsed.ext || '').toLowerCase();
  let candidate = `${base}${ext}`;
  let index = 2;
  while (fs.existsSync(path.join(dir, candidate))) {
    candidate = `${base}-${index}${ext}`;
    index += 1;
  }
  return candidate;
}

function readFileSafe(file) {
  try {
    return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  } catch {
    return null;
  }
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function isRemoteUrl(url) {
  return /^(https?:)?\/\//i.test(url) || /^data:/i.test(url) || /^file:/i.test(url) || /^blob:/i.test(url);
}

class ProjectService {
  constructor({ settings, templatesRoot }) {
    this.settings = settings;
    this.templatesRoot = templatesRoot;
  }

  starterParts(title) {
    const page = codegen.normalizePage(null);
    return {
      title,
      bodyHtml: STARTER_BODY,
      css: codegen.buildInitialCss(page, ''),
      js: codegen.buildDefaultJs(),
      page
    };
  }

  buildOpenPayload(dir, { title, bodyHtml, css, js, page, isNew }) {
    const normalizedPage = codegen.normalizePage(page || codegen.extractPageFromCss(css));
    let finalCss = css;
    if (!finalCss || !String(finalCss).trim()) {
      finalCss = codegen.buildBaseCss(normalizedPage);
    } else if (!String(finalCss).includes('wf:base-start')) {
      finalCss = codegen.buildInitialCss(normalizedPage, finalCss);
    } else {
      finalCss = `${String(finalCss).replace(/\s+$/, '')}\n`;
    }
    const finalJs = js === null || js === undefined ? codegen.buildDefaultJs() : js;
    const safeBody = codegen.formatHtml(bodyHtml || '');
    return {
      path: dir,
      name: path.basename(dir),
      title: String(title || path.basename(dir)).trim() || path.basename(dir),
      bodyHtml: safeBody,
      css: finalCss,
      js: finalJs,
      page: normalizedPage,
      baseHref: pathToFileURL(dir.endsWith(path.sep) ? dir : dir + path.sep).href,
      isNew: Boolean(isNew)
    };
  }

  writeStandardFiles(dir, payload) {
    const generated = codegen.generate(payload);
    ensureDir(dir);
    ensureDir(path.join(dir, 'assets'));
    fs.writeFileSync(path.join(dir, 'index.html'), generated.html, 'utf8');
    fs.writeFileSync(path.join(dir, 'styles.css'), generated.css, 'utf8');
    fs.writeFileSync(path.join(dir, 'script.js'), generated.js, 'utf8');
    return generated;
  }

  readExistingProject(dir) {
    const htmlPath = path.join(dir, 'index.html');
    if (!fs.existsSync(htmlPath)) return null;
    const html = readFileSafe(htmlPath) || '';
    const parts = codegen.parseDocumentParts(html);
    const cssRaw = readFileSafe(path.join(dir, 'styles.css'));
    const jsRaw = readFileSafe(path.join(dir, 'script.js'));
    const page = cssRaw && cssRaw.includes('wf:page')
      ? codegen.extractPageFromCss(cssRaw)
      : codegen.normalizePage(null);
    const title = parts.title || path.basename(dir);
    return this.buildOpenPayload(dir, {
      title,
      bodyHtml: parts.bodyHtml,
      css: cssRaw,
      js: jsRaw === null ? codegen.buildDefaultJs() : jsRaw,
      page,
      isNew: false
    });
  }

  createProject({ parentDir, name, templateId = 'blank' }) {
    const parent = path.resolve(String(parentDir || ''));
    if (!fs.existsSync(parent) || !fs.statSync(parent).isDirectory()) {
      throw new Error('所选保存位置不存在或不是文件夹');
    }
    const title = sanitizeName(name);
    const targetDir = uniqueDir(parent, title);
    ensureDir(targetDir);

    let templateInfo = null;
    if (templateId && templateId !== 'blank') {
      const templateDir = path.join(this.templatesRoot, templateId);
      const metaPath = path.join(templateDir, 'template.json');
      if (fs.existsSync(metaPath)) {
        templateInfo = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        const existing = this.readExistingProject(templateDir);
        if (existing) {
          const generated = this.writeStandardFiles(targetDir, {
            html: existing.bodyHtml,
            title: existing.title || title,
            page: existing.page,
            css: existing.css,
            js: existing.js
          });
          const assetSource = path.join(templateDir, 'assets');
          if (fs.existsSync(assetSource)) fs.cpSync(assetSource, path.join(targetDir, 'assets'), { recursive: true });
          void generated;
        }
      }
    }

    if (!fs.existsSync(path.join(targetDir, 'index.html'))) {
      const parts = this.starterParts(title);
      this.writeStandardFiles(targetDir, {
        html: parts.bodyHtml,
        title,
        page: parts.page,
        css: parts.css,
        js: parts.js
      });
    }

    const savedAt = new Date().toISOString();
    this.settings.recordRecent(targetDir, title, { saved: true });
    const opened = this.readExistingProject(targetDir);
    opened.isNew = true;
    opened.templateId = templateInfo ? templateId : 'blank';
    return opened;
  }

  openProject(folderPath, { record = true } = {}) {
    const dir = path.resolve(String(folderPath || ''));
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
      throw new Error('项目文件夹不存在');
    }
    const existing = this.readExistingProject(dir);
    if (existing) {
      if (record) {
        let initialSavedAt = '';
        try {
          initialSavedAt = fs.statSync(path.join(dir, 'index.html')).mtime.toISOString();
        } catch {
          initialSavedAt = '';
        }
        this.settings.recordRecent(dir, existing.title, { opened: true, initialSavedAt });
      }
      return existing;
    }

    // Selected folder has no index.html yet: initialize it as a new project in place.
    const title = path.basename(dir) || '未命名网页';
    const parts = this.starterParts(title);
    this.writeStandardFiles(dir, {
      html: parts.bodyHtml,
      title,
      page: parts.page,
      css: parts.css,
      js: parts.js
    });
    this.settings.recordRecent(dir, title, { saved: true });
    const opened = this.readExistingProject(dir);
    opened.isNew = true;
    return opened;
  }

  saveProject(folderPath, payload) {
    const dir = path.resolve(String(folderPath || ''));
    if (!fs.existsSync(dir)) throw new Error('项目文件夹不存在，无法保存');
    const generated = this.writeStandardFiles(dir, payload);
    const title = String(payload.title || path.basename(dir));
    this.settings.recordRecent(dir, title, { saved: true });
    return {
      ok: true,
      path: dir,
      savedAt: new Date().toISOString(),
      code: { html: generated.html, css: generated.css, js: generated.js }
    };
  }

  syncCode(payload) {
    return codegen.generate(payload);
  }

  addImageAsset(projectDir, sourceFile) {
    const dir = path.resolve(String(projectDir || ''));
    if (!fs.existsSync(dir)) throw new Error('项目文件夹不存在');
    const ext = path.extname(sourceFile).toLowerCase();
    if (!IMAGE_EXTS.has(ext)) throw new Error('不支持的图片格式');
    const assetsDir = path.join(dir, 'assets');
    ensureDir(assetsDir);
    const fileName = uniqueFileName(assetsDir, path.basename(sourceFile));
    fs.copyFileSync(sourceFile, path.join(assetsDir, fileName));
    return { relPath: `assets/${fileName}`, fileName };
  }

  importHtmlFile(sourceFile, destParent) {
    const source = path.resolve(String(sourceFile || ''));
    if (!fs.existsSync(source) || !fs.statSync(source).isFile()) throw new Error('所选网页文件不存在');
    const parent = path.resolve(String(destParent || ''));
    if (!fs.existsSync(parent) || !fs.statSync(parent).isDirectory()) throw new Error('导入目标位置不存在');
    const sourceDir = path.dirname(source);
    const html = readFileSafe(source) || '';
    const root = parse(html);

    const titleNode = root.querySelector('title');
    const stem = path.parse(source).name;
    const title = (titleNode && titleNode.textContent.trim()) || sanitizeName(stem);

    const cssParts = [];
    for (const styleEl of root.querySelectorAll('style')) {
      const content = styleEl.textContent.trim();
      if (content) cssParts.push(content);
    }
    for (const link of root.querySelectorAll('link')) {
      const rel = String(link.getAttribute('rel') || '').toLowerCase();
      const href = String(link.getAttribute('href') || '').trim();
      if (!rel.split(/\s+/).includes('stylesheet') || !href) continue;
      if (isRemoteUrl(href)) {
        cssParts.push(`@import url("${href}");`);
        continue;
      }
      const cssFile = path.resolve(sourceDir, decodeURIComponent(href.split(/[?#]/)[0]));
      const content = readFileSafe(cssFile);
      if (content && content.trim()) cssParts.push(content);
    }

    const jsParts = [];
    for (const script of root.querySelectorAll('script')) {
      const src = String(script.getAttribute('src') || '').trim();
      if (src) {
        if (isRemoteUrl(src)) continue;
        const jsFile = path.resolve(sourceDir, decodeURIComponent(src.split(/[?#]/)[0]));
        const content = readFileSafe(jsFile);
        if (content && content.trim()) jsParts.push(content);
      } else {
        const inline = script.textContent.trim();
        if (inline) jsParts.push(inline);
      }
      script.remove();
    }

    const body = root.querySelector('body');
    let bodyHtml = body ? body.innerHTML : root.innerHTML;
    const dirTitle = title;
    const targetDir = uniqueDir(parent, sanitizeName(stem, '导入的网页'));
    ensureDir(targetDir);
    ensureDir(path.join(targetDir, 'assets'));

    // Extract and copy local images.
    const bodyRoot = parse(`<body>${bodyHtml}</body>`);
    const bodyEl = bodyRoot.querySelector('body');
    for (const link of [...bodyEl.querySelectorAll('link')]) link.remove();
    for (const styleEl of [...bodyEl.querySelectorAll('style')]) styleEl.remove();
    for (const img of bodyEl.querySelectorAll('img')) {
      const src = String(img.getAttribute('src') || '').trim();
      if (!src || isRemoteUrl(src)) continue;
      const cleanSrc = decodeURIComponent(src.split(/[?#]/)[0]);
      const absolute = path.resolve(sourceDir, cleanSrc);
      if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) continue;
      const fileName = uniqueFileName(path.join(targetDir, 'assets'), path.basename(absolute));
      fs.copyFileSync(absolute, path.join(targetDir, 'assets', fileName));
      img.setAttribute('src', `assets/${fileName}`);
    }
    for (const el of [...bodyEl.querySelectorAll('script')]) el.remove();
    bodyHtml = bodyEl.innerHTML;
    void dirTitle;

    const page = codegen.normalizePage(null);
    const customCss = cssParts.join('\n\n');
    const css = codegen.buildInitialCss(page, customCss);
    const js = jsParts.length ? `${jsParts.join('\n\n')}\n` : codegen.buildDefaultJs();
    this.writeStandardFiles(targetDir, { html: bodyHtml, title, page, css, js });
    this.settings.recordRecent(targetDir, title, { saved: true });
    const opened = this.readExistingProject(targetDir);
    opened.isNew = true;
    return opened;
  }
}

module.exports = { ProjectService, sanitizeName, uniqueDir, uniqueFileName, STARTER_BODY };
