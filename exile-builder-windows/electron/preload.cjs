'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('exileDesktop', Object.freeze({
  getAiStatus: () => ipcRenderer.invoke('ai:get-status'),
  chat: (payload) => ipcRenderer.invoke('ai:chat', payload)
}));
