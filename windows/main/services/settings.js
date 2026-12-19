const fs = require('fs');
const path = require('path');

const DEFAULT_SETTINGS = Object.freeze({
  nickname: '',
  onboardingComplete: false,
  defaultMode: 'simple',
  background: {
    preset: 'aurora',
    customFile: '',
    blur: 8
  },
  recentProjects: []
});

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function clampBlur(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_SETTINGS.background.blur;
  return Math.max(0, Math.min(30, Math.round(n)));
}

function sanitizeRecent(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || typeof item.path !== 'string' || !item.path) continue;
    const normalized = path.resolve(item.path);
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    out.push({
      path: normalized,
      name: typeof item.name === 'string' && item.name ? item.name : path.basename(normalized),
      lastSavedAt: typeof item.lastSavedAt === 'string' ? item.lastSavedAt : '',
      lastOpenedAt: typeof item.lastOpenedAt === 'string' ? item.lastOpenedAt : ''
    });
  }
  return out.slice(0, 12);
}

function sanitizeSettings(input) {
  const source = input && typeof input === 'object' ? input : {};
  const bg = source.background && typeof source.background === 'object' ? source.background : {};
  const nickname = typeof source.nickname === 'string' ? source.nickname.trim().slice(0, 20) : '';
  const preset = typeof bg.preset === 'string' && bg.preset ? bg.preset : DEFAULT_SETTINGS.background.preset;
  const customFile = typeof bg.customFile === 'string' ? bg.customFile : '';
  return {
    nickname,
    onboardingComplete: source.onboardingComplete === true && nickname.length > 0,
    defaultMode: source.defaultMode === 'developer' ? 'developer' : 'simple',
    background: {
      preset,
      customFile,
      blur: clampBlur(bg.blur)
    },
    recentProjects: sanitizeRecent(source.recentProjects)
  };
}

class SettingsService {
  constructor(userDataDir) {
    this.dir = userDataDir;
    this.file = path.join(userDataDir, 'settings.json');
    this.data = clone(DEFAULT_SETTINGS);
    this.load();
  }

  load() {
    try {
      const raw = fs.readFileSync(this.file, 'utf8');
      this.data = sanitizeSettings(JSON.parse(raw));
    } catch {
      this.data = clone(DEFAULT_SETTINGS);
    }
    return this.get();
  }

  save() {
    fs.mkdirSync(this.dir, { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmp, this.file);
  }

  get() {
    return clone(this.data);
  }

  update(patch = {}) {
    const next = clone(this.data);
    if (typeof patch.nickname === 'string') next.nickname = patch.nickname.trim().slice(0, 20);
    if (typeof patch.onboardingComplete === 'boolean') next.onboardingComplete = patch.onboardingComplete;
    if (patch.defaultMode === 'simple' || patch.defaultMode === 'developer') next.defaultMode = patch.defaultMode;
    if (patch.background && typeof patch.background === 'object') {
      if (typeof patch.background.preset === 'string') next.background.preset = patch.background.preset;
      if (typeof patch.background.customFile === 'string') next.background.customFile = patch.background.customFile;
      if (patch.background.blur !== undefined) next.background.blur = clampBlur(patch.background.blur);
    }
    this.data = sanitizeSettings(next);
    this.save();
    return this.get();
  }

  recordRecent(projectPath, name, { saved = false, opened = false, initialSavedAt = '' } = {}) {
    const normalized = path.resolve(projectPath);
    const now = new Date().toISOString();
    const list = clone(this.data.recentProjects);
    let entry = list.find((item) => item.path === normalized);
    if (!entry) {
      entry = { path: normalized, name: name || path.basename(normalized), lastSavedAt: '', lastOpenedAt: '' };
      list.unshift(entry);
    }
    if (name) entry.name = name;
    if (saved) entry.lastSavedAt = now;
    if (opened) entry.lastOpenedAt = now;
    if (!entry.lastSavedAt && initialSavedAt) entry.lastSavedAt = initialSavedAt;
    this.data.recentProjects = sanitizeRecent(list);
    this.save();
    return clone(entry);
  }

  removeRecent(projectPath) {
    const normalized = path.resolve(projectPath);
    this.data.recentProjects = this.data.recentProjects.filter((item) => item.path !== normalized);
    this.save();
    return this.get();
  }

  getRecentWithStatus() {
    return this.data.recentProjects.map((item) => ({
      ...item,
      exists: fs.existsSync(item.path)
    }));
  }

  getLastSaved() {
    const list = this.data.recentProjects
      .filter((item) => item.lastSavedAt)
      .sort((a, b) => String(b.lastSavedAt).localeCompare(String(a.lastSavedAt)));
    return list[0] || null;
  }
}

module.exports = { SettingsService, DEFAULT_SETTINGS, sanitizeSettings, clampBlur };
