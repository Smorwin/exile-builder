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


  let currentPassiveTreePlan = null;
  let generatingPassiveTree = false;

  function populatePassiveTreeAscendancies() {
    const classSelect = $('treeBuildClass');
    const ascendancySelect = $('treeBuildAscendancy');
    if (!classSelect || !ascendancySelect) return;
    const selectedClass = (window.passiveTreeClassOptions || []).find(item => item.name === classSelect.value);
    const previous = ascendancySelect.value;
    ascendancySelect.replaceChildren();
    const noAscendancy = document.createElement('option');
    noAscendancy.value = '';
    noAscendancy.textContent = 'Not selected';
    ascendancySelect.appendChild(noAscendancy);
    (selectedClass?.ascendancies || []).filter(item => item.name).forEach(item => {
      const option = document.createElement('option');
      option.value = item.name;
      option.textContent = item.name;
      ascendancySelect.appendChild(option);
    });
    ascendancySelect.disabled = ascendancySelect.options.length <= 1 || classSelect.disabled;
    if ([...ascendancySelect.options].some(option => option.value === previous)) ascendancySelect.value = previous;
  }

  function populatePassiveTreeBuilder(options) {
    const classSelect = $('treeBuildClass');
    const ascendancySelect = $('treeBuildAscendancy');
    const generateButton = $('generatePassiveTreeButton');
    const status = $('passiveTreeBuilderStatus');
    if (!classSelect || !ascendancySelect || !generateButton) return;
    const ready = Boolean(options?.ready && Array.isArray(options.classes) && options.classes.length);
    const previousClass = classSelect.value;
    classSelect.replaceChildren();
    if (!ready) {
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'Import tree data first';
      classSelect.appendChild(placeholder);
      classSelect.disabled = true;
      ascendancySelect.disabled = true;
      generateButton.disabled = true;
      if (status) status.textContent = 'Import your passive-tree data.json in the Local AI Guide panel to enable generation.';
      window.passiveTreeClassOptions = [];
      populatePassiveTreeAscendancies();
      return;
    }
    window.passiveTreeClassOptions = options.classes;
    options.classes.forEach(item => {
      const option = document.createElement('option');
      option.value = item.name;
      option.textContent = item.name;
      classSelect.appendChild(option);
    });
    classSelect.disabled = false;
    classSelect.value = options.classes.some(item => item.name === previousClass) ? previousClass : options.classes[0].name;
    populatePassiveTreeAscendancies();
    generateButton.disabled = false;
    if (status) status.textContent = `${options.tree || 'Default'} tree ready · ${options.classes.length} classes available. Enter a build focus and generate a candidate allocation.`;
  }

  async function refreshPassiveTreeStatus() {
    const statusNode = $('aiTreeDataStatus');
    if (!bridge?.getPassiveTreeStatus) return;
    try {
      const status = await bridge.getPassiveTreeStatus();
      if (statusNode) {
        statusNode.textContent = status?.ready
          ? `${status.tree || 'Default'} tree · ${Number(status.nodeCount || 0).toLocaleString()} nodes · ${status.classCount || 0} classes loaded locally.`
          : 'No passive-tree data imported yet. Choose your data.json file.';
      }
      const options = bridge.getPassiveTreeOptions ? await bridge.getPassiveTreeOptions() : null;
      populatePassiveTreeBuilder(options);
    } catch (error) {
      if (statusNode) statusNode.textContent = error.message || 'Could not check passive-tree data.';
      populatePassiveTreeBuilder({ ready: false });
    }
  }

  async function refreshGameDataStatus() {
    const statusNode = $('aiUniqueDataStatus');
    if (!statusNode || !bridge?.getGameDataStatus) return;
    try {
      const status = await bridge.getGameDataStatus();
      if (!status?.ready) {
        statusNode.textContent = 'No full game-data archive imported yet. Choose your Data.zip file.';
        return;
      }
      const patch = status.declaredGamePatch
        ? ` · Game data ${status.declaredGamePatch}`
        : ' · Game patch not declared';
      const treeNote = status.gameTreeIncluded ? '' : ' · Passive tree graph remains a separate import';
      statusNode.textContent = `${Number(status.fileCount || 0).toLocaleString()} Lua files · ${Number(status.recordCount || 0).toLocaleString()} indexed records · ${Number(status.uniqueItemCount || 0).toLocaleString()} unique items · ${status.generatedItemCount || 0} generated definitions${patch}${treeNote}. Stored locally on this PC.`;
    } catch (error) {
      statusNode.textContent = error.message || 'Could not check the imported game data.';
    }
  }

  async function importGameData() {
    if (!bridge?.importGameData) {
      $('aiUniqueDataStatus').textContent = 'Full game-data import is available in the Windows desktop app.';
      return;
    }
    const button = $('aiImportUniquesButton');
    button.disabled = true;
    button.textContent = 'Selecting…';
    try {
      const result = await bridge.importGameData();
      if (result?.canceled) return;
      $('aiUniqueDataStatus').textContent = `Imported ${Number(result.fileCount || 0).toLocaleString()} Lua files and ${Number(result.recordCount || 0).toLocaleString()} searchable records, including ${Number(result.uniqueItemCount || 0).toLocaleString()} unique items. Stored locally on this PC.`;
    } catch (error) {
      $('aiUniqueDataStatus').textContent = error.message || 'Could not import the full game-data archive.';
    } finally {
      button.disabled = false;
      button.textContent = 'Import Data.zip';
      await refreshGameDataStatus();
    }
  }

  function renderPassiveTreeMap(plan) {
    const svg = $('passiveTreeMap');
    if (!svg) return;
    const namespace = 'http://www.w3.org/2000/svg';
    svg.replaceChildren();
    const all = [plan.startNode, ...(plan.nodes || [])].filter(node =>
      Number.isFinite(node?.x) && Number.isFinite(node?.y)
    );
    if (!all.length) {
      svg.setAttribute('viewBox', '0 0 1000 300');
      const message = document.createElementNS(namespace, 'text');
      message.setAttribute('x', '500');
      message.setAttribute('y', '155');
      message.setAttribute('text-anchor', 'middle');
      message.setAttribute('class', 'tree-map-empty');
      message.textContent = 'This tree export does not contain node coordinates.';
      svg.appendChild(message);
      return;
    }
    const xs = all.map(node => node.x);
    const ys = all.map(node => node.y);
    const rangeX = Math.max(1000, Math.max(...xs) - Math.min(...xs));
    const rangeY = Math.max(1000, Math.max(...ys) - Math.min(...ys));
    const padding = Math.max(220, Math.max(rangeX, rangeY) * 0.12);
    const minX = Math.min(...xs) - padding;
    const minY = Math.min(...ys) - padding;
    svg.setAttribute('viewBox', `${minX} ${minY} ${rangeX + padding * 2} ${rangeY + padding * 2}`);

    const pointsById = new Map(all.map(node => [String(node.id), node]));
    (plan.nodes || []).forEach(node => {
      const from = pointsById.get(String(node.connectedFrom));
      if (!from || !Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
      const line = document.createElementNS(namespace, 'line');
      line.setAttribute('x1', String(from.x));
      line.setAttribute('y1', String(from.y));
      line.setAttribute('x2', String(node.x));
      line.setAttribute('y2', String(node.y));
      line.setAttribute('class', 'tree-map-connection');
      svg.appendChild(line);
    });

    all.forEach(node => {
      const circle = document.createElementNS(namespace, 'circle');
      circle.setAttribute('cx', String(node.x));
      circle.setAttribute('cy', String(node.y));
      circle.setAttribute('r', node.id === plan.startNode.id ? '115' : node.flags?.includes('Keystone') ? '105' : node.flags?.includes('Notable') ? '85' : '55');
      circle.setAttribute('class', node.id === plan.startNode.id ? 'tree-map-node tree-map-start' :
        node.flags?.includes('Keystone') ? 'tree-map-node tree-map-keystone' :
        node.flags?.includes('Notable') ? 'tree-map-node tree-map-notable' : 'tree-map-node');
      const title = document.createElementNS(namespace, 'title');
      title.textContent = node.name || 'Passive node';
      circle.appendChild(title);
      svg.appendChild(circle);
    });
  }

  function renderPassiveTreePlan(plan) {
    currentPassiveTreePlan = plan;
    const result = $('passiveTreeBuildResult');
    result.hidden = false;
    $('passiveTreeBuildSummary').textContent = `${plan.allocatedPoints} / ${plan.pointBudget} passive points allocated`;
    const specialization = plan.ascendancyName ? ` · ${plan.ascendancyName}` : '';
    $('passiveTreeBuildMeta').textContent = `${plan.className}${specialization} · Focus: ${plan.focus} · ${plan.tree} tree${plan.treeVersion ? ` · Data ${plan.treeVersion}` : ''}`;
    renderPassiveTreeMap(plan);

    const list = $('passiveTreeNodeList');
    list.replaceChildren();
    (plan.nodes || []).forEach((node, index) => {
      const item = document.createElement('li');
      item.className = 'passive-tree-node-item';
      const number = document.createElement('span');
      number.className = 'passive-tree-node-number';
      number.textContent = String(index + 1).padStart(2, '0');
      const detail = document.createElement('div');
      detail.className = 'passive-tree-node-detail';
      const heading = document.createElement('div');
      heading.className = 'passive-tree-node-title';
      const name = document.createElement('b');
      name.textContent = node.name;
      heading.appendChild(name);
      (node.flags || []).forEach(flag => {
        const tag = document.createElement('span');
        tag.className = 'passive-tree-node-tag';
        tag.textContent = flag;
        heading.appendChild(tag);
      });
      const stats = document.createElement('p');
      stats.textContent = (node.stats || []).join(' · ') || node.reason;
      detail.append(heading, stats);
      const id = document.createElement('code');
      id.textContent = node.id;
      item.append(number, detail, id);
      list.appendChild(item);
    });

    const notes = $('passiveTreePlanNotes');
    notes.replaceChildren();
    (plan.notes || []).forEach(note => {
      const paragraph = document.createElement('p');
      paragraph.textContent = note;
      notes.appendChild(paragraph);
    });
    $('passiveTreeBuilderStatus').textContent = plan.remainingPoints
      ? `Generated ${plan.allocatedPoints} connected nodes. ${plan.remainingPoints} requested points could not be allocated to additional matching nodes within the supported graph rules.`
      : `Generated a connected ${plan.allocatedPoints}-point candidate allocation.`;
  }

  async function generatePassiveTree() {
    if (generatingPassiveTree) return;
    const button = $('generatePassiveTreeButton');
    const focus = String($('treeBuildFocus')?.value || '').trim();
    if (!focus) {
      $('passiveTreeBuilderStatus').textContent = 'Enter a build focus first, such as minions, fire spells, critical strikes or armour.';
      $('treeBuildFocus')?.focus();
      return;
    }
    if (!bridge?.generatePassiveTree) {
      $('passiveTreeBuilderStatus').textContent = 'Passive tree generation is available in the Windows desktop app.';
      return;
    }
    generatingPassiveTree = true;
    button.disabled = true;
    button.textContent = 'Generating…';
    $('passiveTreeBuilderStatus').textContent = 'Finding connected paths and ranking nodes from the imported local tree…';
    try {
      const plan = await bridge.generatePassiveTree({
        className: $('treeBuildClass').value,
        ascendancyName: $('treeBuildAscendancy').value,
        focus,
        points: Number($('treeBuildPoints').value)
      });
      renderPassiveTreePlan(plan);
    } catch (error) {
      $('passiveTreeBuilderStatus').textContent = error.message || 'Could not generate the passive tree.';
    } finally {
      generatingPassiveTree = false;
      button.disabled = false;
      button.textContent = 'Generate Tree ↗';
    }
  }

  async function copyPassiveTreeIds() {
    if (!currentPassiveTreePlan) return;
    const value = currentPassiveTreePlan.allocatedNodeIds.join('\n');
    try {
      await navigator.clipboard.writeText(value);
      $('passiveTreeBuilderStatus').textContent = `Copied ${currentPassiveTreePlan.allocatedNodeIds.length} allocated node IDs.`;
    } catch {
      const fallback = document.createElement('textarea');
      fallback.value = value;
      document.body.appendChild(fallback);
      fallback.select();
      const copied = document.execCommand('copy');
      fallback.remove();
      $('passiveTreeBuilderStatus').textContent = copied ? 'Copied allocated node IDs.' : 'Clipboard access is unavailable in this window.';
    }
  }

  function exportPassiveTreePlan() {
    if (!currentPassiveTreePlan) return;
    const blob = new Blob([JSON.stringify(currentPassiveTreePlan, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `exile-builder-${currentPassiveTreePlan.className.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-')}-passive-tree.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    $('passiveTreeBuilderStatus').textContent = 'Exported the candidate allocation as JSON.';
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
      const passiveTree = bridge?.getPassiveTreeContext
        ? await bridge.getPassiveTreeContext(message).catch(() => null)
        : null;
      const gameData = bridge?.getGameDataContext
        ? await bridge.getGameDataContext(message).catch(() => null)
        : null;
      const result = await bridge.chat({
        model,
        messages: history,
        context: referenceContext(),
        passiveTreeContext: passiveTree ? JSON.stringify(passiveTree) : '',
        gameDataContext: gameData ? JSON.stringify(gameData) : ''
      });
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
    $('aiImportTreeButton')?.addEventListener('click', importPassiveTreeData);
    $('aiRefreshTreeButton')?.addEventListener('click', refreshPassiveTreeStatus);
    $('aiImportUniquesButton')?.addEventListener('click', importGameData);
    $('aiRefreshUniquesButton')?.addEventListener('click', refreshGameDataStatus);
    $('treeBuildClass')?.addEventListener('change', populatePassiveTreeAscendancies);
    $('generatePassiveTreeButton')?.addEventListener('click', generatePassiveTree);
    $('copyPassiveTreeIds')?.addEventListener('click', copyPassiveTreeIds);
    $('exportPassiveTreePlan')?.addEventListener('click', exportPassiveTreePlan);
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
        if (button.dataset.view === 'ai') {
          refreshStatus();
          refreshPassiveTreeStatus();
          refreshGameDataStatus();
        }
      });
    });
    addMessage('assistant', 'Hi! I can help plan character builds, discuss passive skill-tree allocation ideas, explain game mechanics and use the bundled reference library. The bundled snapshot is historical and does not include a complete passive-tree database, so exact node paths may need current tree data to verify.');
    refreshStatus();
    refreshPassiveTreeStatus();
    refreshGameDataStatus();
  });
})();
