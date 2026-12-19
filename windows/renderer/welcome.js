import { api, $, formatDateTime, greetingWord, toast } from './api.js';

export class WelcomeView {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.settings = null;
    this.backgrounds = null;
    this.lastSaved = null;
    this.greetingTimer = null;
    this.dragging = false;
    this.bind();
  }

  bind() {
    $('#card-new').addEventListener('click', () => this.callbacks.onNew());
    $('#card-import').addEventListener('click', () => this.callbacks.onImport());
    $('#card-last').addEventListener('click', () => {
      if (!this.lastSaved) {
        toast('还没有保存过网页，先新建或套用模板试试吧', 'info');
        return;
      }
      this.callbacks.onLastSaved(this.lastSaved);
    });
    $('#card-template').addEventListener('click', () => this.callbacks.onTemplates());

    const dropzone = $('#welcome-dropzone');
    dropzone.addEventListener('click', () => this.callbacks.onOpenFolderDialog());
    dropzone.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.callbacks.onOpenFolderDialog();
      }
    });
    dropzone.addEventListener('dragenter', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.dragging = true;
      dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragover', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragleave', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.target === dropzone || !dropzone.contains(event.relatedTarget)) {
        this.dragging = false;
        dropzone.classList.remove('dragover');
      }
    });
    dropzone.addEventListener('drop', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.dragging = false;
      dropzone.classList.remove('dragover');
      const files = event.dataTransfer ? Array.from(event.dataTransfer.files || []) : [];
      if (!files.length) return;
      const file = files[0];
      let filePath = '';
      try {
        filePath = api.getPathForFile(file) || file.path || '';
      } catch {
        filePath = (file && file.path) || '';
      }
      this.callbacks.onDropFile(filePath, file);
    });
    // Prevent Electron from navigating when files are dropped outside the drop zone.
    window.addEventListener('dragover', (event) => event.preventDefault());
    window.addEventListener('drop', (event) => event.preventDefault());

    $('#welcome-btn-settings').addEventListener('click', () => this.callbacks.onSettings('general'));
    $('#welcome-btn-bg').addEventListener('click', () => this.callbacks.onSettings('background'));
    const themeCard = $('#welcome-theme-card');
    if (themeCard) themeCard.addEventListener('click', () => this.callbacks.onSettings('background'));
    $('#welcome-btn-guide').addEventListener('click', () => this.callbacks.onGuide());
    $('#welcome-btn-about').addEventListener('click', () => this.callbacks.onAbout());

    this.greetingTimer = setInterval(() => this.refreshGreeting(), 30000);
  }

  update({ settings, backgrounds, lastSaved, info }) {
    this.settings = settings;
    this.backgrounds = backgrounds || this.backgrounds;
    this.lastSaved = lastSaved || null;
    if (info && info.version) {
      $('#welcome-version').textContent = `v${info.version}`;
    }
    this.refreshGreeting();
    this.applyBackground();
    this.refreshLastSaved();
  }

  refreshGreeting() {
    if (!this.settings) return;
    const greeting = $('#welcome-greeting');
    if (greeting) {
      greeting.textContent = `Hi，${greetingWord()}好，${this.settings.nickname || '朋友'}`;
    }
  }

  resolveBackgroundUrl() {
    if (!this.backgrounds || !this.settings) return '';
    const bg = this.settings.background || {};
    if (bg.customFile) {
      const custom = (this.backgrounds.custom || []).find((item) => item.id === bg.customFile);
      if (custom) return custom.url;
    }
    if (bg.preset) {
      const preset = (this.backgrounds.presets || []).find((item) => item.id === bg.preset);
      if (preset) return preset.url;
    }
    const first = (this.backgrounds.presets || [])[0] || (this.backgrounds.custom || [])[0];
    return first ? first.url : '';
  }

  applyBackground() {
    const url = this.resolveBackgroundUrl();
    const bg = (this.settings && this.settings.background) || { blur: 8 };
    const el = $('#welcome-bg');
    if (!el) return;
    el.style.backgroundImage = url ? `url("${url}")` : 'none';
    el.style.filter = `blur(${Number(bg.blur) || 0}px)`;
  }

  refreshLastSaved() {
    const card = $('#card-last');
    const desc = $('#card-last-desc');
    if (!card || !desc) return;
    if (this.lastSaved && this.lastSaved.lastSavedAt) {
      card.disabled = false;
      card.classList.remove('disabled');
      const when = formatDateTime(this.lastSaved.lastSavedAt);
      desc.textContent = `${this.lastSaved.name}${when ? ' · ' + when : ''}`;
      card.title = `打开上次保存的项目：${this.lastSaved.path}`;
    } else {
      card.disabled = true;
      card.classList.add('disabled');
      desc.textContent = '暂无保存记录';
      card.title = '';
    }
  }
}
