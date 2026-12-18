(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const bridge = window.exileDesktop;
  const MODEL_KEY = 'exile-builder-ai-model-v1';
  const DEFAULT_MODEL = 'qwen3.5:4b';
  const history = [];
  let busy = false;
  let starting = false;
  let pullingModel = false;
  let latestStatus = { online: false, runtimeInstalled: false, startedByApp: false, models: [] };

  const readModel = () => String(localStorage.getItem(MODEL_KEY) || DEFAULT_MODEL).trim();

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
    if ($('aiInstallModelButton')) $('aiInstallModelButton').disabled = !online || pullingModel;
  }

  function populateModelSelect(models, preferred = readModel()) {
    const select = $('aiModelSelect');
    if (!select) return;
    const installed = Array.isArray(models) ? models : [];
    select.replaceChildren();

    if (preferred && !installed.includes(preferred)) {
      const missing = document.createElement('option');
      missing.value = preferred;
      missing.textContent = `${preferred} (not installed yet)`;
      missing.disabled = true;
      select.appendChild(missing);
    }
    if (!installed.length && !preferred) {
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'No installed models';
      select.appendChild(placeholder);
    }
    installed.forEach(name => {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
    });
    select.value = preferred || '';
  }

  function canUseSelectedModel() {
    const model = String($('aiModelSelect')?.value || '').trim();
    return Boolean(model && (latestStatus.models || []).includes(model));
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
      populateModelSelect(status.models || [], model);
      if (!status.online) {
        const message = status.message || (status.runtimeInstalled
          ? 'Ollama is installed. Press Start Local AI to launch the local service.'
          : 'Install Ollama, then press Start Local AI.');
        $('aiModelHint').textContent = 'Start Ollama to list installed models. Your preferred model is ' + model + '; install it below or choose another model after connecting.';
        setStatus(status, message);
      } else {
        const installed = status.models || [];
        $('aiModelHint').textContent = installed.length
          ? `Installed models: ${installed.join(', ')}`
          : 'Ollama is ready, but no model is installed yet. Install Qwen below or enter another Ollama model name.';
        const exists = installed.includes(model);
        setStatus(status, model
          ? (exists ? `Connected. Using ${model}.` : `Preferred model ${model} is not installed yet. Install it below or choose an installed model.`)
          : 'Connected. Choose an installed model below.');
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


  function formatBytes(bytes) {
    const value = Number(bytes);
    if (!Number.isFinite(value) || value <= 0) return '';
    return value >= 1024 ** 3
      ? `${(value / (1024 ** 3)).toFixed(1)} GB`
      : `${Math.round(value / (1024 ** 2))} MB`;
  }

  function handleModelPullProgress(update) {
    const progress = $('aiInstallProgress');
    const bar = $('aiInstallProgressBar');
    if (!progress || !bar || !update) return;
    const completed = Number(update.completed);
    const total = Number(update.total);
    const hasCounts = Number.isFinite(completed) && Number.isFinite(total) && total > 0;
    const percent = hasCounts ? Math.max(0, Math.min(100, Math.round((completed / total) * 100))) : 0;
    bar.hidden = false;
    bar.value = percent;
    const detail = hasCounts ? ` · ${percent}% · ${formatBytes(completed)} / ${formatBytes(total)}` : '';
    progress.textContent = `${update.model || 'Model'}: ${update.status || 'Working'}${detail}`;
  }

  async function installModel() {
    const model = String($('aiInstallModelName').value || '').trim();
    if (!model || !/^[a-zA-Z0-9._:/-]{1,100}$/.test(model)) {
      $('aiInstallProgress').textContent = 'Enter a valid Ollama model identifier, such as qwen3.5:4b.';
      return;
    }
    if (!latestStatus.online) {
      $('aiInstallProgress').textContent = 'Start Local AI before downloading a model.';
      return;
    }
    if (!bridge?.pullModel) {
      $('aiInstallProgress').textContent = 'Model installation is available in the Windows desktop app.';
      return;
    }

    pullingModel = true;
    $('aiInstallProgressBar').hidden = false;
    $('aiInstallProgressBar').value = 0;
    $('aiInstallProgress').textContent = `Preparing to install ${model}…`;
    $('aiInstallModelButton').textContent = 'Installing…';
    setStatus(latestStatus, `Installing ${model} through Ollama. This may download several gigabytes.`);

    let failure = '';
    try {
      const result = await bridge.pullModel(model);
      if (!result?.ok) throw new Error(result?.message || 'Ollama could not install this model.');
      localStorage.setItem(MODEL_KEY, model);
      $('aiInstallProgressBar').value = 100;
      $('aiInstallProgress').textContent = `${model} installed. It is now the selected model.`;
    } catch (error) {
      failure = error.message || 'The model installation failed.';
      $('aiInstallProgress').textContent = failure;
    } finally {
      pullingModel = false;
      $('aiInstallModelButton').textContent = 'Download & install model ↓';
      await refreshStatus();
      if (failure) $('aiStatusText').textContent = failure;
    }
  }


  async function refreshPassiveTreeStatus() {
    const statusNode = $('aiTreeDataStatus');
    if (!statusNode || !bridge?.getPassiveTreeStatus) return;
    try {
      const status = await bridge.getPassiveTreeStatus();
      statusNode.textContent = status?.ready
        ? `${status.tree || 'Default'} tree · ${Number(status.nodeCount || 0).toLocaleString()} nodes · ${status.classCount || 0} classes loaded locally.`
        : 'No passive-tree data imported yet. Choose your data.json file.';
    } catch (error) {
      statusNode.textContent = error.message || 'Could not check passive-tree data.';
    }
  }

  async function importPassiveTreeData() {
    if (!bridge?.importPassiveTreeData) {
      $('aiTreeDataStatus').textContent = 'Tree data import is available in the Windows desktop app.';
      return;
    }
    const button = $('aiImportTreeButton');
    button.disabled = true;
    button.textContent = 'Selecting…';
    try {
      const result = await bridge.importPassiveTreeData();
      if (result?.canceled) return;
      $('aiTreeDataStatus').textContent = `${result.tree || 'Default'} tree imported · ${Number(result.nodeCount || 0).toLocaleString()} nodes · ${result.classCount || 0} classes. Stored locally on this PC.`;
    } catch (error) {
      $('aiTreeDataStatus').textContent = error.message || 'Could not import passive-tree data.';
    } finally {
      button.disabled = false;
      button.textContent = 'Import data.json';
      await refreshPassiveTreeStatus();
    }
  }

  async function sendMessage(textOverride) {
    if (busy) return;
    const input = $('aiInput');
    const message = String(textOverride ?? input.value).trim();
    const model = String($('aiModelSelect').value || '').trim();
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
      const passiveTree = await bridge.getPassiveTreeContext?.(message).catch(() => null);
      const result = await bridge.chat({ model, messages: history, context: referenceContext(), passiveTreeContext: passiveTree ? JSON.stringify(passiveTree) : '' });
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
    addMessage('assistant', 'Conversation cleared. Ask about character builds, passive skill-tree planning, game mechanics or the reference library.');
  }

  document.addEventListener('DOMContentLoaded', () => {
    populateModelSelect(latestStatus.models, readModel());
    $('aiModelSelect').addEventListener('change', () => {
      const model = $('aiModelSelect').value.trim();
      if ((latestStatus.models || []).includes(model)) localStorage.setItem(MODEL_KEY, model);
      if ($('aiSendButton')) $('aiSendButton').disabled = !latestStatus.online || !canUseSelectedModel() || busy;
      refreshStatus();
    });
    $('aiInstallModelButton').addEventListener('click', installModel);
    bridge?.onModelPullProgress?.(handleModelPullProgress);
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
    addMessage('assistant', 'Hi! I can help plan character builds, discuss passive skill-tree allocation ideas, explain game mechanics and use the bundled reference library. The bundled snapshot is historical and does not include a complete passive-tree database, so exact node paths may need current tree data to verify.');
    refreshStatus();
  });
})();
