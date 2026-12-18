(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const bridge = window.exileDesktop;
  const MODEL_KEY = 'exile-builder-ai-model-v1';
  const history = [];
  let busy = false;

  const readModel = () => String(localStorage.getItem(MODEL_KEY) || '').trim();

  function setStatus(ready, message) {
    $('aiStatusPill').textContent = ready ? 'OLLAMA CONNECTED' : 'NOT CONNECTED';
    $('aiStatusPill').classList.toggle('ai-pill-online', ready);
    $('aiStatusText').textContent = message;
    $('aiSendButton').disabled = !ready || busy || !readModel();
  }

  function addMessage(role, text) {
    const wrap = document.createElement('article');
    wrap.className = `ai-message ${role}`;
    const avatar = document.createElement('div');
    avatar.className = 'ai-message-avatar';
    avatar.textContent = role === 'user' ? 'YOU' : 'EX';
    const body = document.createElement('div');
    body.className = 'ai-message-body';
    const name = document.createElement('b');
    name.textContent = role === 'user' ? 'You' : 'Exile Guide';
    const content = document.createElement('p');
    content.className = 'ai-message-text';
    content.textContent = text;
    body.append(name, content);
    wrap.append(avatar, body);
    $('aiMessages').appendChild(wrap);
    $('aiMessages').scrollTop = $('aiMessages').scrollHeight;
    return content;
  }

  function referenceContext() {
    const data = window.EXILE_GAME_DATA || {};
    return JSON.stringify({
      gameVersion: data.gameVersion,
      datasetVersion: data.datasetVersion,
      verifiedAt: data.verifiedAt,
      classes: (data.classes || []).map(item => ({ name: item.name, ascendancies: item.ascendancies, summary: item.summary, releaseLabel: item.releaseLabel })),
      glossary: data.glossary || [],
      updates: data.updates || [],
      sources: (data.sources || []).map(item => ({ title: item.title, publisher: item.publisher, kind: item.kind, publishedAt: item.publishedAt, note: item.note }))
    });
  }

  async function refreshStatus() {
    if (!bridge?.getAiStatus) {
      setStatus(false, 'AI is available only in the Windows desktop build.');
      return;
    }
    $('aiRefreshButton').disabled = true;
    try {
      const status = await bridge.getAiStatus();
      const model = readModel();
      $('aiModelName').value = model;
      if (!status.online) {
        setStatus(false, status.message || 'Start Ollama locally, then refresh.');
        $('aiModelHint').textContent = 'No local model list available yet.';
      } else {
        const installed = status.models || [];
        $('aiModelHint').textContent = installed.length ? `Installed: ${installed.join(', ')}` : 'Ollama is ready, but no model is installed yet.';
        const exists = installed.some(name => name === model || name.startsWith(`${model}:`) || model.startsWith(`${name}:`));
        setStatus(true, model ? (exists ? `Connected. Using ${model}.` : `Connected. ${model} was not found in the installed model list; check its exact name.`) : 'Connected. Enter the exact name of an installed model below.');
        $('aiSendButton').disabled = !model || !exists || busy;
      }
    } catch (error) {
      setStatus(false, error.message || 'Could not check the local AI service.');
    } finally {
      $('aiRefreshButton').disabled = false;
    }
  }

  async function sendMessage(textOverride) {
    if (busy) return;
    const input = $('aiInput');
    const message = String(textOverride ?? input.value).trim();
    const model = String($('aiModelName').value || '').trim();
    if (!message) return;
    if (!model) {
      $('aiStatusText').textContent = 'Enter the exact name of an installed Ollama model first.';
      return;
    }
    input.value = '';
    addMessage('user', message);
    history.push({ role: 'user', content: message.slice(0, 2400) });
    while (history.length > 14) history.shift();
    busy = true;
    $('aiSendButton').disabled = true;
    $('aiSendButton').textContent = 'Thinking…';
    const answerNode = addMessage('assistant', 'Thinking on your PC…');
    try {
      const result = await bridge.chat({ model, messages: history, context: referenceContext() });
      answerNode.textContent = result.content;
      history.push({ role: 'assistant', content: result.content.slice(0, 2400) });
      while (history.length > 14) history.shift();
      $('aiStatusText').textContent = `Ready · ${result.model || model}`;
    } catch (error) {
      answerNode.textContent = error.message || 'The local AI request failed.';
      $('aiStatusText').textContent = 'Request could not be completed. Check the model name and Ollama status.';
    } finally {
      busy = false;
      $('aiSendButton').textContent = 'Send ↗';
      await refreshStatus();
      input.focus();
    }
  }

  function clearChat() {
    history.length = 0;
    $('aiMessages').replaceChildren();
    addMessage('assistant', 'Conversation cleared. Ask about the class directory, glossary, source registry or included release summaries.');
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('aiModelName').value = readModel();
    $('aiModelName').addEventListener('change', () => {
      localStorage.setItem(MODEL_KEY, $('aiModelName').value.trim());
      refreshStatus();
    });
    $('aiRefreshButton').addEventListener('click', refreshStatus);
    $('aiSendButton').addEventListener('click', () => sendMessage());
    $('aiInput').addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(); }
    });
    $('aiClearChat').addEventListener('click', clearChat);
    document.querySelectorAll('[data-ai-prompt]').forEach(button => {
      button.addEventListener('click', () => sendMessage(button.dataset.aiPrompt));
    });
    document.querySelectorAll('.nav-item[data-view]').forEach(button => {
      button.addEventListener('click', () => {
        if (button.dataset.view === 'ai') refreshStatus();
      });
    });
    addMessage('assistant', 'Hi! I can help explain the bundled class and ascendancy directory, Wraeclast terminology, source records and the included release summaries. This build is a non-combat reference assistant, not a combat build generator.');
    refreshStatus();
  });
})();
