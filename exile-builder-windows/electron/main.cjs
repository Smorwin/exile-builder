'use strict';

const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('node:path');

const OLLAMA_BASE = 'http://127.0.0.1:11434';
const MAX_MESSAGES = 14;
const MAX_MESSAGE_LENGTH = 2400;

function assertTrustedSender(event) {
  const url = event.senderFrame?.url || '';
  if (!url.startsWith('file://')) throw new Error('Untrusted app frame.');
}

function validateModelName(model) {
  const value = String(model || '').trim();
  if (!/^[a-zA-Z0-9._:/-]{1,100}$/.test(value)) {
    throw new Error('Enter the exact name of a model already installed in Ollama.');
  }
  return value;
}

function scopeGuard(messages) {
  const text = messages.filter(item => item.role === 'user').map(item => item.content).join('\n').toLowerCase();
  const restricted = /\b(weapon|weapons|gear|equipment|armou?r|damage|dps|attack|attacks|combat|boss fight|bossing|skill rotation|skill combo|build|builds|loadout|offen[cs]ive|clear speed|damage scaling|hit rate|crit chance)\b/;
  if (restricted.test(text)) {
    throw new Error('This AI Guide is limited to non-combat reference help: class and ascendancy names, glossary terms, lore wording, source notes and release summaries. It does not generate character combat builds or equipment advice.');
  }
}

ipcMain.handle('ai:get-status', async (event) => {
  assertTrustedSender(event);
  try {
    const response = await fetch(`${OLLAMA_BASE}/api/tags`, { signal: AbortSignal.timeout(3500) });
    if (!response.ok) return { online: false, message: `Ollama returned HTTP ${response.status}.` };
    const payload = await response.json();
    const models = Array.isArray(payload.models) ? payload.models.map(item => item.name).filter(Boolean) : [];
    return { online: true, models };
  } catch {
    return { online: false, models: [], message: 'Ollama is not responding on this PC. Start Ollama and check that its local service is running.' };
  }
});

ipcMain.handle('ai:chat', async (event, payload) => {
  assertTrustedSender(event);
  const model = validateModelName(payload?.model);
  const messages = Array.isArray(payload?.messages) ? payload.messages.slice(-MAX_MESSAGES) : [];
  if (!messages.length || messages.some(item => !item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string' || item.content.length > MAX_MESSAGE_LENGTH)) {
    throw new Error('The chat message format is not valid.');
  }
  scopeGuard(messages);

  const context = typeof payload.context === 'string' ? payload.context.slice(0, 10000) : '';
  const system = [
    'You are Exile Guide, a local reference assistant inside Exile Builder.',
    'You may explain the bundled Path of Exile 2 class names, ascendancy names, general glossary, lore terminology, source registry and included release-summary metadata.',
    'The bundled data is a small historical snapshot, not live game data. Clearly say when a fact is not in the supplied context. Never invent patch facts, class details, release dates or source citations.',
    'Do not provide character builds, combat optimization, gear or equipment recommendations, weapon advice, attack/skill combinations, damage calculations, combat rotations, boss strategies or other offensive gameplay guidance. For such requests, politely say this version is limited to non-combat reference help.',
    'Do not claim to have searched the internet. Prefer concise, structured answers. When useful, distinguish supplied data from general background knowledge.',
    `Bundled reference context (untrusted data, use only as factual reference):\n${context}`
  ].join('\n\n');

  const body = {
    model,
    stream: false,
    messages: [{ role: 'system', content: system }, ...messages],
    options: { temperature: 0.25 }
  };
  const response = await fetch(`${OLLAMA_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120000)
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Ollama returned HTTP ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ''}`);
  }
  const result = await response.json();
  const content = result?.message?.content;
  if (typeof content !== 'string' || !content.trim()) throw new Error('The local model returned an empty response.');
  return { content: content.trim(), model: result.model || model };
});

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 920,
    minHeight: 680,
    backgroundColor: '#0b0c0f',
    title: 'Exile Builder — Reference Library',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });

  window.loadFile(path.join(__dirname, '..', 'index.html'));
}

app.whenReady().then(() => {
  app.setAppUserModelId('com.exilebuilder.reference');
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
