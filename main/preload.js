const { contextBridge, ipcRenderer, webUtils } = require('electron');

const api = {
  app: {
    info: () => ipcRenderer.invoke('app:info')
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (patch) => ipcRenderer.invoke('settings:update', patch)
  },
  backgrounds: {
    list: () => ipcRenderer.invoke('backgrounds:list'),
    choose: () => ipcRenderer.invoke('backgrounds:choose')
  },
  dialogs: {
    pickFolder: (options) => ipcRenderer.invoke('dialog:pickFolder', options || {}),
    pickHtml: () => ipcRenderer.invoke('dialog:pickHtml'),
    pickImage: () => ipcRenderer.invoke('dialog:pickImage')
  },
  projects: {
    stat: (targetPath) => ipcRenderer.invoke('projects:stat', targetPath),
    create: (input) => ipcRenderer.invoke('projects:create', input),
    open: (folderPath) => ipcRenderer.invoke('projects:open', folderPath),
    save: (folderPath, payload) => ipcRenderer.invoke('projects:save', folderPath, payload),
    sync: (payload) => ipcRenderer.invoke('projects:sync', payload),
    addImage: (projectPath) => ipcRenderer.invoke('projects:addImage', projectPath),
    importHtml: (input) => ipcRenderer.invoke('projects:import', input),
    openExplorer: (folderPath) => ipcRenderer.invoke('projects:openExplorer', folderPath)
  },
  templates: {
    list: () => ipcRenderer.invoke('templates:list')
  },
  test: {
    pushDialog: (kind, value) => ipcRenderer.invoke('test:pushDialog', kind, value),
    clearDialogs: () => ipcRenderer.invoke('test:clearDialogs')
  },
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return (file && file.path) || '';
    }
  }
};

contextBridge.exposeInMainWorld('webcraft', api);
