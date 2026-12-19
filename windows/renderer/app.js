import { api, $, toast, friendlyError } from './api.js';
import { iconify } from './icons.js';
import { WelcomeView } from './welcome.js';
import { Editor } from './editor.js';
import { runOnboarding } from './onboarding.js';
import { showAboutDialog, showSettingsDialog, showTemplatesDialog, promptInput } from './modals.js';

const state = {
  info: null,
  settings: null,
  recent: [],
  lastSaved: null,
  backgrounds: null,
  templates: null
};

let welcome = null;
let editor = null;

async function refreshSettings() {
  const data = await api.settings.get();
  state.settings = data.settings;
  state.recent = data.recent;
  state.lastSaved = data.lastSaved;
}

async function refreshBackgrounds() {
  state.backgrounds = await api.backgrounds.list();
}

async function refreshTemplates() {
  state.templates = await api.templates.list();
}

function showWelcome() {
  $('#editor-screen').classList.add('hidden');
  $('#welcome-screen').classList.remove('hidden');
  return refreshAll().then(() => {
    welcome.update({
      settings: state.settings,
      backgrounds: state.backgrounds,
      lastSaved: state.lastSaved,
      info: state.info
    });
  });
}

async function refreshAll() {
  await refreshSettings();
  await refreshBackgrounds();
}

async function openEditor(project) {
  const screen = $('#editor-screen');
  $('#welcome-screen').classList.add('hidden');
  screen.classList.remove('hidden');
  screen.dataset.loading = '1';
  screen.dataset.projectPath = project.path || '';
  try {
    await editor.loadProject(project, { mode: state.settings.defaultMode });
  } catch (error) {
    toast(`打开编辑器失败：${friendlyError(error)}`, 'error', 3800);
    showWelcome();
  } finally {
    screen.dataset.loading = '0';
  }
}

async function openFolder(folderPath) {
  try {
    const project = await api.projects.open(folderPath);
    await openEditor(project);
  } catch (error) {
    toast(friendlyError(error), 'error', 3600);
    await refreshAll();
  }
}

async function createWith(factory) {
  try {
    const project = await factory();
    if (!project) return;
    await openEditor(project);
  } catch (error) {
    toast(friendlyError(error), 'error', 3600);
  }
}

function initWelcomeCallbacks() {
  return {
    onNew: async () => {
      const parentDir = await api.dialogs.pickFolder({
        title: '选择新网页的保存位置（将在其中创建项目文件夹）',
        buttonLabel: '保存到此处'
      });
      if (!parentDir) return;
      const name = await promptInput({
        title: '新建网页',
        subtitle: '名称将用作项目文件夹名与网页标题，之后可以随时修改。',
        label: '网页名称',
        defaultValue: '我的网页',
        placeholder: '例如：个人主页',
        submitLabel: '创建并开始编辑',
        validate: (value) => {
          if (!value) return '请输入网页名称';
          if (value.length > 40) return '名称不能超过 40 个字';
          return null;
        }
      });
      if (!name) return;
      await createWith(() => api.projects.create({ parentDir, name, templateId: 'blank' }));
    },

    onImport: async () => {
      const sourceFile = await api.dialogs.pickHtml();
      if (!sourceFile) return;
      const destParent = await api.dialogs.pickFolder({
        title: '选择导入后网页的保存位置',
        buttonLabel: '导入到此处'
      });
      if (!destParent) return;
      await createWith(() => api.projects.importHtml({ sourceFile, destParent }));
    },

    onLastSaved: async (entry) => {
      if (!entry) return;
      await openFolder(entry.path);
    },

    onTemplates: async () => {
      if (!state.templates) await refreshTemplates();
      const tpl = await showTemplatesDialog(state.templates || []);
      if (!tpl) return;
      const parentDir = await api.dialogs.pickFolder({
        title: `「${tpl.name}」模板保存位置（将在其中创建项目文件夹）`,
        buttonLabel: '保存到此处'
      });
      if (!parentDir) return;
      await createWith(() => api.projects.create({ parentDir, name: tpl.name, templateId: tpl.id }));
    },

    onOpenFolderDialog: async () => {
      const folder = await api.dialogs.pickFolder({
        title: '选择项目文件夹（已有网页将被打开，空文件夹将初始化为新项目）',
        buttonLabel: '打开项目'
      });
      if (!folder) return;
      await openFolder(folder);
    },

    onDropFile: async (filePath) => {
      if (!filePath) {
        toast('无法读取拖入项目的路径，请点击虚线框选择文件夹', 'error', 3400);
        return;
      }
      const stat = await api.projects.stat(filePath);
      if (!stat.exists) {
        toast('拖入的路径不存在', 'error');
        return;
      }
      if (stat.isDirectory) {
        await openFolder(stat.path);
        return;
      }
      if (stat.isFile) {
        const lower = stat.path.toLowerCase();
        if (lower.endsWith('.html') || lower.endsWith('.htm')) {
          if (/[\\/]index\.html?$/i.test(stat.path)) {
            const parent = stat.path.replace(/[\\/][^\\/]+$/, '');
            await openFolder(parent);
            return;
          }
          const parent = stat.path.replace(/[\\/][^\\/]+$/, '');
          await createWith(() => api.projects.importHtml({ sourceFile: stat.path, destParent: parent }));
          return;
        }
        toast('仅支持拖入项目文件夹或 .html 网页文件', 'error', 3000);
      }
    },

    onSettings: async (tab) => {
      const result = await showSettingsDialog({ settings: state.settings, backgrounds: state.backgrounds, initialTab: tab || 'general' });
      if (!result) return;
      if (result.action === 'replay-guide') {
        const res = await runOnboarding({ settings: state.settings, mode: 'guide' });
        try {
          await api.settings.update({
            nickname: state.settings.nickname,
            onboardingComplete: true,
            defaultMode: res.editorMode
          });
        } catch (error) {
          toast(friendlyError(error), 'error');
        }
        await refreshAll();
        welcome.update({
          settings: state.settings,
          backgrounds: state.backgrounds,
          lastSaved: state.lastSaved,
          info: state.info
        });
        toast('新手引导已完成', 'success');
        return;
      }
      if (result.action === 'save') {
        try {
          const data = await api.settings.update(result.patch);
          state.settings = data.settings;
          state.recent = data.recent;
          state.lastSaved = data.lastSaved;
          await refreshBackgrounds();
          welcome.update({
            settings: state.settings,
            backgrounds: state.backgrounds,
            lastSaved: state.lastSaved,
            info: state.info
          });
          toast('设置已保存', 'success');
        } catch (error) {
          toast(friendlyError(error), 'error', 3400);
        }
      }
    },

    onGuide: async () => {
      const res = await runOnboarding({ settings: state.settings, mode: 'guide' });
      try {
        await api.settings.update({ defaultMode: res.editorMode, onboardingComplete: true });
      } catch (error) {
        toast(friendlyError(error), 'error');
      }
      await refreshAll();
      welcome.update({
        settings: state.settings,
        backgrounds: state.backgrounds,
        lastSaved: state.lastSaved,
        info: state.info
      });
      toast('新手引导已完成', 'success');
    },

    onAbout: () => {
      showAboutDialog(state.info || {});
    }
  };
}

async function boot() {
  iconify(document);
  try {
    state.info = await api.app.info();
    await refreshAll();
    await refreshTemplates();
  } catch (error) {
    toast(`初始化失败：${friendlyError(error)}`, 'error', 4200);
  }

  editor = new Editor({
    onBack: () => {
      showWelcome();
    },
    onModeChanged: (mode) => {
      if (state.settings) state.settings.defaultMode = mode;
    },
    onSaved: () => {
      refreshSettings().catch(() => {});
    }
  });

  welcome = new WelcomeView(initWelcomeCallbacks());

  const needsOnboarding = !state.settings.nickname || !state.settings.onboardingComplete;
  if (needsOnboarding) {
    const result = await runOnboarding({ settings: state.settings, mode: 'first' });
    const patch = {
      nickname: result.nickname,
      onboardingComplete: true,
      defaultMode: result.editorMode === 'developer' ? 'developer' : 'simple'
    };
    try {
      await api.settings.update(patch);
    } catch (error) {
      toast(friendlyError(error), 'error', 3600);
    }
    await refreshAll();
  }

  await showWelcome();
}

window.addEventListener('DOMContentLoaded', () => {
  boot();
});
