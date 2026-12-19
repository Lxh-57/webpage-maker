import { icon, iconify } from './icons.js';
import { api, escapeHtml, formatDateTime, friendlyError, toast } from './api.js';

const modalStack = [];

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  const top = modalStack[modalStack.length - 1];
  if (top && top.closable) {
    event.preventDefault();
    top.close(null);
  }
});

export function openModal({
  title = '',
  subtitle = '',
  body = '',
  footer = '',
  className = '',
  closable = true,
  onMount = null,
  onClose = null
}) {
  const root = document.createElement('div');
  root.className = 'modal-backdrop';
  root.innerHTML = `
    <div class="modal ${className}" role="dialog" aria-modal="true">
      <div class="modal-head">
        <div>
          <h3 class="modal-title"></h3>
          ${subtitle ? '<p class="modal-subtitle"></p>' : ''}
        </div>
        ${closable ? `<button class="modal-close" type="button" title="关闭" data-modal-close>${icon('x', 18)}</button>` : ''}
      </div>
      <div class="modal-body"></div>
      <div class="modal-foot ${footer ? '' : 'hidden'}"></div>
    </div>`;
  const modalEl = root.querySelector('.modal');
  modalEl.querySelector('.modal-title').textContent = title;
  const subEl = modalEl.querySelector('.modal-subtitle');
  if (subEl) subEl.textContent = subtitle;
  const bodyEl = modalEl.querySelector('.modal-body');
  const footEl = modalEl.querySelector('.modal-foot');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else if (body) bodyEl.appendChild(body);
  if (typeof footer === 'string') footEl.innerHTML = footer;
  else if (footer) footEl.appendChild(footer);
  iconify(modalEl);

  let closed = false;
  const controller = {
    root,
    modalEl,
    bodyEl,
    footEl,
    closable,
    setBody(content) {
      bodyEl.innerHTML = '';
      if (typeof content === 'string') bodyEl.innerHTML = content;
      else if (content) bodyEl.appendChild(content);
      iconify(bodyEl);
    },
    setFooter(content) {
      footEl.innerHTML = '';
      if (typeof content === 'string') footEl.innerHTML = content;
      else if (content) footEl.appendChild(content);
      footEl.classList.toggle('hidden', !content);
      iconify(footEl);
    },
    setSubtitle(text) {
      let el = modalEl.querySelector('.modal-subtitle');
      if (!el) {
        el = document.createElement('p');
        el.className = 'modal-subtitle';
        modalEl.querySelector('.modal-head > div').appendChild(el);
      }
      el.textContent = text;
    },
    close(result = null) {
      if (closed) return;
      closed = true;
      const index = modalStack.indexOf(controller);
      if (index !== -1) modalStack.splice(index, 1);
      root.remove();
      if (onClose) onClose(result);
    }
  };

  if (closable) {
    root.addEventListener('mousedown', (event) => {
      if (event.target === root) controller.close(null);
    });
    const closeBtn = root.querySelector('[data-modal-close]');
    if (closeBtn) closeBtn.addEventListener('click', () => controller.close(null));
  }

  document.getElementById('modal-root').appendChild(root);
  modalStack.push(controller);
  if (onMount) onMount(controller);
  const autofocus = modalEl.querySelector('[autofocus], input:not([type="hidden"]), textarea');
  if (autofocus) setTimeout(() => autofocus.focus(), 30);
  return controller;
}

export function promptInput({
  title,
  subtitle = '',
  label = '',
  defaultValue = '',
  placeholder = '',
  submitLabel = '确定',
  cancelLabel = '取消',
  validate = null,
  wide = false
}) {
  return new Promise((resolve) => {
    let settled = false;
    const ctrl = openModal({
      title,
      subtitle,
      className: wide ? 'wide' : '',
      body: `
        <div class="form-field">
          ${label ? `<label for="prompt-input">${escapeHtml(label)}</label>` : ''}
          <input id="prompt-input" class="text-input" type="text" autofocus
            value="${escapeHtml(defaultValue)}" placeholder="${escapeHtml(placeholder)}" maxlength="80">
          <div class="field-error" id="prompt-error"></div>
        </div>`,
      footer: `
        <button class="btn btn-ghost" type="button" data-cancel>${escapeHtml(cancelLabel)}</button>
        <button class="btn btn-primary" type="button" data-submit>${escapeHtml(submitLabel)}</button>`,
      onMount(controller) {
        const input = controller.bodyEl.querySelector('#prompt-input');
        const errorEl = controller.bodyEl.querySelector('#prompt-error');
        const submit = () => {
          const value = input.value.trim();
          if (validate) {
            const error = validate(value);
            if (error) {
              errorEl.textContent = error;
              input.focus();
              return;
            }
          }
          settled = true;
          const result = value;
          controller.close(result);
        };
        controller.footEl.querySelector('[data-submit]').addEventListener('click', submit);
        controller.footEl.querySelector('[data-cancel]').addEventListener('click', () => controller.close(null));
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            submit();
          }
        });
        input.addEventListener('input', () => {
          errorEl.textContent = '';
        });
        setTimeout(() => {
          input.focus();
          input.select();
        }, 40);
      },
      onClose(result) {
        if (!settled) settled = true;
        resolve(result);
      }
    });
    void ctrl;
  });
}

export function showConfirm({
  title = '请确认',
  message = '',
  confirmLabel = '确定',
  cancelLabel = '取消',
  danger = false
}) {
  return new Promise((resolve) => {
    let settled = false;
    const ctrl = openModal({
      title,
      body: `<p class="confirm-message">${escapeHtml(message)}</p>`,
      footer: `
        <button class="btn btn-ghost" type="button" data-cancel>${escapeHtml(cancelLabel)}</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-confirm>${escapeHtml(confirmLabel)}</button>`,
      onMount(controller) {
        controller.footEl.querySelector('[data-confirm]').addEventListener('click', () => {
          settled = true;
          controller.close(true);
        });
        controller.footEl.querySelector('[data-cancel]').addEventListener('click', () => controller.close(false));
      },
      onClose(result) {
        if (!settled) settled = true;
        resolve(result === true);
      }
    });
    void ctrl;
  });
}

export async function showProjectsDialog(projects) {
  return new Promise((resolve) => {
    let settled = false;
    const list = Array.isArray(projects) ? projects : [];
    const rows = list.map((project) => `
      <button type="button" class="project-row" data-project-path="${escapeHtml(project.path || '')}">
        <span class="project-row-icon">${icon('file-code', 19)}</span>
        <span class="project-row-main">
          <strong>${escapeHtml(project.name || project.title || project.folderName || '未命名网页')}</strong>
          <small>${project.updatedAt ? formatDateTime(project.updatedAt) : '本地项目'} · ${escapeHtml(project.folderName || '')}</small>
        </span>
        <span class="project-row-arrow">${icon('chevron-right', 17)}</span>
      </button>`).join('');

    const ctrl = openModal({
      title: '我的项目',
      subtitle: '项目保存在应用工作区，可随时继续编辑；每次保存都会同时导出到“下载/WebCraft”。',
      className: 'projects-modal',
      body: `
        <div class="project-list">
          ${rows || '<div class="projects-empty"><strong>还没有项目</strong><span>点击下方“新建网页”或从文件夹导入一个已有网页项目。</span></div>'}
        </div>
        <div class="projects-import">
          <button class="btn" type="button" id="projects-import-folder">${icon('folder-open', 17)} 从文件夹导入项目</button>
          <p>从手机存储选择包含 <code>index.html</code> 的网页文件夹，连同 CSS、JS 和图片一起导入。</p>
        </div>`,
      onMount(controller) {
        controller.bodyEl.addEventListener('click', (event) => {
          const row = event.target.closest('[data-project-path]');
          if (row) {
            settled = true;
            controller.close({ type: 'open', path: row.dataset.projectPath });
            return;
          }
          if (event.target.closest('#projects-import-folder')) {
            settled = true;
            controller.close({ type: 'importFolder' });
          }
        });
      },
      onClose(result) {
        if (!settled) settled = true;
        resolve(result);
      }
    });
    void ctrl;
  });
}

export async function showTemplatesDialog(templates) {
  return new Promise((resolve) => {
    let settled = false;
    const cards = templates.map((tpl) => `
      <article class="template-card" data-template-id="${escapeHtml(tpl.id)}">
        <div class="template-thumb">
          ${tpl.thumbUrl ? `<img src="${escapeHtml(tpl.thumbUrl)}" alt="${escapeHtml(tpl.name)} 模板预览">` : ''}
        </div>
        <div class="template-info">
          <h3>${escapeHtml(tpl.name)}</h3>
          <p>${escapeHtml(tpl.description)}</p>
          <div class="template-tags">${(tpl.tags || []).map((tag) => `<span>${escapeHtml(tag)}</span>`).join('')}</div>
          <button class="btn btn-primary" type="button" data-use-template="${escapeHtml(tpl.id)}">使用此模板</button>
        </div>
      </article>`).join('');

    const ctrl = openModal({
      title: '套用模板',
      subtitle: '选择一个模板作为起点，之后可以随意修改文字、颜色与布局，并保存为独立的标准网页项目。',
      className: 'wide templates-modal',
      body: `<div class="template-grid">${cards}</div>`,
      onMount(controller) {
        controller.bodyEl.addEventListener('click', (event) => {
          const btn = event.target.closest('[data-use-template]');
          if (!btn) return;
          const tpl = templates.find((item) => item.id === btn.dataset.useTemplate);
          if (!tpl) return;
          settled = true;
          controller.close(tpl);
        });
      },
      onClose(result) {
        if (!settled) settled = true;
        resolve(result);
      }
    });
    void ctrl;
  });
}

function bgStyle(url) {
  if (!url) return '';
  // 这里的结果会放进 HTML 的 style="..." 属性；URL 用单引号包裹，避免双引号截断属性。
  const safe = String(url).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"');
  return `background-image:url('${safe}')`;
}

export async function showSettingsDialog({ settings, backgrounds: initialBackgrounds, initialTab = 'general' }) {
  let backgroundsData = initialBackgrounds;
  if (!backgroundsData) {
    try {
      backgroundsData = await api.backgrounds.list();
    } catch {
      backgroundsData = { presets: [], custom: [], current: null };
    }
  }

  return new Promise((resolve) => {
    let settled = false;
    const draft = {
      nickname: settings.nickname || '',
      defaultMode: settings.defaultMode || 'simple',
      background: { ...(settings.background || { preset: 'aurora', customFile: '', blur: 8 }) }
    };

    const ctrl = openModal({
      title: '设置',
      subtitle: '这些设置会保存在本机，并只对当前用户生效。',
      className: 'settings-modal',
      body: `
        <section class="settings-section">
          <h4 class="settings-section-title">个人资料</h4>
          <div class="form-grid-2">
            <div class="form-field" style="margin-bottom:0">
              <label for="settings-nickname">昵称</label>
              <input id="settings-nickname" class="text-input" type="text" maxlength="20" value="${escapeHtml(draft.nickname)}" placeholder="1-20 个字">
              <div class="field-error" id="settings-nickname-error"></div>
            </div>
            <div class="form-field" style="margin-bottom:0">
              <label for="settings-mode">默认编辑模式</label>
              <select id="settings-mode" class="select-input">
                <option value="simple">简约模式</option>
                <option value="developer">开发者模式</option>
              </select>
            </div>
          </div>
        </section>
        <section class="settings-section">
          <h4 class="settings-section-title">欢迎页背景</h4>
          <div class="settings-bg-preview" id="settings-bg-preview">
            <span>背景预览 · 模糊度 <b id="settings-preview-blur">${draft.background.blur}</b></span>
          </div>
          <div class="bg-grid" id="settings-bg-grid" style="margin-top:12px"></div>
          <div class="blur-row">
            <span style="font-size:12.5px;color:var(--muted)">模糊度</span>
            <input type="range" id="settings-blur" min="0" max="24" step="1" value="${draft.background.blur}">
            <span class="blur-value" id="settings-blur-value">${draft.background.blur}px</span>
          </div>
        </section>
        <section class="settings-section">
          <h4 class="settings-section-title">新手引导</h4>
          <div class="settings-inline-btn">
            <span>想再了解一遍核心功能？可以随时重新观看新手引导。</span>
            <button class="btn btn-sm" type="button" id="settings-replay-guide">重新观看</button>
          </div>
        </section>`,
      footer: `
        <button class="btn btn-ghost" type="button" data-cancel>取消</button>
        <button class="btn btn-primary" type="button" data-save>保存设置</button>`,
      onMount(controller) {
        const grid = controller.bodyEl.querySelector('#settings-bg-grid');
        const preview = controller.bodyEl.querySelector('#settings-bg-preview');
        const blurInput = controller.bodyEl.querySelector('#settings-blur');
        const blurValue = controller.bodyEl.querySelector('#settings-blur-value');
        const previewBlur = controller.bodyEl.querySelector('#settings-preview-blur');
        const nicknameInput = controller.bodyEl.querySelector('#settings-nickname');
        const nicknameError = controller.bodyEl.querySelector('#settings-nickname-error');
        const modeSelect = controller.bodyEl.querySelector('#settings-mode');
        modeSelect.value = draft.defaultMode;

        const findCurrentUrl = () => {
          if (draft.background.customFile) {
            const custom = backgroundsData.custom.find((item) => item.id === draft.background.customFile);
            if (custom) return custom.url;
          }
          if (draft.background.preset) {
            const preset = backgroundsData.presets.find((item) => item.id === draft.background.preset);
            if (preset) return preset.url;
          }
          return (backgroundsData.presets[0] || backgroundsData.custom[0] || {}).url || '';
        };

        const refreshPreview = () => {
          const url = findCurrentUrl();
          preview.style.backgroundImage = url ? `url("${url}")` : 'none';
          preview.style.setProperty('--preview-blur', `${draft.background.blur}px`);
          blurInput.value = draft.background.blur;
          blurValue.textContent = `${draft.background.blur}px`;
          previewBlur.textContent = draft.background.blur;
        };

        const refreshGrid = () => {
          const tiles = [];
          for (const item of backgroundsData.presets || []) {
            const active = !draft.background.customFile && draft.background.preset === item.id;
            tiles.push(`<button type="button" class="bg-tile ${active ? 'active' : ''}" data-bg-type="preset" data-bg-id="${escapeHtml(item.id)}" style="${bgStyle(item.url)}" title="${escapeHtml(item.name)}"><span>${escapeHtml(item.name)}</span></button>`);
          }
          for (const item of backgroundsData.custom || []) {
            const active = draft.background.customFile === item.id;
            tiles.push(`<button type="button" class="bg-tile ${active ? 'active' : ''}" data-bg-type="custom" data-bg-id="${escapeHtml(item.id)}" style="${bgStyle(item.url)}" title="${escapeHtml(item.name)}"><span>${escapeHtml(item.name)}</span></button>`);
          }
          tiles.push(`<button type="button" class="bg-tile bg-upload" id="settings-bg-upload" title="上传自定义背景图片"><span class="bg-upload-icon">${icon('plus', 20)}</span><span style="position:static;background:none;color:inherit">上传图片</span></button>`);
          grid.innerHTML = tiles.join('');
        };

        refreshGrid();
        refreshPreview();
        if (initialTab === 'background') {
          const section = controller.bodyEl.querySelectorAll('.settings-section')[1];
          if (section) {
            setTimeout(() => {
              controller.bodyEl.scrollTop = section.offsetTop - 8;
            }, 40);
          }
        }

        grid.addEventListener('click', async (event) => {
          const upload = event.target.closest('#settings-bg-upload');
          if (upload) {
            try {
              const result = await api.backgrounds.choose();
              if (!result) return;
              backgroundsData = result.backgrounds;
              draft.background.preset = '';
              draft.background.customFile = result.added.id;
              refreshGrid();
              refreshPreview();
              toast('已添加自定义背景图片，点击“保存设置”后生效', 'success');
            } catch (error) {
              toast(friendlyError(error), 'error');
            }
            return;
          }
          const tile = event.target.closest('.bg-tile');
          if (!tile || !tile.dataset.bgType) return;
          if (tile.dataset.bgType === 'preset') {
            draft.background.preset = tile.dataset.bgId;
            draft.background.customFile = '';
          } else {
            draft.background.customFile = tile.dataset.bgId;
            draft.background.preset = '';
          }
          refreshGrid();
          refreshPreview();
        });

        blurInput.addEventListener('input', () => {
          draft.background.blur = Number(blurInput.value);
          refreshPreview();
        });

        const replayBtn = controller.bodyEl.querySelector('#settings-replay-guide');
        replayBtn.addEventListener('click', () => {
          settled = true;
          controller.close({ action: 'replay-guide' });
        });

        const cancelBtn = controller.footEl.querySelector('[data-cancel]');
        const saveBtn = controller.footEl.querySelector('[data-save]');
        cancelBtn.addEventListener('click', () => controller.close(null));
        saveBtn.addEventListener('click', () => {
          const nickname = nicknameInput.value.trim();
          if (!nickname) {
            nicknameError.textContent = '昵称不能为空';
            nicknameInput.focus();
            return;
          }
          if (nickname.length > 20) {
            nicknameError.textContent = '昵称不能超过 20 个字';
            nicknameInput.focus();
            return;
          }
          settled = true;
          controller.close({
            action: 'save',
            patch: {
              nickname,
              defaultMode: modeSelect.value === 'developer' ? 'developer' : 'simple',
              background: { ...draft.background }
            }
          });
        });
        nicknameInput.addEventListener('input', () => {
          nicknameError.textContent = '';
        });
      },
      onClose(result) {
        if (!settled) settled = true;
        resolve(result);
      }
    });
    void ctrl;
  });
}

export function showPageSettingsDialog(page) {
  const fonts = [
    ["'Microsoft YaHei', 'PingFang SC', 'Segoe UI', system-ui, sans-serif", '系统默认（无衬线）'],
    ["'SimSun', 'Songti SC', Georgia, serif", '宋体 / 衬线'],
    ["'KaiTi', 'STKaiti', serif", '楷体'],
    ["'YouYuan', 'Microsoft YaHei', sans-serif", '圆体']
  ];
  const current = { ...page };
  const maxWidthNum = parseInt(String(current.maxWidth || '960').replace(/[^0-9]/g, ''), 10) || 960;
  const fontOptions = fonts.map(([value, label]) => `<option value="${escapeHtml(value)}" ${value === current.fontFamily ? 'selected' : ''}>${label}</option>`).join('');

  return new Promise((resolve) => {
    let settled = false;
    const ctrl = openModal({
      title: '页面设置',
      subtitle: '调整页面背景、字体与内容宽度。修改会立即反映在画布与生成的 styles.css 中。',
      body: `
        <div class="form-grid-2">
          <div class="form-field">
            <label for="page-bg">页面背景色</label>
            <div class="field-inline">
              <input type="color" id="page-bg" class="insp-color" value="${escapeHtml(current.background || '#ffffff')}">
              <input class="text-input" id="page-bg-text" value="${escapeHtml(current.background || '#ffffff')}" maxlength="40">
            </div>
          </div>
          <div class="form-field">
            <label for="page-color">默认文字颜色</label>
            <div class="field-inline">
              <input type="color" id="page-color" class="insp-color" value="${escapeHtml(current.color || '#1f2937')}">
              <input class="text-input" id="page-color-text" value="${escapeHtml(current.color || '#1f2937')}" maxlength="40">
            </div>
          </div>
          <div class="form-field">
            <label for="page-accent">主题强调色（按钮、链接）</label>
            <div class="field-inline">
              <input type="color" id="page-accent" class="insp-color" value="${escapeHtml(current.accent || '#c43e1c')}">
              <input class="text-input" id="page-accent-text" value="${escapeHtml(current.accent || '#c43e1c')}" maxlength="40">
            </div>
          </div>
          <div class="form-field">
            <label for="page-font">页面字体</label>
            <select id="page-font" class="select-input">${fontOptions}</select>
          </div>
          <div class="form-field">
            <label for="page-width">内容最大宽度（px）</label>
            <input id="page-width" class="text-input" type="number" min="480" max="1920" step="20" value="${maxWidthNum}">
            <div class="field-hint">常用值：760（文章）、960（常规）、1080～1200（落地页）</div>
          </div>
          <div class="form-field">
            <label for="page-padding">内容区内边距</label>
            <input id="page-padding" class="text-input" value="${escapeHtml(current.padding || '48px 32px')}" placeholder="例如：48px 32px" maxlength="40">
            <div class="field-hint">支持 CSS padding 写法，如 48px 32px 或 32px。</div>
          </div>
        </div>`,
      footer: `
        <button class="btn btn-ghost" type="button" data-cancel>取消</button>
        <button class="btn btn-primary" type="button" data-apply>应用设置</button>`,
      onMount(controller) {
        const pairs = [
          ['#page-bg', '#page-bg-text'],
          ['#page-color', '#page-color-text'],
          ['#page-accent', '#page-accent-text']
        ];
        for (const [colorSel, textSel] of pairs) {
          const colorEl = controller.bodyEl.querySelector(colorSel);
          const textEl = controller.bodyEl.querySelector(textSel);
          colorEl.addEventListener('input', () => {
            textEl.value = colorEl.value;
          });
          textEl.addEventListener('input', () => {
            if (/^#[0-9a-f]{6}$/i.test(textEl.value.trim())) colorEl.value = textEl.value.trim();
          });
        }
        controller.footEl.querySelector('[data-cancel]').addEventListener('click', () => controller.close(null));
        controller.footEl.querySelector('[data-apply]').addEventListener('click', () => {
          const width = Number(controller.bodyEl.querySelector('#page-width').value) || 960;
          const paddingRaw = controller.bodyEl.querySelector('#page-padding').value.trim() || '48px 32px';
          if (!/^[0-9a-z\s.%+-]+$/i.test(paddingRaw)) {
            toast('内边距格式不正确，请输入类似 48px 32px 的值', 'error');
            return;
          }
          settled = true;
          controller.close({
            background: controller.bodyEl.querySelector('#page-bg-text').value.trim() || '#ffffff',
            color: controller.bodyEl.querySelector('#page-color-text').value.trim() || '#1f2937',
            accent: controller.bodyEl.querySelector('#page-accent-text').value.trim() || '#c43e1c',
            fontFamily: controller.bodyEl.querySelector('#page-font').value,
            maxWidth: `${Math.max(320, Math.min(2400, Math.round(width)))}px`,
            padding: paddingRaw
          });
        });
      },
      onClose(result) {
        if (!settled) settled = true;
        resolve(result);
      }
    });
    void ctrl;
  });
}

export function showAboutDialog(info) {
  openModal({
    title: '关于网页工坊',
    body: `
      <div class="about-hero">
        <div class="about-logo"><img src="icon.png" alt=""></div>
        <h4>网页工坊 <span style="font-weight:500;color:var(--muted)">v${escapeHtml(info.version || '1.0.0')}</span></h4>
        <p>像写文档一样制作网页的 Android 可视化编辑器</p>
      </div>
      <div class="about-list">
        <div><span>核心能力</span><span>所见即所得 · 实时代码同步 · 标准网页导出</span></div>
        <div><span>导出文件</span><span>index.html / styles.css / script.js / assets/</span></div>
        <div><span>导出位置</span><span>下载/WebCraft/项目文件夹</span></div>
        <div><span>运行环境</span><span>Android 8.0 及以上 · 完全离线</span></div>
        <div><span>数据目录</span><span>${escapeHtml(info.dataDir || '')}</span></div>
      </div>
      <p class="insp-hint" style="margin-top:14px">你的设置、自定义背景与网页项目保存在应用工作区；网页文件会在每次保存时导出到“下载/WebCraft”，可直接用浏览器打开或部署到任意静态网站托管服务。</p>`,
    footer: `<button class="btn btn-primary" type="button" data-modal-ok>知道了</button>`,
    onMount(controller) {
      controller.footEl.querySelector('[data-modal-ok]').addEventListener('click', () => controller.close());
    }
  });
}
