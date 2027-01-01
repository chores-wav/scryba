const { contextBridge, ipcRenderer, webUtils } = require('electron');
const { pathToFileURL } = require('url');

// Ponte de segurança entre o NodeJS e a interface de usuário
contextBridge.exposeInMainWorld('nativeAPI', {
  getAppVersion: () => ipcRenderer.invoke('app:get-version'),
  listGmTransmissionDisplays: () => ipcRenderer.invoke('gm-transmission:list-displays'),
  startGmTransmission: (data) => ipcRenderer.invoke('gm-transmission:start', data),
  updateGmTransmission: (data) => ipcRenderer.send('gm-transmission:update', data),
  stopGmTransmission: () => ipcRenderer.invoke('gm-transmission:stop'),
  onGmTransmissionClosed: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('gm-transmission:closed', listener);
    return () => ipcRenderer.removeListener('gm-transmission:closed', listener);
  },
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),
  selectDirectory: () => ipcRenderer.invoke('dialog:select-directory'),
  selectImage: () => ipcRenderer.invoke('dialog:select-image'),
  importProjectAudio: (data) => ipcRenderer.invoke('project:import-audio', data),
  importDroppedProjectAudio: (data) => ipcRenderer.invoke('project:import-dropped-audio', data),
  resolveProjectAudio: (data) => ipcRenderer.invoke('project:resolve-audio', data),
  removeProjectAudio: (data) => ipcRenderer.invoke('project:remove-audio', data),
  getDroppedFileUrl: (file) => pathToFileURL(webUtils.getPathForFile(file)).href,
  getDroppedFilePath: (file) => webUtils.getPathForFile(file),
  saveProject: (data) => ipcRenderer.invoke('project:save', data),
  loadProject: (folderPath) => ipcRenderer.invoke('project:load', folderPath),
  listProjectVersions: (folderPath) => ipcRenderer.invoke('project:list-versions', folderPath),
  restoreProjectVersion: (data) => ipcRenderer.invoke('project:restore-version', data),
  renameProjectFolder: (data) => ipcRenderer.invoke('project:rename-folder', data),
  deleteProjectFolder: (data) => ipcRenderer.invoke('project:delete-folder', data),
  getStorageLocation: () => ipcRenderer.invoke('storage:get-location'),
  selectStorageLocation: () => ipcRenderer.invoke('storage:select-location'),
  setStorageLocation: (folderPath) => ipcRenderer.invoke('storage:set-location', folderPath),
  loadStorageIndex: (folderPath) => ipcRenderer.invoke('storage:load-index', folderPath),
  saveStorageIndex: (folderPath, projects) => ipcRenderer.invoke('storage:save-index', { folderPath, projects }),
  exportPdf: (data) => ipcRenderer.invoke('document:export-pdf', data),
  exportWord: (data) => ipcRenderer.invoke('document:export-word', data),
  prepareProjectExport: (data) => ipcRenderer.invoke('project:prepare-scryba-export', data),
  savePreparedProjectExport: (token) => ipcRenderer.invoke('project:save-scryba-export', token),
  cancelPreparedProjectExport: (token) => ipcRenderer.invoke('project:cancel-scryba-export', token),
  validateScrybaPackage: () => ipcRenderer.invoke('project:validate-scryba'),
  prepareScrybaImport: () => ipcRenderer.invoke('project:prepare-scryba-import'),
  commitScrybaImport: (data) => ipcRenderer.invoke('project:commit-scryba-import', data),
  cancelScrybaImport: (token) => ipcRenderer.invoke('project:cancel-scryba-import', token),
  startLocalSyncSession: (projects) => ipcRenderer.invoke('sync:start-local-session', projects),
  stopLocalSyncSession: () => ipcRenderer.invoke('sync:stop-local-session'),
  startCharacterShareSession: () => ipcRenderer.invoke('character-share:start'),
  resolveCharacterShare: (transferId) => ipcRenderer.invoke('character-share:resolve', transferId),
  stopCharacterShareSession: () => ipcRenderer.invoke('character-share:stop'),
  startCharacterEvolutionShareSession: (evolution) => ipcRenderer.invoke('character-evolution:start', evolution),
  stopCharacterEvolutionShareSession: () => ipcRenderer.invoke('character-evolution:stop'),
  onIncomingCharacterShare: (callback) => {
    const listener = (_event, transfer) => callback(transfer);
    ipcRenderer.on('character-share:incoming', listener);
    return () => ipcRenderer.removeListener('character-share:incoming', listener);
  },
  onSyncedProjectImported: (callback) => {
    const listener = (_event, project) => callback(project);
    ipcRenderer.on('sync:project-imported', listener);
    return () => ipcRenderer.removeListener('sync:project-imported', listener);
  },
  onProjectExportProgress: (callback) => {
    const listener = (_event, progress) => callback(progress);
    ipcRenderer.on('project:export-progress', listener);
    return () => ipcRenderer.removeListener('project:export-progress', listener);
  },
  onProjectValidationProgress: (callback) => {
    const listener = (_event, progress) => callback(progress);
    ipcRenderer.on('project:validate-progress', listener);
    return () => ipcRenderer.removeListener('project:validate-progress', listener);
  },
  onProjectImportProgress: (callback) => {
    const listener = (_event, progress) => callback(progress);
    ipcRenderer.on('project:import-progress', listener);
    return () => ipcRenderer.removeListener('project:import-progress', listener);
  },
});
