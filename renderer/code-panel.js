import { $, $$, debounce } from './api.js';

const LANG_MODE = {
  html: 'htmlmixed',
  css: 'css',
  js: 'javascript'
};

export class CodePanel {
  constructor({ onSourceChange, onApplyClick, onTabChange, onSave }) {
    this.onSourceChange = onSourceChange;
    this.onApplyClick = onApplyClick;
    this.onTabChange = onTabChange;
    this.onSave = onSave;
    this.suppress = false;
    this.current = { html: '', css: '', js: '' };
    this.dirtyLangs = { html: false, css: false, js: false };
    this.activeTab = 'inspector';
    this.editors = {};
    this.pending = {};

    this.tabsEl = $('#panel-tabs');
    this.initEditors();
    this.bindTabs();
    this.bindApplyButtons();
  }

  initEditors() {
    for (const lang of ['html', 'css', 'js']) {
      const el = document.getElementById(`code-${lang}`);
      if (!el || typeof window.CodeMirror === 'undefined') continue;
      const editor = window.CodeMirror(el, {
        value: '',
        mode: LANG_MODE[lang],
        lineNumbers: true,
        lineWrapping: false,
        indentUnit: 2,
        tabSize: 2,
        autoCloseBrackets: true,
        matchBrackets: true,
        scrollbarStyle: 'native',
        extraKeys: {
          'Ctrl-S': () => {
            if (this.onSave) this.onSave();
          },
          'Cmd-S': () => {
            if (this.onSave) this.onSave();
          }
        }
      });
      this.editors[lang] = editor;
      this.pending[lang] = debounce((value) => {
        this.dirtyLangs[lang] = false;
        this.onSourceChange(lang, value);
      }, 500);
      editor.on('change', (cm, change) => {
        if (this.suppress || (change && change.origin === 'setValue')) return;
        const value = cm.getValue();
        this.current[lang] = value;
        this.dirtyLangs[lang] = true;
        this.pending[lang](value);
      });
      editor.on('blur', () => {
        if (this.pending[lang]) this.pending[lang].flush(this.editors[lang].getValue());
      });
    }
  }

  bindTabs() {
    if (!this.tabsEl) return;
    this.tabsEl.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-panel-tab]');
      if (!tab) return;
      this.setActiveTab(tab.dataset.panelTab);
      if (this.onTabChange) this.onTabChange(tab.dataset.panelTab);
    });
  }

  bindApplyButtons() {
    for (const btn of $$('[data-apply]')) {
      btn.addEventListener('click', () => {
        const lang = btn.dataset.apply;
        if (this.pending[lang]) this.pending[lang].cancel();
        this.onApplyClick(lang, false);
      });
    }
  }

  setActiveTab(tab) {
    this.activeTab = tab;
    for (const t of $$('[data-panel-tab]')) {
      t.classList.toggle('active', t.dataset.panelTab === tab);
    }
    for (const pane of $$('.panel-pane')) {
      const isTarget = pane.dataset.pane === tab;
      const isDev = pane.classList.contains('dev-only');
      const modeDev = document.getElementById('editor-screen').classList.contains('mode-developer');
      pane.classList.toggle('active', isTarget && (!isDev || modeDev));
    }
    if (this.editors[tab]) {
      setTimeout(() => this.editors[tab].refresh(), 10);
    }
  }

  getActiveTab() {
    return this.activeTab;
  }

  setEditorValue(lang, value, { force = false } = {}) {
    const editor = this.editors[lang];
    if (!editor) {
      this.current[lang] = value;
      return;
    }
    if (!force && editor.hasFocus() && document.activeElement && document.activeElement.closest('.CodeMirror')) {
      return;
    }
    if (editor.getValue() === value) return;
    this.suppress = true;
    try {
      editor.setValue(value);
      editor.clearHistory();
    } finally {
      this.suppress = false;
    }
    this.current[lang] = value;
  }

  setCode(code, options = {}) {
    for (const lang of ['html', 'css', 'js']) {
      if (code[lang] === undefined || code[lang] === null) continue;
      this.setEditorValue(lang, String(code[lang]), options);
    }
  }

  getValue(lang) {
    const editor = this.editors[lang];
    return editor ? editor.getValue() : this.current[lang];
  }

  focusLang(lang) {
    const editor = this.editors[lang];
    if (editor) setTimeout(() => editor.focus(), 20);
  }

  cancelPending() {
    for (const lang of Object.keys(this.pending)) {
      if (this.pending[lang]) this.pending[lang].cancel();
      if (this.dirtyLangs[lang] !== undefined) this.dirtyLangs[lang] = false;
    }
  }

  flushPending() {
    for (const lang of ['html', 'css', 'js']) {
      if (!this.dirtyLangs[lang]) continue;
      const editor = this.editors[lang];
      if (this.pending[lang]) this.pending[lang].cancel();
      this.dirtyLangs[lang] = false;
      const value = editor ? editor.getValue() : this.current[lang];
      this.current[lang] = value;
      this.onSourceChange(lang, value);
    }
  }

  isFocused(lang) {
    const editor = this.editors[lang];
    return Boolean(editor && editor.hasFocus());
  }
}
