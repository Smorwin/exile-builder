'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('exileDesktop', Object.freeze({
  getAiStatus: () => ipcRenderer.invoke('ai:get-status'),
  getPassiveTreeStatus: () => ipcRenderer.invoke('tree:get-status'),
  getPassiveTreeOptions: () => ipcRenderer.invoke('tree:get-options'),
  generatePassiveTree: (request) => ipcRenderer.invoke('tree:generate', request),
  getUniqueItemStatus: () => ipcRenderer.invoke('items:get-status'),
  importUniqueItems: () => ipcRenderer.invoke('items:import-data'),
  getUniqueItemContext: (query) => ipcRenderer.invoke('items:get-context', query),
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
