import { api, $, $$, debounce, escapeHtml, formatTime, friendlyError, toast } from './api.js';
import { icon } from './icons.js';
import { CodePanel } from './code-panel.js';
import { openModal, promptInput, showConfirm, showPageSettingsDialog } from './modals.js';

const EDITOR_FRAME_CSS = `
html { cursor: default; }
body { min-height: 100vh; }
[data-wf-hover] { outline: 2px dashed rgba(196, 62, 28, 0.55) !important; outline-offset: 3px; cursor: pointer; }
[data-wf-selected] { outline: 2px solid #c43e1c !important; outline-offset: 3px; }
[contenteditable="true"] { outline: 2px solid #0f6cbd !important; outline-offset: 3px; cursor: text; caret-color: #0f6cbd; }
.wf-editor-handle { position: absolute; z-index: 2147483647; width: 24px; height: 24px; border-radius: 5px;
  background: #c43e1c; color: #fff; display: flex; align-items: center;
  justify-content: center; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25); cursor: grab; user-select: none;
  -webkit-user-select: none; border: 2px solid rgba(255, 255, 255, 0.9); touch-action: none; }
.wf-editor-handle:active { cursor: grabbing; }
.wf-editor-drop-line { position: absolute; z-index: 2147483646; background: #c43e1c; border-radius: 2px;
  box-shadow: none; pointer-events: none; }
@media (pointer: coarse) {
  .wf-editor-handle { width: 30px; height: 30px; border-radius: 9px; }
}
`;

const HANDLE_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg>';

const SKIP_SELECT_TAGS = new Set([
  'span', 'strong', 'b', 'em', 'i', 'u', 's', 'small', 'mark', 'code', 'sub', 'sup', 'br',
  'kbd', 'time', 'abbr', 'cite', 'q', 'label', 'font'
]);

const CONTAINER_TAGS = new Set([
  'main', 'div', 'section', 'article', 'header', 'footer', 'nav', 'aside', 'ul', 'ol', 'body', 'figure', 'td', 'th'
]);

const BLOCK_CHILD_TAGS = new Set([
  'div', 'p', 'ul', 'ol', 'section', 'article', 'header', 'footer', 'nav', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'blockquote', 'table', 'figure', 'pre', 'hr', 'main', 'aside'
]);

const EDITOR_ATTRS = new Set(['contenteditable', 'spellcheck', 'draggable']);

const TAG_LABELS = {
  h1: '一级标题', h2: '二级标题', h3: '三级标题', h4: '四级标题', h5: '五级标题', h6: '六级标题',
  p: '段落', div: '容器块', section: '区块', article: '卡片 / 文章', header: '页眉', footer: '页脚',
  nav: '导航', main: '页面主体', ul: '无序列表', ol: '有序列表', li: '列表项', img: '图片',
  a: '链接', button: '按钮', blockquote: '引用', hr: '分割线', table: '表格', tr: '表格行',
  td: '单元格', th: '表头单元格', pre: '代码块', span: '文本', figure: '插图', figcaption: '图注',
  strong: '加粗文本', em: '强调文本', video: '视频', audio: '音频', iframe: '嵌入框架'
};

const MANAGED_ATTRS = new Set(['id', 'class', 'style', 'href', 'src', 'alt', 'title', 'type', 'data-asset-path']);

function tagOf(el) {
  return el && el.tagName ? el.tagName.toLowerCase() : '';
}

function cssProp(name) {
  return name.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
}

function toHexColor(value) {
  const raw = String(value || '').trim();
  if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(raw)) {
    return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`.toLowerCase();
  }
  const match = raw.match(/rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)(?:[,\s/]+([0-9.]+))?\s*\)/i);
  if (match) {
    const alpha = match[4] === undefined ? 1 : Number(match[4]);
    if (alpha === 0) return null;
    const hex = (part) => Math.max(0, Math.min(255, Math.round(Number(part)))).toString(16).padStart(2, '0');
    return `#${hex(match[1])}${hex(match[2])}${hex(match[3])}`;
  }
  return null;
}

function attrValue(el, name) {
  const v = el.getAttribute(name);
  return v === null ? '' : v;
}

export class Editor {
  constructor(callbacks) {
    this.callbacks = callbacks || {};
    this.dom = {
      screen: $('#editor-screen'),
      back: $('#editor-back'),
      title: $('#project-title-input'),
      path: $('#project-path'),
      save: $('#btn-save'),
      saveIcon: $('#btn-save'),
      syncBadge: $('#sync-badge'),
      syncText: $('#sync-text'),
      modeSwitch: $('#mode-switch'),
      ribbonTabs: $('#ribbon-tabs'),
      ribbonPanels: $$('.ribbon-panel'),
      previewTitle: $('#preview-page-title'),
      iframe: $('#canvas-frame'),
      rightPanel: $('#right-panel'),
      resizer: $('#panel-resizer'),
      inspectorEmpty: $('#inspector-empty'),
      inspectorForm: $('#inspector-form'),
      statusPath: $('#status-path'),
      statusElements: $('#status-elements'),
      statusMode: $('#status-mode'),
      statusSaved: $('#status-saved'),
      fontSize: $('#font-size-select'),
      textColor: $('#text-color-input'),
      bgColor: $('#bg-color-input'),
      radius: $('#radius-select'),
      padding: $('#padding-select'),
      width: $('#width-select')
    };

    this.project = null;
    this.doc = null;
    this.win = null;
    this.selected = null;
    this.hovered = null;
    this.editingEl = null;
    this.handle = null;
    this.dropIndicator = null;
    this.dragState = null;
    this.paletteDragType = null;
    this.paletteDropTarget = null;
    this.page = null;
    this.currentCss = '';
    this.currentJs = '';
    this.pageDirty = false;
    this.dirty = false;
    this.mode = 'simple';
    this.sessionId = 0;
    this.syncSeq = 0;
    this.lastSnapshot = null;
    this.history = { undo: [], redo: [] };
    this.userResizedPanel = false;
    this.lastCode = null;

    this.syncDebounce = debounce(() => this.syncNow(), 140);
    this.commitSourceDebounce = debounce(() => this.commit(), 650);

    this.codePanel = new CodePanel({
      onSourceChange: (lang, value) => this.handleSourceChange(lang, value),
      onApplyClick: (lang) => this.handleApplyClick(lang),
      onTabChange: (tab) => this.handleTabChange(tab),
      onSave: () => this.saveProject()
    });

    this.bindHeader();
    this.bindRibbon();
    this.bindInspector();
    this.bindMode();
    this.bindResizer();
    this.bindKeyboard();
  }

  /* ============ Binding ============ */

  bindHeader() {
    this.dom.back.addEventListener('click', () => this.actionBack());
    this.dom.save.addEventListener('click', () => this.saveProject());
    this.dom.title.addEventListener('input', () => {
      const value = this.dom.title.value;
      this.dom.previewTitle.textContent = value || '未命名网页';
      this.updatePageThumbTitle(value);
      this.markDirty();
      this.syncDebounce();
    });
    this.dom.title.addEventListener('change', () => {
      if (this.project) this.project.title = this.dom.title.value.trim() || '未命名网页';
    });
    this.dom.title.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        this.dom.title.blur();
      }
    });
    this.dom.modeSwitch.addEventListener('click', (event) => {
      const btn = event.target.closest('.mode-btn');
      if (!btn) return;
      this.setMode(btn.dataset.mode);
    });
  }

  bindRibbon() {
    this.dom.ribbonTabs.addEventListener('click', (event) => {
      const tab = event.target.closest('.ribbon-tab');
      if (!tab) return;
      this.setRibbonTab(tab.dataset.ribbon);
    });

    const screen = this.dom.screen;
    screen.addEventListener('click', (event) => {
      const tab = event.target.closest('.ribbon-tab');
      if (tab) return;
      const insertBtn = event.target.closest('.insert-btn');
      if (insertBtn) {
        this.insertElement(insertBtn.dataset.insert);
        return;
      }
      const styleCmd = event.target.closest('[data-style-cmd]');
      if (styleCmd) {
        this.applyStyleCommand(styleCmd.dataset.styleCmd);
        return;
      }
      const alignBtn = event.target.closest('[data-align]');
      if (alignBtn) {
        this.applyAlign(alignBtn.dataset.align);
        return;
      }
      const actionBtn = event.target.closest('.tool-btn[data-action]');
      if (actionBtn) {
        this.handleAction(actionBtn.dataset.action);
      }
    });

    this.dom.fontSize.addEventListener('change', () => {
      this.setStyleFromRibbon('fontSize', this.dom.fontSize.value);
    });
    this.dom.textColor.addEventListener('input', () => {
      this.setStyleFromRibbon('color', this.dom.textColor.value, { liveOnly: true });
    });
    this.dom.textColor.addEventListener('change', () => {
      this.setStyleFromRibbon('color', this.dom.textColor.value);
    });
    this.dom.bgColor.addEventListener('input', () => {
      this.setStyleFromRibbon('backgroundColor', this.dom.bgColor.value, { liveOnly: true });
    });
    this.dom.bgColor.addEventListener('change', () => {
      this.setStyleFromRibbon('backgroundColor', this.dom.bgColor.value);
    });
    this.dom.radius.addEventListener('change', () => {
      this.setStyleFromRibbon('borderRadius', this.dom.radius.value);
    });
    this.dom.padding.addEventListener('change', () => {
      this.setStyleFromRibbon('padding', this.dom.padding.value);
    });
    this.dom.width.addEventListener('change', () => {
      this.setStyleFromRibbon('width', this.dom.width.value);
    });

    // Palette drag source
    screen.addEventListener('dragstart', (event) => {
      const btn = event.target.closest('.insert-btn');
      if (!btn) return;
      this.paletteDragType = btn.dataset.insert;
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'copy';
        try {
          event.dataTransfer.setData('text/plain', `wf-insert:${btn.dataset.insert}`);
        } catch {
          // ignore
        }
      }
    });
    screen.addEventListener('dragend', () => {
      this.paletteDragType = null;
      this.paletteDropTarget = null;
      this.hideDropIndicator();
    });
  }

  bindMode() {
    this.dom.screen.classList.add('mode-simple');
  }

  bindResizer() {
    const resizer = this.dom.resizer;
    const panel = this.dom.rightPanel;
    let startX = 0;
    let startWidth = 0;
    const onMove = (event) => {
      const dx = startX - event.clientX;
      const width = Math.max(280, Math.min(640, startWidth + dx));
      panel.style.width = `${width}px`;
      this.userResizedPanel = true;
    };
    const onUp = () => {
      resizer.classList.remove('dragging');
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      for (const tab of ['html', 'css', 'js']) {
        const editor = this.codePanel.editors[tab];
        if (editor) editor.refresh();
      }
    };
    resizer.addEventListener('mousedown', (event) => {
      event.preventDefault();
      startX = event.clientX;
      startWidth = panel.getBoundingClientRect().width;
      resizer.classList.add('dragging');
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }

  bindInspector() {
    const form = this.dom.inspectorForm;
    form.addEventListener('input', (event) => {
      const el = this.selected;
      if (!el) return;
      const target = event.target;
      if (target.matches('[data-prop="text"]')) {
        el.textContent = target.value;
        this.afterLiveEdit();
        return;
      }
      if (target.matches('[data-style]')) {
        const value = target.value.trim();
        this.applyStyleLive(target.dataset.style, value);
        return;
      }
      if (target.matches('[data-style-color]')) {
        const name = target.dataset.styleColor;
        el.style.setProperty(cssProp(name), target.value);
        const label = form.querySelector(`[data-color-label="${name}"]`);
        if (label) label.textContent = target.value;
        this.afterLiveEdit();
        return;
      }
      if (target.matches('[data-style-hex]')) {
        const name = target.dataset.styleHex;
        const value = target.value.trim();
        const hex = toHexColor(value);
        if (value === '') {
          el.style.removeProperty(cssProp(name));
        } else if (hex) {
          el.style.setProperty(cssProp(name), value);
          const picker = form.querySelector(`[data-style-color="${name}"]`);
          if (picker) picker.value = hex;
        } else {
          el.style.setProperty(cssProp(name), value);
        }
        this.afterLiveEdit();
        return;
      }
      if (target.matches('[data-attr]')) {
        this.applyAttr(el, target.dataset.attr, target.value);
        this.afterLiveEdit();
        return;
      }
      if (target.matches('[data-style-attr]')) {
        const value = target.value.trim();
        if (value) el.setAttribute('style', value);
        else el.removeAttribute('style');
        this.afterLiveEdit();
      }
    });

    form.addEventListener('change', (event) => {
      if (!this.selected) return;
      const target = event.target;
      if (target.matches('[data-prop], [data-style], [data-style-color], [data-style-hex], [data-attr], [data-style-attr]')) {
        this.commit();
      }
    });

    form.addEventListener('click', (event) => {
      const el = this.selected;
      if (!el) return;
      const actionBtn = event.target.closest('[data-insp-action]');
      if (actionBtn) {
        this.handleAction(actionBtn.dataset.inspAction);
        return;
      }
      const removeBtn = event.target.closest('[data-remove-attr]');
      if (removeBtn) {
        el.removeAttribute(removeBtn.dataset.removeAttr);
        this.commit();
        this.renderInspector(el);
        return;
      }
      const addBtn = event.target.closest('[data-add-attr]');
      if (addBtn) {
        const nameInput = form.querySelector('[data-new-attr-name]');
        const valueInput = form.querySelector('[data-new-attr-value]');
        const name = (nameInput ? nameInput.value : '').trim();
        const value = valueInput ? valueInput.value : '';
        if (!name) {
          toast('请输入属性名', 'info', 1800);
          if (nameInput) nameInput.focus();
          return;
        }
        if (!/^[a-zA-Z_:][-a-zA-Z0-9_:.]*$/.test(name)) {
          toast('属性名格式不正确', 'error', 1800);
          return;
        }
        if (/^on/i.test(name)) {
          toast('出于安全考虑，不支持添加事件处理属性', 'error', 2200);
          return;
        }
        if (name.startsWith('data-wf-') || EDITOR_ATTRS.has(name)) {
          toast('该属性名被编辑器保留，请换一个名称', 'error', 2200);
          return;
        }
        el.setAttribute(name, value);
        this.commit();
        this.renderInspector(el);
      }
    });
  }

  bindKeyboard() {
    this.onKeyDown = (event) => this.handleKeyDown(event);
    document.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('resize', () => this.positionHandle());
  }

  /* ============ Project lifecycle ============ */

  updatePageThumbTitle(value) {
    const el = document.getElementById('page-thumb-title');
    if (el) el.textContent = String(value || '').trim() || '未命名网页';
  }

  async loadProject(project, { mode } = {}) {
    this.sessionId += 1;
    this.syncDebounce.cancel();
    this.commitSourceDebounce.cancel();
    this.codePanel.cancelPending();
    this.codePanel.setCode({ html: '', css: '', js: '' }, { force: true });

    this.project = {
      ...project,
      page: project.page ? { ...project.page } : null
    };
    this.page = this.project.page || {};
    this.currentCss = project.css || '';
    this.currentJs = project.js || '';
    this.pageDirty = false;
    this.dirty = false;
    this.selected = null;
    this.hovered = null;
    this.editingEl = null;
    this.handle = null;
    this.dropIndicator = null;
    this.dragState = null;
    this.lastSnapshot = null;
    this.history = { undo: [], redo: [] };
    this.lastCode = null;
    this.syncSeq = 0;

    this.dom.title.value = project.title || '未命名网页';
    this.dom.previewTitle.textContent = project.title || '未命名网页';
    this.updatePageThumbTitle(project.title || '未命名网页');
    const displayPath = project.displayPath || project.path || '';
    this.dom.path.textContent = displayPath;
    this.dom.path.title = displayPath;
    this.dom.statusPath.textContent = displayPath;
    this.dom.statusPath.title = displayPath;
    this.dom.statusSaved.textContent = '尚未修改';
    this.dom.statusSaved.classList.remove('saved');
    this.setSyncState('ok');
    this.setRibbonTab('insert');
    this.clearSelection();
    this.updateHistoryButtons();

    this.setMode(mode || this.mode || 'simple', { silent: true });

    await this.createFrame();
    if (!this.doc) return;

    this.applyBody(project.bodyHtml || '');
    this.applyStyleToPreview();
    this.lastSnapshot = this.captureSnapshot();
    this.updateStatusElements();
    this.renderInspector(null);

    const token = this.sessionId;
    const res = await this.syncNow({ silent: true });
    if (token !== this.sessionId) return;
    if (res) {
      this.lastSnapshot = this.captureSnapshot();
      this.dom.statusSaved.textContent = '尚未修改';
    }
  }

  unload() {
    this.sessionId += 1;
    this.syncDebounce.cancel();
    this.commitSourceDebounce.cancel();
    this.codePanel.cancelPending();
    this.finishEditing({ silent: true });
    this.stopDragListeners();
    this.selected = null;
    this.doc = null;
    this.win = null;
    this.project = null;
    this.dirty = false;
  }

  isDirty() {
    return this.dirty;
  }

  markDirty() {
    if (this.dirty) return;
    this.dirty = true;
    if (this.dom.statusSaved) {
      this.dom.statusSaved.textContent = '有未保存的修改';
      this.dom.statusSaved.classList.remove('saved');
    }
  }

  async createFrame() {
    this.doc = null;
    this.win = null;
    const iframe = this.dom.iframe;
    const srcdoc = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><style id="wf-style"></style><style id="wf-editor-style">${EDITOR_FRAME_CSS}</style></head><body></body></html>`;
    await new Promise((resolve) => {
      const onLoad = () => {
        iframe.removeEventListener('load', onLoad);
        resolve();
      };
      iframe.addEventListener('load', onLoad);
      iframe.srcdoc = srcdoc;
    });
    const doc = iframe.contentDocument;
    const win = iframe.contentWindow;
    if (!doc || !win) return;
    this.doc = doc;
    this.win = win;

    const base = doc.createElement('base');
    base.href = this.project.baseHref || '';
    doc.head.insertBefore(base, doc.head.firstChild);

    this.styleEl = doc.getElementById('wf-style');
    this.ensureHandle();
    this.attachFrameListeners();
  }

  ensureHandle() {
    if (!this.doc) return;
    const existing = this.doc.querySelector('.wf-editor-handle');
    if (existing) existing.remove();
    const handle = this.doc.createElement('div');
    handle.className = 'wf-editor-handle';
    handle.setAttribute('data-wf-editor', '1');
    handle.title = '按住拖动以调整元素顺序';
    handle.innerHTML = HANDLE_SVG;
    handle.style.display = 'none';
    handle.addEventListener('pointerdown', (event) => this.startDrag(event));
    this.doc.body.appendChild(handle);
    this.handle = handle;
  }

  attachFrameListeners() {
    const doc = this.doc;
    const win = this.win;

    doc.addEventListener('click', (event) => this.onCanvasClick(event));
    doc.addEventListener('dblclick', (event) => this.onCanvasDblClick(event));
    doc.addEventListener('mousemove', (event) => this.onCanvasHover(event));
    doc.addEventListener('mouseleave', () => this.clearHover());
    doc.addEventListener('input', (event) => this.onCanvasInput(event));
    doc.addEventListener('focusout', (event) => this.onCanvasFocusOut(event));
    doc.addEventListener('keydown', this.onKeyDown);
    doc.addEventListener('submit', (event) => event.preventDefault());
    doc.addEventListener('dragstart', (event) => {
      if (event.target && event.target.closest && !event.target.closest('[data-wf-editor]')) event.preventDefault();
    });

    const preventNav = (event) => {
      const anchor = event.target.closest && event.target.closest('a');
      if (anchor) event.preventDefault();
    };
    doc.addEventListener('mousedown', (event) => {
      if (event.button === 1) event.preventDefault();
    });
    doc.addEventListener('auxclick', (event) => {
      if (event.target.closest && event.target.closest('a')) event.preventDefault();
    });
    doc.addEventListener('click', preventNav, true);

    // HTML5 drag from palette into iframe
    doc.addEventListener('dragover', (event) => {
      if (!this.paletteDragType) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      const target = this.computeDropTarget(event.clientX, event.clientY, null);
      this.paletteDropTarget = target;
      if (target && target.indicator) this.showDropIndicator(target.indicator);
      else this.hideDropIndicator();
    });
    doc.addEventListener('drop', (event) => {
      if (!this.paletteDragType) return;
      event.preventDefault();
      const type = this.paletteDragType;
      const target = this.computeDropTarget(event.clientX, event.clientY, null) || this.paletteDropTarget;
      this.paletteDragType = null;
      this.paletteDropTarget = null;
      this.hideDropIndicator();
      this.insertElement(type, target);
    });
    doc.addEventListener('dragleave', (event) => {
      if (event.relatedTarget) return;
      this.hideDropIndicator();
    });

    win.addEventListener('scroll', () => this.positionHandle(), true);
    win.addEventListener('resize', () => this.positionHandle());
  }

  /* ============ Canvas helpers ============ */

  contentRoot() {
    if (!this.doc) return null;
    return this.doc.querySelector('.page-content') || this.doc.body;
  }

  applyBody(html) {
    if (!this.doc) return;
    this.finishEditing({ silent: true });
    this.clearSelection();
    const body = this.doc.body;
    // Remove existing editor helpers before replacing content
    for (const node of Array.from(body.querySelectorAll('[data-wf-editor]'))) node.remove();
    this.dropIndicator = null;
    this.handle = null;
    body.innerHTML = html || '';
    this.ensureHandle();
    this.attachBodyOnlyListeners();
    this.updateStatusElements();
  }

  attachBodyOnlyListeners() {
    // Nothing extra: delegated listeners live on document/body that are not replaced.
  }

  applyStyleToPreview() {
    if (this.styleEl) this.styleEl.textContent = this.currentCss || '';
  }

  cleanBodyHtml() {
    if (!this.doc || !this.doc.body) return '';
    const clone = this.doc.body.cloneNode(true);
    for (const node of Array.from(clone.querySelectorAll('[data-wf-editor], script, link, style'))) node.remove();
    const nodes = [clone, ...clone.querySelectorAll('*')];
    for (const node of nodes) {
      if (!node.attributes) continue;
      for (const attr of Array.from(node.attributes)) {
        const name = attr.name.toLowerCase();
        if (name.startsWith('data-wf-') || EDITOR_ATTRS.has(name)) node.removeAttribute(attr.name);
      }
    }
    return clone.innerHTML;
  }

  updateStatusElements() {
    if (!this.dom.statusElements) return;
    const root = this.contentRoot();
    if (!root) {
      this.dom.statusElements.textContent = '';
      return;
    }
    const all = Array.from(root.querySelectorAll('*')).filter((el) => !el.hasAttribute('data-wf-editor'));
    this.dom.statusElements.textContent = `元素 ${all.length} 个`;
  }

  selectableFrom(target) {
    let node = target;
    if (!node) return null;
    if (node.nodeType === 3) node = node.parentElement;
    const root = this.contentRoot();
    if (!root || !node) return null;
    while (node && node !== root) {
      const tag = tagOf(node);
      if (!SKIP_SELECT_TAGS.has(tag)) return node;
      node = node.parentElement;
    }
    return null;
  }

  /* ============ Canvas selection & hover ============ */

  onCanvasClick(event) {
    if (!this.doc) return;
    const target = event.target;
    if (target && target.closest && target.closest('[data-wf-editor]')) return;
    if (this.editingEl) {
      if (this.editingEl === target || this.editingEl.contains(target)) return;
      this.finishEditing();
    }
    const el = this.selectableFrom(target);
    if (!el) {
      this.clearSelection();
      return;
    }
    const coarse = Boolean(this.win && this.win.matchMedia && this.win.matchMedia('(pointer: coarse)').matches);
    if (coarse && this.selected === el && this.canEditText(el)) {
      this.select(el);
      this.startEditing(el);
      return;
    }
    this.select(el);
  }

  onCanvasDblClick(event) {
    if (!this.doc) return;
    const target = event.target;
    if (target && target.closest && target.closest('[data-wf-editor]')) return;
    if (this.editingEl) {
      if (this.editingEl === target || this.editingEl.contains(target)) return;
      this.finishEditing();
    }
    const el = this.selectableFrom(target);
    if (!el) return;
    event.preventDefault();
    this.select(el);
    this.startEditing(el);
  }

  onCanvasHover(event) {
    if (this.dragState) return;
    if (this.editingEl) return;
    const el = this.selectableFrom(event.target);
    if (el === this.hovered) return;
    if (this.hovered) this.hovered.removeAttribute('data-wf-hover');
    this.hovered = el && el !== this.selected ? el : null;
    if (this.hovered) this.hovered.setAttribute('data-wf-hover', '1');
  }

  clearHover() {
    if (this.hovered) {
      this.hovered.removeAttribute('data-wf-hover');
      this.hovered = null;
    }
  }

  select(el) {
    if (!el || !this.doc) return;
    if (this.selected === el) {
      this.renderInspector(el);
      this.positionHandle();
      return;
    }
    if (this.selected) this.selected.removeAttribute('data-wf-selected');
    this.clearHover();
    this.selected = el;
    el.setAttribute('data-wf-selected', '1');
    this.renderInspector(el);
    this.updateToolbarControls(el);
    this.updateSelectionButtons();
    this.positionHandle();
  }

  clearSelection() {
    if (this.selected) this.selected.removeAttribute('data-wf-selected');
    this.selected = null;
    if (this.handle) this.handle.style.display = 'none';
    if (this.dom.inspectorForm) {
      this.dom.inspectorForm.classList.add('hidden');
      this.dom.inspectorForm.innerHTML = '';
    }
    if (this.dom.inspectorEmpty) this.dom.inspectorEmpty.classList.remove('hidden');
    this.updateSelectionButtons();
    this.resetToolbarControls();
  }

  updateSelectionButtons() {
    const has = Boolean(this.selected);
    for (const btn of $$('.needs-selection')) btn.disabled = !has;
  }

  positionHandle() {
    if (!this.handle || !this.doc || !this.win) return;
    const el = this.selected;
    if (!el || !el.isConnected || this.dragState) {
      if (this.handle) this.handle.style.display = 'none';
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      this.handle.style.display = 'none';
      return;
    }
    const scrollX = this.win.scrollX || 0;
    const scrollY = this.win.scrollY || 0;
    const docX = rect.left + scrollX;
    const docY = rect.top + scrollY;
    let left = docX - 30;
    let top = docY - 4;
    if (left < scrollX + 4) {
      left = docX + 6;
      top = docY - 30;
    }
    if (top < scrollY + 4) top = docY + 6;
    this.handle.style.display = 'flex';
    this.handle.style.left = `${Math.round(left)}px`;
    this.handle.style.top = `${Math.round(top)}px`;
  }

  /* ============ Text editing ============ */

  canEditText(el) {
    if (!el) return false;
    if (tagOf(el) === 'img' || tagOf(el) === 'hr') return false;
    const blocks = el.querySelectorAll('*');
    for (const child of blocks) {
      if (BLOCK_CHILD_TAGS.has(tagOf(child))) return false;
    }
    return true;
  }

  startEditing(el) {
    if (!this.canEditText(el)) {
      toast('这个元素包含多个子元素，请双击其中的标题或文字进行编辑', 'info', 2400);
      return;
    }
    if (this.editingEl === el) return;
    this.finishEditing();
    this.editingEl = el;
    el.setAttribute('contenteditable', 'true');
    el.setAttribute('spellcheck', 'false');
    el.focus();
    try {
      const sel = this.win.getSelection();
      sel.removeAllRanges();
      const range = this.doc.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.addRange(range);
    } catch {
      // ignore
    }
    this.positionHandle();
  }

  onCanvasInput(event) {
    if (!this.editingEl) return;
    const target = event.target;
    if (target !== this.editingEl && !this.editingEl.contains(target)) return;
    this.markDirty();
    this.scheduleSync();
    const textarea = this.dom.inspectorForm.querySelector('[data-prop="text"]');
    if (textarea && document.activeElement !== textarea) {
      textarea.value = this.editingEl.textContent;
    }
  }

  onCanvasFocusOut(event) {
    if (!this.editingEl) return;
    const next = event.relatedTarget;
    if (next && (next === this.editingEl || this.editingEl.contains(next))) return;
    const editing = this.editingEl;
    setTimeout(() => {
      if (!this.editingEl || this.editingEl !== editing) return;
      const active = this.doc && this.doc.activeElement;
      if (active && (active === editing || editing.contains(active))) return;
      this.finishEditing();
    }, 30);
  }

  finishEditing({ silent = false } = {}) {
    if (!this.editingEl) return;
    const el = this.editingEl;
    this.editingEl = null;
    el.removeAttribute('contenteditable');
    el.removeAttribute('spellcheck');
    if (!el.textContent.trim() && el.innerHTML.trim() === '') {
      el.innerHTML = '';
    }
    if (this.selected === el) {
      this.renderInspector(el);
      this.positionHandle();
    }
    if (!silent) this.commit();
    else this.scheduleSync();
  }

  /* ============ History & sync ============ */

  captureSnapshot() {
    return {
      body: this.cleanBodyHtml(),
      css: this.currentCss,
      js: this.currentJs,
      page: JSON.parse(JSON.stringify(this.page || {}))
    };
  }

  snapshotEquals(a, b) {
    if (!a || !b) return false;
    return a.body === b.body && a.css === b.css && a.js === b.js && JSON.stringify(a.page) === JSON.stringify(b.page);
  }

  commit() {
    if (!this.doc) return;
    this.commitSourceDebounce.cancel();
    const snap = this.captureSnapshot();
    if (this.lastSnapshot && this.snapshotEquals(snap, this.lastSnapshot)) {
      this.scheduleSync();
      return;
    }
    if (this.lastSnapshot) {
      this.history.undo.push(this.lastSnapshot);
      if (this.history.undo.length > 80) this.history.undo.shift();
    }
    this.history.redo = [];
    this.lastSnapshot = snap;
    this.updateHistoryButtons();
    this.markDirty();
    this.scheduleSync();
  }

  updateHistoryButtons() {
    const undoBtns = $$('[data-action="undo"]');
    const redoBtns = $$('[data-action="redo"]');
    const canUndo = this.history.undo.length > 0;
    const canRedo = this.history.redo.length > 0;
    for (const btn of undoBtns) btn.disabled = !canUndo;
    for (const btn of redoBtns) btn.disabled = !canRedo;
  }

  undo() {
    if (!this.history.undo.length) return;
    this.finishEditing({ silent: true });
    const prev = this.history.undo.pop();
    if (this.lastSnapshot) this.history.redo.push(this.lastSnapshot);
    this.applySnapshot(prev);
    this.lastSnapshot = prev;
    this.updateHistoryButtons();
    this.markDirty();
    this.scheduleSync();
  }

  redo() {
    if (!this.history.redo.length) return;
    this.finishEditing({ silent: true });
    const next = this.history.redo.pop();
    if (this.lastSnapshot) this.history.undo.push(this.lastSnapshot);
    this.applySnapshot(next);
    this.lastSnapshot = next;
    this.updateHistoryButtons();
    this.markDirty();
    this.scheduleSync();
  }

  applySnapshot(snap) {
    if (!snap || !this.doc) return;
    this.clearSelection();
    this.currentCss = snap.css;
    this.currentJs = snap.js;
    this.page = JSON.parse(JSON.stringify(snap.page || {}));
    this.pageDirty = false;
    this.applyBody(snap.body);
    this.applyStyleToPreview();
    this.codePanel.setCode({ css: snap.css, js: snap.js });
    if (!this.codePanel.isFocused('js')) this.currentJs = snap.js;
    this.updateStatusElements();
  }

  scheduleSync() {
    this.syncDebounce();
  }

  async syncNow({ updateBase = false, silent = false } = {}) {
    if (!this.project || !this.doc) return null;
    const token = this.sessionId;
    const seq = ++this.syncSeq;
    const baseUpdate = Boolean(updateBase || this.pageDirty);
    const payload = {
      html: this.cleanBodyHtml(),
      title: (this.dom.title.value || '').trim() || '未命名网页',
      page: { ...this.page },
      css: this.currentCss,
      js: this.currentJs,
      updateBase: baseUpdate
    };
    if (!silent) this.setSyncState('syncing');
    try {
      const res = await api.projects.sync(payload);
      if (token !== this.sessionId) return null;
      if (seq !== this.syncSeq) return res;
      this.lastCode = res;
      if (baseUpdate) {
        this.currentCss = res.css;
        this.pageDirty = false;
        this.codePanel.setCode({ css: res.css }, { force: true });
        this.codePanel.setCode({ html: res.html, js: res.js });
        if (!this.codePanel.isFocused('js')) this.currentJs = res.js;
        this.applyStyleToPreview();
      } else {
        this.codePanel.setCode({ html: res.html, css: res.css, js: res.js });
        if (!this.codePanel.isFocused('css')) this.currentCss = res.css;
        if (!this.codePanel.isFocused('js')) this.currentJs = res.js;
      }
      this.updateStatusElements();
      this.setSyncState('ok');
      return res;
    } catch (error) {
      if (token !== this.sessionId) return null;
      this.setSyncState('error');
      toast(`代码同步失败：${friendlyError(error)}`, 'error', 3600);
      return null;
    }
  }

  setSyncState(state) {
    const badge = this.dom.syncBadge;
    if (!badge) return;
    badge.classList.remove('syncing', 'error');
    if (state === 'syncing') {
      badge.classList.add('syncing');
      this.dom.syncText.textContent = '正在生成代码…';
    } else if (state === 'error') {
      badge.classList.add('error');
      this.dom.syncText.textContent = '同步失败';
    } else {
      this.dom.syncText.textContent = '已实时同步';
    }
  }

  /* ============ Source panel write-back ============ */

  handleTabChange(tab) {
    // hook for future; code panel handles active states itself
    void tab;
  }

  handleSourceChange(lang, value) {
    if (!this.project) return;
    if (lang === 'css') {
      this.currentCss = value;
      this.applyStyleToPreview();
      this.markDirty();
      this.scheduleSync();
      this.commitSourceDebounce();
    } else if (lang === 'js') {
      this.currentJs = value;
      this.markDirty();
      this.scheduleSync();
      this.commitSourceDebounce();
    } else if (lang === 'html') {
      this.applyHtmlSource(value, { explicit: false });
    }
  }

  handleApplyClick(lang) {
    if (!this.project) return;
    const value = this.codePanel.getValue(lang);
    if (lang === 'html') {
      this.applyHtmlSource(value, { explicit: true });
    } else if (lang === 'css') {
      this.currentCss = value;
      this.applyStyleToPreview();
      this.commit();
      this.scheduleSync();
      toast('CSS 已应用到画布', 'success', 1600);
    } else if (lang === 'js') {
      this.currentJs = value;
      this.commit();
      this.scheduleSync();
      toast('JavaScript 已保存', 'success', 1600);
    }
  }

  applyHtmlSource(value, { explicit = false } = {}) {
    if (!this.doc) return;
    const parser = new DOMParser();
    const parsed = parser.parseFromString(String(value || ''), 'text/html');
    const bodyEl = parsed.body;
    if (!bodyEl) {
      toast('HTML 中未找到 body 内容，无法应用', 'error');
      return;
    }
    const titleEl = parsed.querySelector('title');
    if (titleEl && titleEl.textContent.trim()) {
      const title = titleEl.textContent.trim();
      if (this.dom.title.value !== title) {
        this.dom.title.value = title;
        this.dom.previewTitle.textContent = title;
        this.updatePageThumbTitle(title);
      }
      if (this.project) this.project.title = title;
    }
    for (const node of Array.from(bodyEl.querySelectorAll('script, link, style'))) node.remove();
    const newBody = bodyEl.innerHTML;
    this.finishEditing({ silent: true });
    this.applyBody(newBody);
    this.commit();
    if (explicit) toast('HTML 已应用到画布', 'success', 1600);
  }

  /* ============ Actions ============ */

  async handleAction(action) {
    switch (action) {
      case 'save':
        await this.saveProject();
        break;
      case 'open-folder':
        if (this.project) await api.projects.openExplorer(this.project.path);
        break;
      case 'back':
        this.actionBack();
        break;
      case 'undo':
        this.undo();
        break;
      case 'redo':
        this.redo();
        break;
      case 'move-up':
        this.moveSelected(-1);
        break;
      case 'move-down':
        this.moveSelected(1);
        break;
      case 'duplicate':
        this.duplicateSelected();
        break;
      case 'delete':
        this.deleteSelected();
        break;
      case 'reset-style':
        this.resetSelectedStyle();
        break;
      case 'page-settings':
        this.openPageSettings();
        break;
      default:
        break;
    }
  }

  async actionBack() {
    if (this.dirty) {
      const ok = await showConfirm({
        title: '返回欢迎页',
        message: '当前网页有未保存的修改。返回欢迎页后未保存的内容将丢失，是否继续？',
        confirmLabel: '不保存并返回',
        cancelLabel: '继续编辑',
        danger: true
      });
      if (!ok) return;
    }
    this.unload();
    if (this.callbacks.onBack) this.callbacks.onBack();
  }

  moveSelected(direction) {
    const el = this.selected;
    if (!el || !el.parentElement) return;
    const container = el.parentElement;
    const siblings = Array.from(container.children).filter((child) => !child.hasAttribute('data-wf-editor'));
    const index = siblings.indexOf(el);
    const targetIndex = index + direction;
    if (index === -1 || targetIndex < 0 || targetIndex >= siblings.length) return;
    const target = siblings[targetIndex];
    if (direction < 0) container.insertBefore(el, target);
    else container.insertBefore(el, target.nextSibling);
    this.positionHandle();
    this.commit();
  }

  duplicateSelected() {
    const el = this.selected;
    if (!el || !el.parentElement) return;
    const clone = el.cloneNode(true);
    clone.removeAttribute('data-wf-selected');
    clone.removeAttribute('data-wf-hover');
    clone.removeAttribute('contenteditable');
    for (const node of [clone, ...clone.querySelectorAll('*')]) {
      for (const attr of Array.from(node.attributes || [])) {
        if (attr.name.startsWith('data-wf-')) node.removeAttribute(attr.name);
      }
    }
    el.parentElement.insertBefore(clone, el.nextSibling);
    this.select(clone);
    clone.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    this.commit();
  }

  deleteSelected() {
    const el = this.selected;
    if (!el || !el.parentElement) return;
    const parent = el.parentElement;
    el.remove();
    this.clearSelection();
    void parent;
    this.commit();
  }

  resetSelectedStyle() {
    const el = this.selected;
    if (!el) return;
    el.removeAttribute('style');
    this.renderInspector(el);
    this.updateToolbarControls(el);
    this.positionHandle();
    this.commit();
  }

  async openPageSettings() {
    const result = await showPageSettingsDialog(this.page || {});
    if (!result) return;
    await this.applyPageSettings(result);
  }

  async applyPageSettings(newPage) {
    this.page = { ...this.page, ...newPage };
    this.pageDirty = true;
    this.syncDebounce.cancel();
    const res = await this.syncNow({ updateBase: true, silent: true });
    if (res) {
      this.applyStyleToPreview();
      this.commit();
      toast('页面设置已应用', 'success', 1600);
    }
  }

  /* ============ Styling helpers ============ */

  applyStyleLive(name, value) {
    const el = this.selected;
    if (!el) return;
    const prop = cssProp(name);
    if (value === '') el.style.removeProperty(prop);
    else el.style.setProperty(prop, value);
    this.afterLiveEdit();
  }

  afterLiveEdit() {
    this.markDirty();
    this.scheduleSync();
    this.positionHandle();
  }

  setStyleFromRibbon(name, value, { liveOnly = false } = {}) {
    const el = this.selected;
    if (!el) return;
    const prop = cssProp(name);
    if (value === '' || value === null || value === undefined) el.style.removeProperty(prop);
    else el.style.setProperty(prop, value);
    this.afterLiveEdit();
    if (!liveOnly) {
      this.commit();
      this.renderInspector(el);
      this.updateToolbarControls(el);
    }
  }

  applyStyleCommand(cmd) {
    const el = this.selected;
    if (!el) return;
    const win = this.win;
    if (cmd === 'bold') {
      const current = el.style.fontWeight || win.getComputedStyle(el).fontWeight;
      const isBold = Number(current) >= 600 || current === 'bold';
      if (isBold && el.style.fontWeight) el.style.removeProperty('font-weight');
      else el.style.setProperty('font-weight', '700');
    } else if (cmd === 'italic') {
      const current = el.style.fontStyle || win.getComputedStyle(el).fontStyle;
      if (current === 'italic' && el.style.fontStyle) el.style.removeProperty('font-style');
      else el.style.setProperty('font-style', 'italic');
    } else if (cmd === 'underline') {
      if (el.style.textDecoration.includes('underline')) el.style.removeProperty('text-decoration');
      else el.style.setProperty('text-decoration', 'underline');
    }
    this.afterLiveEdit();
    this.commit();
    this.renderInspector(el);
    this.updateToolbarControls(el);
  }

  applyAlign(value) {
    const el = this.selected;
    if (!el) return;
    if (!value) el.style.removeProperty('text-align');
    else el.style.setProperty('text-align', value);
    this.afterLiveEdit();
    this.commit();
    this.renderInspector(el);
  }

  applyAttr(el, name, value) {
    const val = String(value ?? '');
    if (name === 'src' && tagOf(el) === 'img') el.removeAttribute('data-asset-path');
    if (name === 'id' || name === 'class') {
      const trimmed = val.trim();
      if (!trimmed) el.removeAttribute(name);
      else el.setAttribute(name, trimmed);
      return;
    }
    el.setAttribute(name, val);
  }

  updateToolbarControls(el) {
    if (!el || !this.win) return;
    const style = el.style;
    const computed = this.win.getComputedStyle(el);
    const fontSize = style.fontSize || '';
    const hasOption = Array.from(this.dom.fontSize.options).some((opt) => opt.value === fontSize);
    this.dom.fontSize.value = hasOption ? fontSize : '';
    const textHex = toHexColor(style.color || computed.color) || '#1f2937';
    this.dom.textColor.value = textHex;
    const bgHex = toHexColor(style.backgroundColor || computed.backgroundColor);
    this.dom.bgColor.value = bgHex || '#ffffff';
    const radius = style.borderRadius || '';
    this.dom.radius.value = Array.from(this.dom.radius.options).some((o) => o.value === radius) ? radius : '';
    const padding = style.padding || '';
    this.dom.padding.value = Array.from(this.dom.padding.options).some((o) => o.value === padding) ? padding : '';
    const width = style.width || '';
    this.dom.width.value = Array.from(this.dom.width.options).some((o) => o.value === width) ? width : '';
  }

  resetToolbarControls() {
    if (!this.dom.fontSize) return;
    this.dom.fontSize.value = '';
    this.dom.textColor.value = '#1f2937';
    this.dom.bgColor.value = '#ffffff';
    this.dom.radius.value = '';
    this.dom.padding.value = '';
    this.dom.width.value = '';
  }

  /* ============ Inspector ============ */

  renderInspector(el) {
    const form = this.dom.inspectorForm;
    const empty = this.dom.inspectorEmpty;
    if (!form || !empty) return;
    if (!el) {
      form.classList.add('hidden');
      form.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');
    form.classList.remove('hidden');
    const tag = tagOf(el);
    const label = TAG_LABELS[tag] || '元素';
    const style = el.style;
    const computed = this.win.getComputedStyle(el);
    const inlineColorHex = toHexColor(style.color || computed.color) || '#1f2937';
    const inlineBgHex = toHexColor(style.backgroundColor || computed.backgroundColor) || '#ffffff';
    const inlineColorRaw = style.color || '';
    const inlineBgRaw = style.backgroundColor || '';
    const alignValue = style.textAlign || '';
    const hasElementChildren = Array.from(el.children).some((c) => tagOf(c) !== 'br');
    const textSection = hasElementChildren
      ? `<div class="insp-hint">此元素包含子元素，双击画布中的文字可直接原位编辑，并保留原有格式。</div>`
      : `<textarea class="insp-textarea" data-prop="text" placeholder="输入文字内容">${escapeHtml(el.textContent)}</textarea>`;

    const specialRows = [];
    if (tag === 'a') {
      specialRows.push(`<div class="insp-row"><label>链接地址</label><div class="insp-control"><input class="insp-input" data-attr="href" value="${escapeHtml(attrValue(el, 'href'))}" placeholder="https://example.com 或 #section"></div></div>`);
    }
    if (tag === 'img') {
      specialRows.push(`<div class="insp-row"><label>图片地址</label><div class="insp-control"><input class="insp-input" data-attr="src" value="${escapeHtml(attrValue(el, 'src'))}" placeholder="assets/图片.png"></div></div>`);
      specialRows.push(`<div class="insp-row"><label>替代文字</label><div class="insp-control"><input class="insp-input" data-attr="alt" value="${escapeHtml(attrValue(el, 'alt'))}" placeholder="图片说明"></div></div>`);
    }
    if (tag === 'button') {
      specialRows.push(`<div class="insp-row"><label>按钮类型</label><div class="insp-control"><select class="insp-select" data-attr="type"><option value="button" ${attrValue(el, 'type') !== 'submit' && attrValue(el, 'type') !== 'reset' ? 'selected' : ''}>普通按钮 (button)</option><option value="submit" ${attrValue(el, 'type') === 'submit' ? 'selected' : ''}>提交按钮 (submit)</option><option value="reset" ${attrValue(el, 'type') === 'reset' ? 'selected' : ''}>重置按钮 (reset)</option></select></div></div>`);
    }
    specialRows.push(`<div class="insp-row"><label>提示文字</label><div class="insp-control"><input class="insp-input" data-attr="title" value="${escapeHtml(attrValue(el, 'title'))}" placeholder="鼠标悬停时显示"></div></div>`);

    const alignOptions = [
      ['', '默认'], ['left', '左对齐'], ['center', '居中'], ['right', '右对齐'], ['justify', '两端对齐']
    ].map(([value, text]) => `<option value="${value}" ${alignValue === value ? 'selected' : ''}>${text}</option>`).join('');

    const fontSizes = ['', '12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px', '40px', '48px', '64px'];
    const currentFontSize = style.fontSize || '';
    const fontSizeOptions = fontSizes.map((size) => `<option value="${size}" ${currentFontSize === size ? 'selected' : ''}>${size || '默认'}</option>`).join('');

    const customAttrs = [];
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name;
      if (MANAGED_ATTRS.has(name) || name.startsWith('data-wf-') || EDITOR_ATTRS.has(name)) continue;
      customAttrs.push(`<div class="insp-attr-item"><code>${escapeHtml(name)}</code><span>${escapeHtml(attr.value)}</span><button type="button" class="insp-attr-remove" data-remove-attr="${escapeHtml(name)}" title="移除属性">×</button></div>`);
    }

    form.innerHTML = `
      <div class="insp-head">
        <span class="insp-tag">${escapeHtml(tag)}</span>
        <span class="insp-name">${escapeHtml(label)}</span>
      </div>
      <div class="insp-section">
        <div class="insp-section-title">内容</div>
        ${textSection}
      </div>
      <div class="insp-section">
        <div class="insp-section-title">${tag === 'a' || tag === 'img' || tag === 'button' ? '链接与媒体' : '基础属性'}</div>
        ${specialRows.join('')}
      </div>
      <div class="insp-section">
        <div class="insp-section-title">样式</div>
        <div class="insp-row"><label>字号</label><div class="insp-control"><select class="insp-select" data-style="fontSize">${fontSizeOptions}</select></div></div>
        <div class="insp-row"><label>对齐</label><div class="insp-control"><select class="insp-select" data-style="textAlign">${alignOptions}</select></div></div>
        <div class="insp-row"><label>文字颜色</label><div class="insp-control"><span class="insp-color-value" data-color-label="color">${inlineColorHex}</span><input type="color" class="insp-color" data-style-color="color" value="${inlineColorHex}"></div></div>
        <div class="insp-row"><label>颜色值</label><div class="insp-control"><input class="insp-input" data-style-hex="color" value="${escapeHtml(inlineColorRaw)}" placeholder="${inlineColorHex}"></div></div>
        <div class="insp-row"><label>背景颜色</label><div class="insp-control"><span class="insp-color-value" data-color-label="backgroundColor">${inlineBgHex}</span><input type="color" class="insp-color" data-style-color="backgroundColor" value="${inlineBgHex}"></div></div>
        <div class="insp-row"><label>颜色值</label><div class="insp-control"><input class="insp-input" data-style-hex="backgroundColor" value="${escapeHtml(inlineBgRaw)}" placeholder="transparent"></div></div>
        <div class="insp-row"><label>圆角</label><div class="insp-control"><input class="insp-input" data-style="borderRadius" value="${escapeHtml(style.borderRadius || '')}" placeholder="如 12px 或 999px"></div></div>
        <div class="insp-row"><label>内边距</label><div class="insp-control"><input class="insp-input" data-style="padding" value="${escapeHtml(style.padding || '')}" placeholder="如 16px 24px"></div></div>
        <div class="insp-row"><label>外边距</label><div class="insp-control"><input class="insp-input" data-style="margin" value="${escapeHtml(style.margin || '')}" placeholder="如 0 0 16px"></div></div>
        <div class="insp-row"><label>宽度</label><div class="insp-control"><input class="insp-input" data-style="width" value="${escapeHtml(style.width || '')}" placeholder="如 100%、auto、320px"></div></div>
        <div class="insp-row"><label>高度</label><div class="insp-control"><input class="insp-input" data-style="height" value="${escapeHtml(style.height || '')}" placeholder="如 auto、240px"></div></div>
      </div>
      <div class="insp-section insp-dev">
        <div class="insp-section-title">高级属性（开发者模式）</div>
        <div class="insp-row"><label>id</label><div class="insp-control"><input class="insp-input" data-attr="id" value="${escapeHtml(attrValue(el, 'id'))}" placeholder="元素唯一标识"></div></div>
        <div class="insp-row"><label>class</label><div class="insp-control"><input class="insp-input" data-attr="class" value="${escapeHtml(attrValue(el, 'class'))}" placeholder="以空格分隔的类名"></div></div>
        <div class="insp-section-title" style="margin-top:10px">行内样式 style</div>
        <textarea class="insp-textarea" data-style-attr placeholder="color: #333; padding: 12px;">${escapeHtml(attrValue(el, 'style'))}</textarea>
        <div class="insp-section-title" style="margin-top:12px">自定义属性</div>
        <div class="insp-attrs-list">${customAttrs.join('') || '<div class="insp-hint">暂无自定义属性</div>'}</div>
        <div class="insp-attr-add">
          <input class="insp-input" data-new-attr-name placeholder="属性名，如 data-id">
          <input class="insp-input" data-new-attr-value placeholder="属性值">
          <button type="button" class="mini-btn" data-add-attr>添加</button>
        </div>
      </div>
      <div class="insp-btn-row">
        <button type="button" class="btn btn-sm" data-insp-action="move-up">${icon('arrow-up', 14)}上移</button>
        <button type="button" class="btn btn-sm" data-insp-action="move-down">${icon('arrow-down', 14)}下移</button>
        <button type="button" class="btn btn-sm" data-insp-action="duplicate">${icon('copy', 14)}复制</button>
        <button type="button" class="btn btn-sm btn-danger" data-insp-action="delete">${icon('trash', 14)}删除</button>
      </div>`;
  }

  /* ============ Handle drag & drop reorder ============ */

  isContainer(el) {
    return Boolean(el && CONTAINER_TAGS.has(tagOf(el)));
  }

  computeDropTarget(x, y, dragged) {
    if (!this.doc) return null;
    const root = this.contentRoot();
    let under = this.doc.elementFromPoint(x, y);
    if (!under) return null;
    if (under.closest && under.closest('[data-wf-editor]')) return null;
    const withinRoot = under === root || (root && root.contains(under));
    if (!withinRoot) return null;
    if (dragged && (under === dragged || dragged.contains(under))) return null;

    if (under === root) {
      return { container: root, reference: null, candidate: null, placement: null, indicator: null };
    }

    let candidate = under;
    while (candidate.parentElement && !this.isContainer(candidate.parentElement)) {
      candidate = candidate.parentElement;
    }
    if (!candidate || candidate === root) {
      return { container: root, reference: null, candidate: null, placement: null, indicator: null };
    }
    if (dragged && (candidate === dragged || dragged.contains(candidate))) return null;
    const container = candidate.parentElement;
    if (!container || (container !== root && !root.contains(container))) return null;

    const cRect = candidate.getBoundingClientRect();
    const siblings = Array.from(container.children).filter((child) => child !== candidate && !child.hasAttribute('data-wf-editor'));
    const sameRow = siblings.some((sib) => {
      const r = sib.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      const overlapY = Math.min(r.bottom, cRect.bottom) - Math.max(r.top, cRect.top);
      return overlapY > Math.min(r.height, cRect.height) * 0.55 && (r.left > cRect.left + r.width * 0.5 || r.right < cRect.right - r.width * 0.5);
    });

    let placement;
    let indicator;
    const scrollX = this.win.scrollX || 0;
    const scrollY = this.win.scrollY || 0;
    if (sameRow) {
      placement = x < cRect.left + cRect.width / 2 ? 'before' : 'after';
      const left = (placement === 'before' ? cRect.left - 5 : cRect.right + 2) + scrollX;
      indicator = {
        left,
        top: cRect.top + scrollY,
        width: 3,
        height: cRect.height
      };
    } else {
      placement = y < cRect.top + cRect.height / 2 ? 'before' : 'after';
      const top = (placement === 'before' ? cRect.top - 3 : cRect.bottom) + scrollY;
      const containerRect = container.getBoundingClientRect();
      const left = Math.max(cRect.left, containerRect.left) + scrollX + 2;
      const width = Math.max(30, Math.min(cRect.right, containerRect.right) - Math.max(cRect.left, containerRect.left) - 4);
      indicator = {
        left,
        top,
        width,
        height: 3
      };
    }
    const reference = placement === 'before' ? candidate : candidate.nextElementSibling;
    return { container, reference, candidate, placement, indicator };
  }

  showDropIndicator(rect) {
    if (!this.doc || !rect) return;
    if (!this.dropIndicator) {
      const line = this.doc.createElement('div');
      line.className = 'wf-editor-drop-line';
      line.setAttribute('data-wf-editor', '1');
      this.doc.body.appendChild(line);
      this.dropIndicator = line;
    }
    const line = this.dropIndicator;
    line.style.display = 'block';
    line.style.left = `${Math.round(rect.left)}px`;
    line.style.top = `${Math.round(rect.top)}px`;
    line.style.width = `${Math.round(rect.width)}px`;
    line.style.height = `${Math.round(rect.height)}px`;
  }

  hideDropIndicator() {
    if (this.dropIndicator) {
      this.dropIndicator.style.display = 'none';
    }
  }

  startDrag(event) {
    if (!this.selected || !this.doc) return;
    event.preventDefault();
    event.stopPropagation();
    this.finishEditing();
    const el = this.selected;
    const doc = this.doc;
    this.dragState = { el, target: null };
    if (this.handle) this.handle.style.cursor = 'grabbing';
    try {
      if (this.handle && this.handle.setPointerCapture && event.pointerId !== undefined) {
        this.handle.setPointerCapture(event.pointerId);
      }
    } catch {
      // Pointer capture is best-effort; drag still works while the pointer stays in the frame.
    }

    this.dragMove = (e) => {
      if (!this.dragState) return;
      const target = this.computeDropTarget(e.clientX, e.clientY, this.dragState.el);
      this.dragState.target = target;
      if (target && target.indicator) this.showDropIndicator(target.indicator);
      else this.hideDropIndicator();
    };
    this.dragUp = (e) => {
      const state = this.dragState;
      if (!state) return;
      const target = this.computeDropTarget(e.clientX, e.clientY, state.el) || state.target;
      this.stopDragListeners();
      this.hideDropIndicator();
      if (this.handle) this.handle.style.cursor = '';
      if (!target) return;
      const { container, reference } = target;
      if (!container || !state.el.parentElement) return;
      if (reference && reference.parentElement !== container) return;
      if (container === state.el.parentElement && (reference === state.el || reference === state.el.nextElementSibling)) {
        this.positionHandle();
        return;
      }
      container.insertBefore(state.el, reference);
      this.select(state.el);
      this.commit();
      this.positionHandle();
    };
    doc.addEventListener('pointermove', this.dragMove);
    doc.addEventListener('pointerup', this.dragUp);
    doc.addEventListener('pointercancel', this.dragUp);
    this.win.addEventListener('pointerup', this.dragUp);
    this.win.addEventListener('pointercancel', this.dragUp);
  }

  stopDragListeners() {
    if (this.dragMove && this.doc) {
      this.doc.removeEventListener('pointermove', this.dragMove);
      this.doc.removeEventListener('pointerup', this.dragUp);
      this.doc.removeEventListener('pointercancel', this.dragUp);
      if (this.win) {
        this.win.removeEventListener('pointerup', this.dragUp);
        this.win.removeEventListener('pointercancel', this.dragUp);
      }
    }
    if (this.dragState) {
      const el = this.dragState.el;
      if (el && el.removeAttribute) el.removeAttribute('data-wf-dragging');
    }
    this.dragState = null;
    this.dragMove = null;
    this.dragUp = null;
  }

  /* ============ Insertion ============ */

  insertMarkup(type) {
    switch (type) {
      case 'heading':
        return '<h2>这是新的标题</h2>';
      case 'text':
        return '<p>这是新的正文段落，点击文字即可直接编辑内容。</p>';
      case 'button':
        return '<button type="button">按钮文字</button>';
      case 'link':
        return '<p><a href="#">链接文字</a></p>';
      case 'list':
        return '<ul>\n  <li>列表项一</li>\n  <li>列表项二</li>\n  <li>列表项三</li>\n</ul>';
      case 'container':
        return '<div style="padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; margin-bottom: 16px;"><h3>容器标题</h3><p>在容器中放置其他内容。</p></div>';
      case 'quote':
        return '<blockquote>这是一段引用文字。</blockquote>';
      case 'divider':
        return '<hr>';
      default:
        return '<p>新元素</p>';
    }
  }

  resolveInsertTarget(target) {
    const root = this.contentRoot();
    if (!root || !this.doc) return { container: root, reference: null };
    if (target && target.container && this.doc.contains(target.container)) {
      const container = target.container;
      if (container === root || root.contains(container)) {
        const reference = target.reference && target.reference.parentElement === container ? target.reference : null;
        return { container, reference };
      }
    }
    const sel = this.selected;
    if (sel && sel.parentElement && (sel.parentElement === root || root.contains(sel.parentElement))) {
      return { container: sel.parentElement, reference: sel.nextElementSibling };
    }
    return { container: root, reference: null };
  }

  async insertElement(type, target = null) {
    if (!this.doc || !this.project) return;
    this.finishEditing();
    if (type === 'image') {
      let asset = null;
      try {
        asset = await api.projects.addImage(this.project.path);
      } catch (error) {
        toast(friendlyError(error), 'error');
        return;
      }
      if (!asset) return;
      const { container, reference } = this.resolveInsertTarget(target);
      const img = this.doc.createElement('img');
      img.setAttribute('src', asset.relPath);
      img.setAttribute('data-asset-path', asset.relPath);
      img.setAttribute('alt', '图片');
      container.insertBefore(img, reference);
      this.select(img);
      img.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      this.commit();
      this.positionHandle();
      return;
    }
    if (type === 'raw') {
      const snippet = await promptInput({
        title: '插入原始 HTML',
        subtitle: '面向开发者：输入任意 HTML 片段，脚本标签会被忽略，插入后可继续在画布中编辑。',
        label: 'HTML 片段',
        placeholder: '例如：<p>自定义内容 <strong>加粗</strong></p>',
        submitLabel: '插入',
        validate: (value) => (!value.trim() ? '请输入 HTML 片段' : null)
      });
      if (!snippet) return;
      const { container, reference } = this.resolveInsertTarget(target);
      const tpl = this.doc.createElement('template');
      tpl.innerHTML = snippet;
      for (const bad of Array.from(tpl.content.querySelectorAll('script, style, link, meta'))) bad.remove();
      const nodes = Array.from(tpl.content.childNodes);
      const firstElement = nodes.find((n) => n.nodeType === 1) || null;
      for (const node of nodes) container.insertBefore(node, reference);
      if (firstElement) {
        this.select(firstElement);
        firstElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      this.commit();
      this.positionHandle();
      return;
    }
    const markup = this.insertMarkup(type);
    const { container, reference } = this.resolveInsertTarget(target);
    const tpl = this.doc.createElement('template');
    tpl.innerHTML = markup;
    const node = tpl.content.firstElementChild;
    if (!node) return;
    container.insertBefore(node, reference);
    this.select(node);
    node.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    this.commit();
    this.positionHandle();
  }

  /* ============ Save ============ */

  async saveProject() {
    if (!this.project || !this.doc) return;
    if (this.editingEl) this.finishEditing();
    this.codePanel.flushPending();
    this.commitSourceDebounce.cancel();
    this.syncDebounce.cancel();
    const res = await this.syncNow({ updateBase: this.pageDirty || false, silent: false });
    if (!res) {
      toast('同步代码失败，保存已取消', 'error');
      return;
    }
    try {
      const payload = {
        html: this.cleanBodyHtml(),
        title: (this.dom.title.value || '').trim() || '未命名网页',
        page: { ...this.page },
        css: this.currentCss,
        js: this.currentJs
      };
      const saved = await api.projects.save(this.project.path, payload);
      this.project.title = payload.title;
      this.project.displayPath = saved.path || this.project.displayPath;
      this.currentCss = saved.code.css;
      this.currentJs = saved.code.js;
      this.dirty = false;
      this.dom.path.textContent = this.project.displayPath || '';
      this.dom.path.title = this.project.displayPath || '';
      this.dom.statusPath.textContent = this.project.displayPath || '';
      this.dom.statusPath.title = this.project.displayPath || '';
      this.dom.statusSaved.textContent = `已保存 · ${formatTime(saved.savedAt)}`;
      this.dom.statusSaved.classList.add('saved');
      this.dom.syncText.textContent = '已实时同步';
      this.setSyncState('ok');
      if (saved.exported === false) {
        toast(`已保存到应用工作区，但导出到“下载”失败：${saved.exportError || '请检查存储空间'}`, 'error', 4600);
      } else {
        toast(`已保存并导出到：${saved.path}`, 'success', 3200);
      }
      if (this.callbacks.onSaved) this.callbacks.onSaved(this.project, saved);
    } catch (error) {
      toast(`保存失败：${friendlyError(error)}`, 'error', 3600);
    }
  }

  /* ============ Modes & ribbon ============ */

  setMode(mode, { silent = false } = {}) {
    const next = mode === 'developer' ? 'developer' : 'simple';
    this.mode = next;
    const screen = this.dom.screen;
    screen.classList.toggle('mode-developer', next === 'developer');
    screen.classList.toggle('mode-simple', next === 'simple');
    for (const btn of $$('.mode-btn', this.dom.modeSwitch)) {
      btn.classList.toggle('active', btn.dataset.mode === next);
    }
    if (this.dom.statusMode) {
      this.dom.statusMode.textContent = next === 'developer' ? '开发者模式' : '简约模式';
    }
    if (!this.userResizedPanel) {
      this.dom.rightPanel.style.width = next === 'developer' ? '470px' : '330px';
    }
    if (next === 'developer') {
      const active = this.codePanel.getActiveTab();
      if (active === 'inspector') this.codePanel.setActiveTab('html');
    } else if (this.codePanel.getActiveTab() !== 'inspector') {
      this.codePanel.setActiveTab('inspector');
    }
    if (!silent) {
      try {
        Promise.resolve(api.settings.update({ defaultMode: next })).catch(() => {});
      } catch (error) {
        // 原生层不可用时仍允许切换当前会话的编辑模式
      }
      if (this.callbacks.onModeChanged) this.callbacks.onModeChanged(next);
    }
    for (const tab of ['html', 'css', 'js']) {
      const editor = this.codePanel.editors[tab];
      if (editor) setTimeout(() => editor.refresh(), 10);
    }
  }

  setRibbonTab(name) {
    for (const tab of $$('.ribbon-tab', this.dom.ribbonTabs)) {
      tab.classList.toggle('active', tab.dataset.ribbon === name);
    }
    for (const panel of this.dom.ribbonPanels) {
      panel.classList.toggle('active', panel.dataset.panel === name);
    }
  }

  /* ============ Keyboard ============ */

  handleKeyDown(event) {
    const key = event.key;
    const mod = event.ctrlKey || event.metaKey;
    const target = event.target;
    const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable) ||
      (target && target.closest && target.closest('.CodeMirror'));
    if (mod && (key === 's' || key === 'S')) {
      event.preventDefault();
      this.saveProject();
      return;
    }
    if (target && target.classList && target.classList.contains('cm-content')) return;
    if (typing) {
      if (key === 'Escape' && this.editingEl) {
        event.preventDefault();
        this.finishEditing();
      } else if (!this.editingEl && mod && (key === 'z' || key === 'Z' || key === 'y' || key === 'Y')) {
        // let native input undo inside inspector fields and CodeMirror
        if (target.closest && target.closest('.CodeMirror')) return;
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      }
      return;
    }
    if (mod && (key === 'z' || key === 'Z')) {
      event.preventDefault();
      if (event.shiftKey) this.redo();
      else this.undo();
      return;
    }
    if (mod && (key === 'y' || key === 'Y')) {
      event.preventDefault();
      this.redo();
      return;
    }
    if (mod && (key === 'd' || key === 'D')) {
      if (this.selected) {
        event.preventDefault();
        this.duplicateSelected();
      }
      return;
    }
    if (mod && !event.shiftKey && ['b', 'i', 'u'].includes(key.toLowerCase())) {
      if (this.selected) {
        event.preventDefault();
        this.applyStyleCommand(key.toLowerCase() === 'b' ? 'bold' : key.toLowerCase() === 'i' ? 'italic' : 'underline');
      }
      return;
    }
    if (key === 'Delete' || key === 'Backspace') {
      if (this.selected) {
        event.preventDefault();
        this.deleteSelected();
      }
      return;
    }
    if (key === 'Escape') {
      if (this.selected) {
        event.preventDefault();
        this.clearSelection();
      }
      return;
    }
    if ((key === 'Enter' || key === 'F2') && this.selected) {
      event.preventDefault();
      this.startEditing(this.selected);
      return;
    }
    if (event.altKey && (key === 'ArrowUp' || key === 'ArrowDown') && this.selected) {
      event.preventDefault();
      this.moveSelected(key === 'ArrowUp' ? -1 : 1);
    }
  }
}
