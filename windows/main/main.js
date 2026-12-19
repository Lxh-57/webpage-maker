const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { SettingsService } = require('./services/settings');
const { ProjectService } = require('./services/project');
const { TemplatesService } = require('./services/templates');
const { BackgroundsService } = require('./services/backgrounds');

const APP_NAME = '网页工坊';
const IS_TEST = process.env.WEBCRAFT_TEST_MODE === '1';

app.setName(APP_NAME);

const testUserData = process.env.WEBCRAFT_USER_DATA;
if (testUserData) {
  app.setPath('userData', path.resolve(testUserData));
} else {
  app.setPath('userData', path.join(app.getPath('appData'), APP_NAME));
}

let mainWindow = null;
let services = null;

const testDialogQueues = { folder: [], html: [], image: [], background: [] };

function nextTestDialog(kind) {
  const queue = testDialogQueues[kind];
  if (!queue || !queue.length) return null;
  const value = queue.shift();
  return value || null;
}

function cancelledDialog() {
  return { canceled: true, filePaths: [] };
}

function createServices() {
  const userDataDir = app.getPath('userData');
  fs.mkdirSync(userDataDir, { recursive: true });
  const resourcesRoot = path.join(app.getAppPath(), 'assets');
  const settings = new SettingsService(userDataDir);
  const templates = new TemplatesService(path.join(resourcesRoot, 'templates'));
  const backgrounds = new BackgroundsService({
    presetsRoot: path.join(resourcesRoot, 'backgrounds'),
    userDataDir
  });
  const projects = new ProjectService({
    settings,
    templatesRoot: path.join(resourcesRoot, 'templates')
  });
  return { userDataDir, resourcesRoot, settings, templates, backgrounds, projects };
}

function registerIpc() {
  const { settings, templates, backgrounds, projects } = services;

  ipcMain.handle('app:info', () => ({
    name: APP_NAME,
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    dataDir: app.getPath('userData')
  }));

  if (IS_TEST) {
    ipcMain.handle('test:pushDialog', (_event, kind, value) => {
      if (!testDialogQueues[kind]) return false;
      testDialogQueues[kind].push(value);
      return true;
    });
    ipcMain.handle('test:clearDialogs', () => {
      for (const key of Object.keys(testDialogQueues)) testDialogQueues[key] = [];
      return true;
    });
  }

  ipcMain.handle('settings:get', () => ({
    settings: settings.get(),
    recent: settings.getRecentWithStatus(),
    lastSaved: settings.getLastSaved()
  }));

  ipcMain.handle('settings:update', (_event, patch) => {
    const updated = settings.update(patch || {});
    return {
      settings: updated,
      recent: settings.getRecentWithStatus(),
      lastSaved: settings.getLastSaved()
    };
  });

  ipcMain.handle('backgrounds:list', () => {
    const list = backgrounds.list();
    return {
      ...list,
      current: backgrounds.resolveCurrent(settings.get().background)
    };
  });

  ipcMain.handle('backgrounds:choose', async () => {
    let result;
    if (IS_TEST) {
      const chosen = nextTestDialog('background');
      result = chosen ? { canceled: false, filePaths: [chosen] } : cancelledDialog();
    } else {
      result = await dialog.showOpenDialog(mainWindow, {
        title: '选择自定义背景图片',
        properties: ['openFile'],
        filters: [{ name: '图片文件', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'avif'] }]
      });
    }
    if (result.canceled || !result.filePaths || !result.filePaths[0]) return null;
    const added = backgrounds.addCustom(result.filePaths[0]);
    const list = backgrounds.list();
    return {
      added,
      backgrounds: { ...list, current: added }
    };
  });

  ipcMain.handle('dialog:pickFolder', async (_event, options = {}) => {
    if (IS_TEST) return nextTestDialog('folder');
    const result = await dialog.showOpenDialog(mainWindow, {
      title: options.title || '选择项目文件夹',
      buttonLabel: options.buttonLabel || '选择文件夹',
      properties: ['openDirectory', 'createDirectory']
    });
    if (result.canceled || !result.filePaths || !result.filePaths[0]) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('dialog:pickHtml', async () => {
    if (IS_TEST) return nextTestDialog('html');
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择要导入的网页文件',
      buttonLabel: '导入此网页',
      properties: ['openFile'],
      filters: [{ name: '网页文件', extensions: ['html', 'htm'] }]
    });
    if (result.canceled || !result.filePaths || !result.filePaths[0]) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('dialog:pickImage', async () => {
    if (IS_TEST) return nextTestDialog('image');
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择图片',
      buttonLabel: '插入图片',
      properties: ['openFile'],
      filters: [{ name: '图片文件', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'] }]
    });
    if (result.canceled || !result.filePaths || !result.filePaths[0]) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('projects:stat', (_event, targetPath) => {
    try {
      const resolved = path.resolve(String(targetPath || ''));
      if (!fs.existsSync(resolved)) return { exists: false, isDirectory: false, isFile: false, path: resolved };
      const stat = fs.statSync(resolved);
      return { exists: true, isDirectory: stat.isDirectory(), isFile: stat.isFile(), path: resolved };
    } catch {
      return { exists: false, isDirectory: false, isFile: false, path: '' };
    }
  });

  ipcMain.handle('projects:create', (_event, input = {}) => {
    const { parentDir, name, templateId } = input;
    if (templateId && templateId !== 'blank' && !templates.exists(templateId)) {
      throw new Error('所选模板不存在');
    }
    return projects.createProject({ parentDir, name, templateId: templateId || 'blank' });
  });

  ipcMain.handle('projects:open', (_event, folderPath) => projects.openProject(folderPath));

  ipcMain.handle('projects:save', (_event, folderPath, payload) => projects.saveProject(folderPath, payload || {}));

  ipcMain.handle('projects:sync', (_event, payload) => projects.syncCode(payload || {}));

  ipcMain.handle('projects:addImage', async (_event, projectPath) => {
    let result;
    if (IS_TEST) {
      const chosen = nextTestDialog('image');
      result = chosen ? { canceled: false, filePaths: [chosen] } : cancelledDialog();
    } else {
      result = await dialog.showOpenDialog(mainWindow, {
        title: '选择要插入的图片',
        buttonLabel: '插入图片',
        properties: ['openFile'],
        filters: [{ name: '图片文件', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'] }]
      });
    }
    if (result.canceled || !result.filePaths || !result.filePaths[0]) return null;
    return projects.addImageAsset(projectPath, result.filePaths[0]);
  });

  ipcMain.handle('projects:import', (_event, input = {}) => {
    return projects.importHtmlFile(input.sourceFile, input.destParent);
  });

  ipcMain.handle('projects:openExplorer', async (_event, folderPath) => {
    if (!folderPath || !fs.existsSync(folderPath)) return false;
    const error = await shell.openPath(path.resolve(folderPath));
    return !error;
  });

  ipcMain.handle('templates:list', () => templates.list());
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1080,
    minHeight: 700,
    title: APP_NAME,
    backgroundColor: '#eef1f8',
    icon: path.join(__dirname, '..', 'assets', 'icon.ico'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
      spellcheck: false
    }
  });

  mainWindow.once('ready-to-show', () => {
    if (!IS_TEST) mainWindow.show();
    else mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file:')) event.preventDefault();
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

const gotLock = IS_TEST ? true : app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    services = createServices();
    registerIpc();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
