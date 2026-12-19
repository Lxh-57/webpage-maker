const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const PRESET_ORDER = ['aurora', 'ocean', 'sunset', 'forest', 'dusk', 'paper'];
const PRESET_NAMES = {
  aurora: '极光',
  ocean: '深海',
  sunset: '落日',
  forest: '林间',
  dusk: '暮色',
  paper: '素纸'
};
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.avif']);
const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif'
};

class BackgroundsService {
  constructor({ presetsRoot, userDataDir }) {
    this.presetsRoot = presetsRoot;
    this.customDir = path.join(userDataDir, 'backgrounds');
  }

  ensureCustomDir() {
    fs.mkdirSync(this.customDir, { recursive: true });
  }

  listPresets() {
    if (!fs.existsSync(this.presetsRoot)) return [];
    const files = fs.readdirSync(this.presetsRoot)
      .filter((name) => /\.(svg|png|jpe?g|webp)$/i.test(name))
      .map((name) => path.parse(name).name);
    files.sort((a, b) => {
      const ia = PRESET_ORDER.indexOf(a);
      const ib = PRESET_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
    });
    return files.map((id) => {
      const file = fs.readdirSync(this.presetsRoot).find((name) => path.parse(name).name === id);
      const full = path.join(this.presetsRoot, file);
      return { id, name: PRESET_NAMES[id] || id, url: pathToFileURL(full).href, type: 'preset' };
    });
  }

  listCustom() {
    if (!fs.existsSync(this.customDir)) return [];
    return fs.readdirSync(this.customDir)
      .filter((name) => IMAGE_EXTS.has(path.extname(name).toLowerCase()))
      .map((name) => ({
        id: name,
        name: path.parse(name).name,
        url: pathToFileURL(path.join(this.customDir, name)).href,
        type: 'custom'
      }));
  }

  list() {
    const presets = this.listPresets();
    const custom = this.listCustom();
    return { presets, custom, all: [...presets, ...custom] };
  }

  resolveCurrent(background) {
    const list = this.list();
    const bg = background || {};
    if (bg.customFile) {
      const found = list.custom.find((item) => item.id === bg.customFile);
      if (found) return found;
    }
    if (bg.preset) {
      const found = list.presets.find((item) => item.id === bg.preset);
      if (found) return found;
    }
    return list.presets[0] || list.custom[0] || null;
  }

  addCustom(sourceFile) {
    const ext = path.extname(sourceFile).toLowerCase();
    if (!IMAGE_EXTS.has(ext)) throw new Error('不支持的背景图片格式');
    this.ensureCustomDir();
    const base = path.basename(sourceFile, path.extname(sourceFile))
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, '-')
      .replace(/^-+|-+$/g, '') || 'background';
    let fileName = `${base}${ext}`;
    let index = 2;
    while (fs.existsSync(path.join(this.customDir, fileName))) {
      fileName = `${base}-${index}${ext}`;
      index += 1;
    }
    fs.copyFileSync(sourceFile, path.join(this.customDir, fileName));
    return {
      id: fileName,
      name: path.parse(fileName).name,
      url: pathToFileURL(path.join(this.customDir, fileName)).href,
      type: 'custom'
    };
  }
}

module.exports = { BackgroundsService, PRESET_ORDER, PRESET_NAMES, MIME_BY_EXT };
