'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('exileDesktop', Object.freeze({
  getAiStatus: () => ipcRenderer.invoke('ai:get-status'),
  startAiService: () => ipcRenderer.invoke('ai:start-service'),
  stopAiService: () => ipcRenderer.invoke('ai:stop-service'),
  chat: (payload) => ipcRenderer.invoke('ai:chat', payload)
}));
