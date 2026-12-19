/*
 * 网页工坊 Android 渲染层桥接
 *
 * 桌面版通过 Electron preload 暴露 window.webcraft；Android 版由这个文件提供
 * 同名 API，把文件读写、设置、选择器等交给 Java 原生层，并在渲染层内用
 * codegen.browser.js（由桌面版 codegen.js 打包而来）生成标准 HTML / CSS / JS。
 */
(function () {
  'use strict';

  const native = window.WebCraftAndroid;
  const pending = new Map();
  let asyncSeq = 0;

  const STARTER_BODY = [
    '<main class="page-content">',
    '  <h1>欢迎使用网页工坊</h1>',
    '  <p>点击文字即可直接编辑，从顶部工具栏插入标题、图片、按钮等元素，或拖拽调整顺序。</p>',
    '  <button type="button">开始探索</button>',
    '</main>'
  ].join('\n');

  function unwrap(raw) {
    let result;
    try {
      result = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (error) {
      throw new Error('原生桥返回了无法解析的数据');
    }
    if (!result || result.ok !== true) {
      throw new Error((result && result.error) || '操作失败');
    }
    return result.value;
  }

  function call(method, args) {
    if (!native) throw new Error('未连接到 Android 原生层');
    return unwrap(native.call(method, JSON.stringify(args || {})));
  }

  function callAsync(method, args) {
    return new Promise((resolve, reject) => {
      if (!native) {
        reject(new Error('未连接到 Android 原生层'));
        return;
      }
      const id = `wf-${Date.now()}-${++asyncSeq}`;
      pending.set(id, { resolve, reject });
      try {
        native.callAsync(method, JSON.stringify(args || {}), id);
      } catch (error) {
        pending.delete(id);
        reject(error);
      }
    });
  }

  window.__webcraftAsync = function (id, raw) {
    const item = pending.get(id);
    if (!item) return;
    pending.delete(id);
    try {
      item.resolve(unwrap(raw));
    } catch (error) {
      item.reject(error);
    }
  };

  function codegen() {
    if (!window.WebCraftCodegen) throw new Error('代码生成模块未加载');
    return window.WebCraftCodegen;
  }

  function buildPagePayload(raw) {
    if (!raw || typeof raw !== 'object') throw new Error('项目数据无效');
    const cg = codegen();
    const html = raw.indexHtml || '';
    const cssRaw = raw.stylesCss === undefined ? '' : raw.stylesCss;
    const jsRaw = raw.scriptJs;
    const parts = cg.parseDocumentParts(html);
    const page = cssRaw && String(cssRaw).includes('wf:page')
      ? cg.extractPageFromCss(cssRaw)
      : cg.normalizePage(null);
    let finalCss = cssRaw;
    if (!finalCss || !String(finalCss).trim()) {
      finalCss = cg.buildBaseCss(page);
    } else if (!String(finalCss).includes('wf:base-start')) {
      finalCss = cg.buildInitialCss(page, finalCss);
    } else {
      finalCss = `${String(finalCss).replace(/\s+$/, '')}\n`;
    }
    const finalJs = jsRaw === null || jsRaw === undefined ? cg.buildDefaultJs() : jsRaw;
    const title = String(parts.title || raw.name || raw.folderName || '未命名网页').trim() || '未命名网页';
    return {
      path: raw.path,
      name: raw.name || raw.folderName || title,
      folderName: raw.folderName || '',
      title,
      bodyHtml: parts.bodyHtml,
      css: finalCss,
      js: finalJs,
      page,
      baseHref: raw.baseHref || '',
      isNew: Boolean(raw.isNew),
      displayPath: raw.displayPath || raw.path || '',
      templateId: raw.templateId || 'blank'
    };
  }

  function generatedFiles(generated) {
    return { html: generated.html, css: generated.css, js: generated.js };
  }

  function isRemoteUrl(url) {
    return /^(https?:)?\/\//i.test(url) || /^data:/i.test(url) || /^blob:/i.test(url) || /^file:/i.test(url);
  }

  const projects = {
    async create(input) {
      const cg = codegen();
      const name = String((input && input.name) || '未命名网页').trim() || '未命名网页';
      const templateId = (input && input.templateId) || 'blank';
      let title = name;
      let page;
      let generated;

      if (templateId && templateId !== 'blank') {
        const tpl = await call('templates.read', { id: templateId });
        const parts = cg.parseDocumentParts(tpl.html || '');
        page = tpl.css && String(tpl.css).includes('wf:page')
          ? cg.extractPageFromCss(tpl.css)
          : cg.normalizePage(null);
        title = parts.title || name;
        generated = cg.generate({
          html: parts.bodyHtml,
          title,
          page,
          css: tpl.css,
          js: tpl.js
        });
      } else {
        page = cg.normalizePage(null);
        generated = cg.generate({
          html: STARTER_BODY,
          title: name,
          page,
          css: cg.buildInitialCss(page, ''),
          js: cg.buildDefaultJs()
        });
      }

      const raw = call('projects.create', {
        name,
        title,
        templateId,
        files: generatedFiles(generated)
      });
      const project = buildPagePayload(raw);
      project.templateId = templateId;
      return project;
    },

    async open(folderPath) {
      return buildPagePayload(call('projects.open', { path: folderPath }));
    },

    sync(payload) {
      return codegen().generate(payload || {});
    },

    async save(folderPath, payload) {
      const cg = codegen();
      const generated = cg.generate(payload || {});
      const saved = call('projects.save', {
        path: folderPath,
        title: (payload && payload.title) || '未命名网页',
        files: generatedFiles(generated)
      });
      return {
        ok: true,
        path: saved.path,
        savedAt: saved.savedAt,
        exported: saved.exported !== false,
        exportError: saved.exportError || '',
        code: { html: generated.html, css: generated.css, js: generated.js }
      };
    },

    addImage(projectPath) {
      return callAsync('projects.addImage', { path: projectPath });
    },

    async importHtml(input) {
      const cg = codegen();
      const sourceFile = (input && input.sourceFile) || '';
      const source = call('projects.readHtmlSource', { uri: sourceFile });
      const rawHtml = source && source.html ? String(source.html) : '';
      if (!rawHtml.trim()) throw new Error('所选网页文件为空');
      const stem = (source && source.stem) || '导入的网页';

      const parsed = new DOMParser().parseFromString(rawHtml, 'text/html');
      const titleNode = parsed.querySelector('title');
      const title = (titleNode && titleNode.textContent.trim()) || stem;

      const cssParts = [];
      let skippedCss = 0;
      for (const style of Array.from(parsed.querySelectorAll('style'))) {
        const content = style.textContent.trim();
        if (content) cssParts.push(content);
      }
      for (const link of Array.from(parsed.querySelectorAll('link'))) {
        const rel = String(link.getAttribute('rel') || '').toLowerCase().split(/\s+/);
        const href = String(link.getAttribute('href') || '').trim();
        if (!rel.includes('stylesheet') || !href) continue;
        if (isRemoteUrl(href)) {
          cssParts.push(`@import url("${href}");`);
        } else {
          skippedCss += 1;
        }
      }

      const jsParts = [];
      let skippedJs = 0;
      for (const script of Array.from(parsed.querySelectorAll('script'))) {
        const src = String(script.getAttribute('src') || '').trim();
        if (src) {
          if (!isRemoteUrl(src)) skippedJs += 1;
        } else {
          const inline = script.textContent.trim();
          if (inline) jsParts.push(inline);
        }
      }

      const body = parsed.body;
      if (!body) throw new Error('网页中未找到 body 内容');
      for (const node of Array.from(body.querySelectorAll('link, style, script'))) node.remove();

      let localImages = 0;
      for (const img of Array.from(body.querySelectorAll('img'))) {
        const src = String(img.getAttribute('src') || '').trim();
        if (src && !isRemoteUrl(src)) localImages += 1;
      }

      const page = cg.normalizePage(null);
      const css = cg.buildInitialCss(page, cssParts.join('\n\n'));
      const js = jsParts.length ? `${jsParts.join('\n\n')}\n` : cg.buildDefaultJs();
      const generated = cg.generate({
        html: body.innerHTML,
        title,
        page,
        css,
        js
      });

      const raw = call('projects.create', {
        name: stem,
        title,
        templateId: 'import',
        files: generatedFiles(generated)
      });
      const project = buildPagePayload(raw);
      project.templateId = 'import';
      const notes = [];
      if (skippedCss || skippedJs) notes.push('外部 CSS / JS');
      if (localImages) notes.push('本地图片');
      if (notes.length) {
        project.importWarning = `已导入网页。受 Android 文件访问限制，${notes.join('、')}未自动带入；如需完整保留资源，请在“打开已有项目”中改用“从文件夹导入项目”。`;
      }
      return project;
    },

    async importFolder() {
      const path = await callAsync('projects.importFolder', {});
      if (!path) return null;
      return projects.open(path);
    },

    list() {
      return call('projects.list') || [];
    },

    stat(targetPath) {
      return call('projects.stat', { path: targetPath });
    },

    async openExplorer(folderPath) {
      return call('projects.openExplorer', { path: folderPath });
    }
  };

  window.webcraft = {
    platform: 'android',

    app: {
      info() {
        return call('app.info');
      }
    },

    settings: {
      get() {
        return call('settings.get');
      },
      update(patch) {
        return call('settings.update', { patch: patch || {} });
      }
    },

    backgrounds: {
      list() {
        return call('backgrounds.list');
      },
      choose() {
        return callAsync('backgrounds.choose', {});
      }
    },

    dialogs: {
      pickFolder() {
        return callAsync('dialog.pickFolder', {});
      },
      pickHtml() {
        return callAsync('dialog.pickHtml', {});
      },
      pickImage() {
        return callAsync('dialog.pickImage', {});
      }
    },

    projects,

    templates: {
      list() {
        return call('templates.list') || [];
      }
    },

    getPathForFile() {
      return '';
    }
  };
})();
