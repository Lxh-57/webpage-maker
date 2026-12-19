import { icon, iconify } from './icons.js';
import { escapeHtml } from './api.js';
import { openModal } from './modals.js';

function illustration(kind) {
  if (kind === 'sync') {
    return `
      <div class="guide-illustration">
        <div class="guide-mock">
          <div class="guide-mock-page">
            <div class="guide-mock-h"></div>
            <div class="guide-mock-p"></div>
            <div class="guide-mock-p" style="width:82%"></div>
            <div class="guide-mock-btn"></div>
          </div>
          <div class="guide-mock-code"><i></i><i></i><i></i><i></i></div>
        </div>
      </div>`;
  }
  if (kind === 'export') {
    return `
      <div class="guide-illustration">
        <div class="guide-files">
          <div class="guide-file"><span class="guide-file-ic html">&lt;/&gt;</span><div><b>index.html</b><small>标准 HTML5 页面结构</small></div></div>
          <div class="guide-file"><span class="guide-file-ic css">#</span><div><b>styles.css</b><small>页面与元素样式</small></div></div>
          <div class="guide-file"><span class="guide-file-ic js">JS</span><div><b>script.js</b><small>交互脚本</small></div></div>
          <div class="guide-file"><span class="guide-file-ic assets">▣</span><div><b>assets/</b><small>图片等静态资源</small></div></div>
        </div>
      </div>`;
  }
  return `
    <div class="guide-illustration">
      <div class="guide-mock">
        <div class="guide-mock-side">
          <div class="guide-mock-bar accent"></div>
          <div class="guide-mock-bar"></div>
          <div class="guide-mock-bar short"></div>
          <div class="guide-mock-bar"></div>
          <div class="guide-mock-bar short"></div>
        </div>
        <div class="guide-mock-page">
          <div class="guide-mock-h"></div>
          <div class="guide-mock-p"></div>
          <div class="guide-mock-p" style="width:88%"></div>
          <div class="guide-mock-p" style="width:68%"></div>
          <div class="guide-mock-btn"></div>
        </div>
      </div>
    </div>`;
}

const TOURS = {
  simple: [
    {
      title: '像写文档一样编辑网页',
      text: '点按选中画布中的元素，再次点按文字即可直接输入修改；选中元素后可以从顶部工具栏调整颜色、字号、对齐方式等样式。',
      illustration: 'wysiwyg',
      bullets: [
        '点按两次文字直接编辑，所见即所得',
        '选中元素后拖动左上角手柄，或用按钮调整顺序',
        '顶部工具栏按「文件 / 插入 / 样式 / 元素 / 页面」分类排列'
      ]
    },
    {
      title: '每次修改都会实时生成代码',
      text: '你不需要手写代码。增删元素、修改文字或样式时，后端会实时整理并同步生成标准的 HTML、CSS 与 JavaScript。',
      illustration: 'sync',
      bullets: [
        '画布每增删一个对象，代码块同步更新',
        '随时可以切换到开发者模式查看完整源码',
        '保存时自动整理缩进与格式'
      ]
    },
    {
      title: '一键保存，导出标准网页',
      text: '点击「保存导出」后，应用会同时保存项目，并把完整的标准网页导出到“下载/WebCraft”，直接用浏览器打开 index.html 即可。',
      illustration: 'export',
      bullets: [
        '自动输出 index.html、styles.css、script.js 与 assets/',
        '图片等资源自动整理进 assets 文件夹并使用相对路径',
        '所有文件保存在本机，完全离线可用'
      ]
    }
  ],
  developer: [
    {
      title: '源码面板，实时同步',
      text: '开发者模式会在属性与源码面板中提供 HTML / CSS / JS 标签页。画布上的每一次增删改，都会实时反映到源码中。',
      illustration: 'sync',
      bullets: [
        'HTML / CSS / JS / 属性 四个标签页自由切换',
        '画布修改即时更新源码，无需手动刷新',
        '点击编辑页顶部的面板按钮打开或收起面板'
      ]
    },
    {
      title: '直接编辑源码并回写画布',
      text: '在源码面板直接修改 HTML 或 CSS，停顿片刻或点击「立即应用」即可同步回画布；在属性面板中还能编辑元素的 id、class 与自定义属性。',
      illustration: 'wysiwyg',
      bullets: [
        '修改 HTML 自动解析并应用到画布预览',
        'CSS 中保留 wf 标记可继续跟随页面设置更新基座样式',
        '插入菜单提供原始 HTML 片段等高级功能'
      ]
    },
    {
      title: '专业导出，标准结构',
      text: '保存后生成规范、可读的标准网页文件夹，既可以直接部署，也可以继续用其他编辑器进行二次开发。',
      illustration: 'export',
      bullets: [
        'index.html 保持清晰的语义化缩进结构',
        'styles.css 包含基座样式与你的自定义样式',
        'script.js 可直接替换为任意自定义交互逻辑'
      ]
    }
  ]
};

export function runOnboarding({ settings, mode = 'first' }) {
  const phases = mode === 'guide'
    ? ['mode', 'tour']
    : ['nickname', 'intro', 'mode', 'tour'];

  const state = {
    phaseIndex: mode === 'guide' ? 0 : 0,
    nickname: settings.nickname || '',
    editorMode: settings.defaultMode === 'developer' ? 'developer' : 'simple',
    tourIndex: 0
  };

  return new Promise((resolve) => {
    let settled = false;
    let ctrl = null;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      ctrl.close(result);
    };

    const currentPhase = () => phases[state.phaseIndex];

    const dotsHtml = () => {
      const count = phases.length;
      return `<div class="onboard-dots">${phases.map((_, i) => `<span class="onboard-dot ${i === state.phaseIndex ? 'active' : ''}"></span>`).join('')}</div>`;
    };

    const foot = (buttonsHtml) => `
      ${dotsHtml()}
      <div class="onboard-actions">${buttonsHtml}</div>`;

    const render = () => {
      const phase = currentPhase();
      let topHtml = '';
      let bodyHtml = '';
      let footHtml = '';

      if (phase === 'nickname') {
        topHtml = `
          <div class="onboard-top">
            <div class="onboard-mark logo-mark"><img src="icon.png" alt=""></div>
            <h2 class="onboard-title">欢迎来到网页工坊</h2>
            <p class="onboard-desc">先告诉我们怎么称呼你。昵称用于欢迎页问候，之后可以随时在设置中修改。</p>
          </div>`;
        bodyHtml = `
          <div class="form-field" style="margin-bottom:4px">
            <input id="onboard-nickname" class="nickname-input" type="text" maxlength="20"
              value="${escapeHtml(state.nickname)}" placeholder="输入你的昵称（1-20 个字）" autocomplete="off">
            <div class="field-error" id="onboard-error" style="text-align:center"></div>
          </div>`;
        footHtml = foot(`<button class="btn btn-primary" type="button" id="onboard-next" ${state.nickname.trim() ? '' : 'disabled'}>继续</button>`);
      } else if (phase === 'intro') {
        topHtml = `
          <div class="onboard-top">
            <div class="onboard-mark logo-mark"><img src="icon.png" alt=""></div>
            <h2 class="onboard-title">Hi，${escapeHtml(state.nickname)}！</h2>
            <p class="onboard-desc">接下来用几步了解网页工坊的核心功能。你也可以跳过引导，随时在欢迎页重新打开它。</p>
          </div>`;
        bodyHtml = `
          <div class="onboard-highlights">
            <div class="onboard-highlight"><span class="hl-icon">${icon('monitor', 20)}</span><div><b>所见即所得</b><small>点击文字直接编辑，拖拽调整布局</small></div></div>
            <div class="onboard-highlight"><span class="hl-icon">${icon('file-code', 20)}</span><div><b>实时代码同步</b><small>每次修改自动生成 HTML / CSS / JS</small></div></div>
            <div class="onboard-highlight"><span class="hl-icon">${icon('save', 20)}</span><div><b>标准网页导出</b><small>保存即得到可独立打开的网页文件夹</small></div></div>
          </div>`;
        footHtml = foot(`
          <button class="btn btn-ghost" type="button" id="onboard-skip">跳过引导</button>
          <button class="btn btn-primary" type="button" id="onboard-next">开始引导</button>`);
      } else if (phase === 'mode') {
        const simpleActive = state.editorMode === 'simple';
        topHtml = `
          <div class="onboard-top">
            <div class="onboard-mark logo-mark"><img src="icon.png" alt=""></div>
            <h2 class="onboard-title">选择你的编辑模式</h2>
            <p class="onboard-desc">两种模式可以随时在编辑页顶部切换，之后也能在设置中更改默认模式。</p>
          </div>`;
        bodyHtml = `
          <div class="mode-cards">
            <button class="mode-card ${simpleActive ? 'active' : ''}" type="button" data-onboard-mode="simple">
              <span class="mode-check">${icon('check', 13)}</span>
              <span class="mode-card-icon">${icon('monitor', 22)}</span>
              <h4>简约模式</h4>
              <p>专注内容排版，界面简洁清爽。适合日常制作个人主页、文章、邀请函等，无需接触代码。</p>
            </button>
            <button class="mode-card ${!simpleActive ? 'active' : ''}" type="button" data-onboard-mode="developer">
              <span class="mode-check">${icon('check', 13)}</span>
              <span class="mode-card-icon">${icon('code', 22)}</span>
              <h4>开发者模式</h4>
              <p>在预览区右侧实时显示 HTML / CSS / JS 源码，支持直接编辑源码与元素高级属性，适合专业用户。</p>
            </button>
          </div>`;
        footHtml = foot(`
          ${state.phaseIndex > 0 ? '<button class="btn btn-ghost" type="button" id="onboard-back">上一步</button>' : ''}
          <button class="btn btn-primary" type="button" id="onboard-next">下一步</button>`);
      } else if (phase === 'tour') {
        const tour = TOURS[state.editorMode];
        const step = tour[state.tourIndex];
        const isLast = state.tourIndex === tour.length - 1;
        topHtml = `
          <div class="onboard-top">
            <div class="onboard-mark">${icon(step.illustration === 'sync' ? 'file-code' : step.illustration === 'export' ? 'save' : 'monitor', 24)}</div>
            <h2 class="onboard-title">${escapeHtml(step.title)}</h2>
            <p class="onboard-desc">${escapeHtml(step.text)}</p>
          </div>`;
        bodyHtml = `
          ${illustration(step.illustration)}
          <ul class="guide-check-list">
            ${step.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
          </ul>`;
        footHtml = `
          <div class="onboard-dots" title="引导步骤 ${state.tourIndex + 1} / ${tour.length}">
            ${tour.map((_, i) => `<span class="onboard-dot ${i === state.tourIndex ? 'active' : ''}"></span>`).join('')}
          </div>
          <div class="onboard-actions">
            <button class="btn btn-ghost" type="button" id="onboard-back">上一步</button>
            <button class="btn btn-primary" type="button" id="onboard-next">${isLast ? '完成并进入' : '下一步'}</button>
          </div>`;
      }

      ctrl.setBody(`<div class="onboard-wrap">${topHtml}<div class="onboard-body">${bodyHtml}</div></div>`);
      ctrl.setFooter(footHtml);
      iconify(ctrl.modalEl);

      const root = ctrl.modalEl;
      const nextBtn = root.querySelector('#onboard-next');
      const backBtn = root.querySelector('#onboard-back');
      const skipBtn = root.querySelector('#onboard-skip');

      if (phase === 'nickname') {
        const input = root.querySelector('#onboard-nickname');
        const errorEl = root.querySelector('#onboard-error');
        const updateDisabled = () => {
          if (nextBtn) nextBtn.disabled = !input.value.trim();
        };
        input.addEventListener('input', () => {
          state.nickname = input.value;
          errorEl.textContent = '';
          updateDisabled();
        });
        const goNext = () => {
          const value = input.value.trim();
          if (!value) {
            errorEl.textContent = '请先填写昵称';
            input.focus();
            return;
          }
          if (value.length > 20) {
            errorEl.textContent = '昵称不能超过 20 个字';
            input.focus();
            return;
          }
          state.nickname = value;
          state.phaseIndex += 1;
          render();
        };
        if (nextBtn) nextBtn.addEventListener('click', goNext);
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            goNext();
          }
        });
        setTimeout(() => input.focus(), 40);
      } else if (phase === 'intro') {
        if (nextBtn) {
          nextBtn.addEventListener('click', () => {
            state.phaseIndex += 1;
            render();
          });
        }
        if (skipBtn) {
          skipBtn.addEventListener('click', () => {
            finish({ nickname: state.nickname, editorMode: state.editorMode, skipped: true });
          });
        }
      } else if (phase === 'mode') {
        for (const card of root.querySelectorAll('[data-onboard-mode]')) {
          card.addEventListener('click', () => {
            state.editorMode = card.dataset.onboardMode === 'developer' ? 'developer' : 'simple';
            state.tourIndex = 0;
            render();
          });
        }
        if (backBtn) {
          backBtn.addEventListener('click', () => {
            state.phaseIndex -= 1;
            render();
          });
        }
        if (nextBtn) {
          nextBtn.addEventListener('click', () => {
            state.phaseIndex += 1;
            state.tourIndex = 0;
            render();
          });
        }
      } else if (phase === 'tour') {
        const tour = TOURS[state.editorMode];
        if (backBtn) {
          backBtn.addEventListener('click', () => {
            if (state.tourIndex > 0) state.tourIndex -= 1;
            else state.phaseIndex -= 1;
            render();
          });
        }
        if (nextBtn) {
          nextBtn.addEventListener('click', () => {
            if (state.tourIndex < tour.length - 1) {
              state.tourIndex += 1;
              render();
            } else {
              finish({ nickname: state.nickname, editorMode: state.editorMode, skipped: false });
            }
          });
        }
      }
    };

    ctrl = openModal({
      title: '新手引导',
      className: 'onboarding',
      closable: false,
      body: '',
      footer: '',
      onClose(result) {
        if (!settled) settled = true;
        resolve(result);
      }
    });
    render();
  });
}
