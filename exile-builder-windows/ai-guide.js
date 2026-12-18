(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const bridge = window.exileDesktop;
  const MODEL_KEY = 'exile-builder-ai-model-v1';
  const history = [];
  let busy = false;
  let starting = false;
  let latestStatus = { online: false, runtimeInstalled: false, startedByApp: false, models: [] };

  const readModel = () => String(localStorage.getItem(MODEL_KEY) || '').trim();

  function setStatus(status, message) {
    latestStatus = { ...latestStatus, ...status };
    const online = Boolean(latestStatus.online);
    const runtimeInstalled = Boolean(latestStatus.runtimeInstalled);
    const startedByApp = Boolean(latestStatus.startedByApp);
    const pillText = starting ? 'STARTING' : online ? 'LOCAL AI READY' : runtimeInstalled ? 'SERVICE STOPPED' : 'OLLAMA MISSING';
    const homePill = $('homeAiStatusPill');
    const aiPill = $('aiStatusPill');

    if (aiPill) {
      aiPill.textContent = pillText;
      aiPill.classList.toggle('ai-pill-online', online);
      aiPill.classList.toggle('ai-pill-starting', starting);
    }
    const dot = $('aiStatusDot');
    if (dot) {
      dot.className = 'ai-status-dot' + (online ? ' online' : starting ? ' starting' : '');
    }
    if ($('aiStatusText')) $('aiStatusText').textContent = message;
    if (homePill) {
      homePill.textContent = pillText;
      homePill.classList.toggle('ai-pill-online', online);
      homePill.classList.toggle('ai-pill-starting', starting);
    }
    if ($('homeAiStatusText')) $('homeAiStatusText').textContent = message;

    const startButtons = ['aiStartButton', 'homeStartAiButton', 'homeStartAiPanelButton']
      .map($).filter(Boolean);
    startButtons.forEach(button => {
      button.disabled = online || starting;
      button.textContent = starting ? 'Starting…' : online ? 'Local AI is running' : 'Start Local AI';
    });
    const stopButtons = ['aiStopButton', 'homeStopAiButton'].map($).filter(Boolean);
    stopButtons.forEach(button => {
      button.disabled = !startedByApp || starting;
    });
    if ($('aiSendButton')) $('aiSendButton').disabled = !online || busy || !canUseSelectedModel();
  }

  function canUseSelectedModel() {
    const model = readModel();
    return Boolean(model && (latestStatus.models || []).some(name => name === model));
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
      setStatus({ online: false, runtimeInstalled: false, startedByApp: false, models: [] }, 'Local AI can be started from the Windows desktop app.');
      $('aiModelHint').textContent = 'Desktop app connection is not available in a browser preview.';
      return;
    }
    if ($('aiRefreshButton')) $('aiRefreshButton').disabled = true;
    try {
      const status = await bridge.getAiStatus();
      latestStatus = status;
      const model = readModel();
      $('aiModelName').value = model;
      if (!status.online) {
        const message = status.message || (status.runtimeInstalled
          ? 'Ollama is installed. Press Start Local AI to launch the local service.'
          : 'Install Ollama, then press Start Local AI.');
        $('aiModelHint').textContent = 'The installed model list appears after the local service starts.';
        setStatus(status, message);
      } else {
        const installed = status.models || [];
        $('aiModelHint').textContent = installed.length
          ? `Installed models: ${installed.join(', ')}`
          : 'Ollama is ready, but no model is installed yet. Add one using Ollama, then refresh.';
        const exists = installed.some(name => name === model);
        setStatus(status, model
          ? (exists ? `Connected. Using ${model}.` : `${model} was not found in the installed model list. Check the exact name.`)
          : 'Connected. Enter the exact name of an installed model below.');
        if ($('aiSendButton')) $('aiSendButton').disabled = !exists || busy;
      }
    } catch (error) {
      setStatus({ online: false }, error.message || 'Could not check the local AI service.');
    } finally {
      if ($('aiRefreshButton')) $('aiRefreshButton').disabled = false;
    }
  }

  async function startLocalAi() {
    if (starting || latestStatus.online) return;
    if (!bridge?.startAiService) {
      setStatus({ online: false }, 'Start Local AI is available in the Windows desktop app.');
      return;
    }
    starting = true;
    setStatus(latestStatus, 'Starting Ollama locally. The first launch can take a little while.');
    try {
      const result = await bridge.startAiService();
      if (!result?.ok) {
        starting = false;
        setStatus(result?.status || latestStatus, result?.message || 'Could not start Ollama.');
        return;
      }
      if (result.starting) {
        starting = false;
        setStatus(result.status || latestStatus, result.message || 'Ollama is still starting. Check the connection again in a moment.');
      } else {
        starting = false;
        await refreshStatus();
      }
    } catch (error) {
      starting = false;
      setStatus({ online: false }, error.message || 'Could not start the local AI service.');
    }
  }

  async function stopLocalAi() {
    if (!bridge?.stopAiService || !latestStatus.startedByApp) return;
    ['aiStopButton', 'homeStopAiButton'].map($).filter(Boolean).forEach(button => { button.disabled = true; });
    try {
      const result = await bridge.stopAiService();
      await refreshStatus();
      if (result?.message && !result.ok) $('aiStatusText').textContent = result.message;
    } catch (error) {
      $('aiStatusText').textContent = error.message || 'Could not stop the local service.';
    }
  }

  async function sendMessage(textOverride) {
    if (busy) return;
    const input = $('aiInput');
    const message = String(textOverride ?? input.value).trim();
    const model = String($('aiModelName').value || '').trim();
    if (!message) return;
    if (!latestStatus.online) {
      $('aiStatusText').textContent = 'Start Local AI before sending a question.';
      return;
    }
    if (!model || !canUseSelectedModel()) {
      $('aiStatusText').textContent = 'Enter the exact name of a model shown in the installed model list.';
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
      if ($('aiSendButton')) $('aiSendButton').disabled = !latestStatus.online || !canUseSelectedModel() || busy;
      refreshStatus();
    });
    $('aiStartButton')?.addEventListener('click', startLocalAi);
    $('homeStartAiButton')?.addEventListener('click', startLocalAi);
    $('homeStartAiPanelButton')?.addEventListener('click', startLocalAi);
    $('aiStopButton')?.addEventListener('click', stopLocalAi);
    $('homeStopAiButton')?.addEventListener('click', stopLocalAi);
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
