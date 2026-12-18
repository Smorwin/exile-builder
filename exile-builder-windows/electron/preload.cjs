'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('exileDesktop', Object.freeze({
  getAiStatus: () => ipcRenderer.invoke('ai:get-status'),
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
