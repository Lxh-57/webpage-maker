const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

class TemplatesService {
  constructor(templatesRoot) {
    this.root = templatesRoot;
  }

  list() {
    if (!fs.existsSync(this.root)) return [];
    const items = [];
    for (const entry of fs.readdirSync(this.root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dir = path.join(this.root, entry.name);
      const metaPath = path.join(dir, 'template.json');
      if (!fs.existsSync(metaPath)) continue;
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        const thumbPath = path.join(dir, meta.thumb || 'thumb.svg');
        items.push({
          id: meta.id || entry.name,
          name: meta.name || entry.name,
          description: meta.description || '',
          tags: Array.isArray(meta.tags) ? meta.tags : [],
          accent: meta.accent || '#c43e1c',
          thumbUrl: fs.existsSync(thumbPath) ? pathToFileURL(thumbPath).href : ''
        });
      } catch {
        // skip malformed template
      }
    }
    const order = ['portfolio', 'landing', 'personal', 'blog', 'resume', 'event'];
    items.sort((a, b) => {
      const ia = order.indexOf(a.id);
      const ib = order.indexOf(b.id);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    return items;
  }

  exists(id) {
    if (!/^[a-z0-9-]+$/i.test(String(id || ''))) return false;
    return fs.existsSync(path.join(this.root, id, 'template.json'));
  }
}

module.exports = { TemplatesService };
