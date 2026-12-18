'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('exileDesktop', Object.freeze({
  getAiStatus: () => ipcRenderer.invoke('ai:get-status'),
  getPassiveTreeStatus: () => ipcRenderer.invoke('tree:get-status'),
  getPassiveTreeOptions: () => ipcRenderer.invoke('tree:get-options'),
  generatePassiveTree: (request) => ipcRenderer.invoke('tree:generate', request),
  getGameDataStatus: () => ipcRenderer.invoke('game-data:get-status'),
  importGameData: () => ipcRenderer.invoke('game-data:import'),
  getGameDataContext: (query) => ipcRenderer.invoke('game-data:get-context', query),
  importPassiveTreeData: () => ipcRenderer.invoke('tree:import-data'),
  getPassiveTreeContext: (query) => ipcRenderer.invoke('tree:get-context', query),
  startAiService: () => ipcRenderer.invoke('ai:start-service'),
  stopAiService: () => ipcRenderer.invoke('ai:stop-service'),
  pullModel: (model) => ipcRenderer.invoke('ai:pull-model', model),
  onModelPullProgress: (callback) => {
    const listener = (_event, update) => callback(update);
    ipcRenderer.on('ai:model-pull-progress', listener);
    return () => ipcRenderer.removeListener('ai:model-pull-progress', listener);
  },
  chat: (payload) => ipcRenderer.invoke('ai:chat', payload)
}));
