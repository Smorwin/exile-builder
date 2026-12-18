(() => {
  'use strict';

  const DATA = window.EXILE_GAME_DATA;
  if (!DATA || !Array.isArray(DATA.classes) || !Array.isArray(DATA.glossary)) {
    throw new Error('The Exile Builder reference data could not be loaded. Keep game-data.js beside index.html.');
  }

  const STORAGE_KEY = 'exile-builder-reference-library-v1';
  const $ = (id) => document.getElementById(id);
  const state = loadState();
  let toastTimer = null;
  let activeRecordKey = '';

  function loadState() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        favorites: Array.isArray(value.favorites) ? value.favorites.filter(v => typeof v === 'string') : [],
        notes: value.notes && typeof value.notes === 'object' && !Array.isArray(value.notes) ? value.notes : {}
      };
    } catch {
      return { favorites: [], notes: {} };
    }
  }

  function persistState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, updatedAt: new Date().toISOString() }));
      return true;
    } catch {
      toast('Could not save. Local browser storage may be full.');
      return false;
    }
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function formatDate(value, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
    if (!value) return 'Date not listed';
    const date = new Date(`${value}T12:00:00`);
    if (Number.isNaN(date.getTime())) return 'Date not listed';
    return new Intl.DateTimeFormat(undefined, options).format(date);
  }

  function sourceById(id) {
    return DATA.sources.find(source => source.id === id) || null;
  }

  function sourceLink(source, label) {
    if (!source) return '';
    if (/^https:\/\//.test(source.url || '')) {
      return `<a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label || source.title)} ↗</a>`;
    }
    return `<span class="source-attribution" title="Offline source attribution">${escapeHtml(label || source.title)}</span>`;
  }

  function toast(message) {
    const node = $('toast');
    if (!node) return;
    node.textContent = message;
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), 2400);
  }

  function setView(name) {
    document.querySelectorAll('.view').forEach(view => view.classList.toggle('active', view.id === `view-${name}`));
    document.querySelectorAll('.nav-item[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === name));
    $('breadcrumbCurrent').textContent = name === 'overview' ? 'OVERVIEW' : name === 'data' ? 'DATA & SOURCES' : name === 'settings' ? 'SETTINGS & NOTES' : name === 'ai' ? 'LOCAL AI GUIDE' : 'CHARACTER CODEX';
    $('sidebar').classList.remove('open');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (name === 'data') renderDataSummary();
  }

  function setReferenceTab(name) {
    document.querySelectorAll('[data-ref-tab]').forEach(button => {
      const selected = button.dataset.refTab === name;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-selected', String(selected));
    });
    document.querySelectorAll('[data-ref-panel]').forEach(panel => {
      panel.hidden = panel.dataset.refPanel !== name;
    });
    if (name === 'notes') renderNotesPanel();
    if (name === 'sources') renderSources();
  }

  function isFavorite(classId) {
    return state.favorites.includes(classId);
  }

  function toggleFavorite(classId) {
    state.favorites = isFavorite(classId)
      ? state.favorites.filter(id => id !== classId)
      : [...state.favorites, classId];
    persistState();
    renderClasses();
    toast(isFavorite(classId) ? 'Added to favourites.' : 'Removed from favourites.');
  }

  function classSources(item) {
    return (item.sourceIds || []).map(sourceById).filter(Boolean);
  }

  function renderClasses() {
    const query = $('referenceSearch').value.trim().toLocaleLowerCase();
    const filter = $('referenceFilter').value;
    const classes = DATA.classes.filter(item => {
      const favorite = isFavorite(item.id);
      const matchesFilter = filter === 'all' || (filter === 'favorites' ? favorite : item.releaseGroup === filter);
      const haystack = [item.name, item.summary, item.releaseLabel, ...(item.ascendancies || [])].join(' ').toLocaleLowerCase();
      return matchesFilter && haystack.includes(query);
    });

    $('classCodexGrid').innerHTML = classes.length ? classes.map(item => {
      const sources = classSources(item);
      const favorite = isFavorite(item.id);
      return `<article class="class-codex-card" data-open-class="${escapeHtml(item.id)}" tabindex="0" role="button" aria-label="Open ${escapeHtml(item.name)} record">
        <div class="class-codex-top">
          <span class="class-codex-symbol">${escapeHtml(item.symbol || '◇')}</span>
          <div class="class-card-actions">
            <span class="class-release ${item.releaseGroup === '1.0' ? 'new-release' : ''}">${escapeHtml(item.releaseLabel)}</span>
            <button class="favorite-button ${favorite ? 'is-favorite' : ''}" data-favorite="${escapeHtml(item.id)}" aria-label="${favorite ? 'Remove' : 'Add'} ${escapeHtml(item.name)} ${favorite ? 'from' : 'to'} favourites" aria-pressed="${favorite}">${favorite ? '★' : '☆'}</button>
          </div>
        </div>
        <h3>${escapeHtml(item.name)}</h3>
        <p>${escapeHtml(item.summary)}</p>
        <div class="class-ascendancies"><div class="class-ascendancy-heading">ASCENDANCY NAMES <span>${item.ascendancies.length}</span></div><div class="ascendancy-chip-list">${item.ascendancies.map(name => `<span>${escapeHtml(name)}</span>`).join('')}</div></div>
        <div class="class-source-note">${sources.length ? `REFERENCES · ${sources.map(source => escapeHtml(source.publisher)).filter((v, i, a) => a.indexOf(v) === i).join(' / ')}` : 'EDITORIAL CLASS NOTE'} <span class="record-open-hint">OPEN RECORD ↗</span></div>
      </article>`;
    }).join('') : `<div class="empty-state compact codex-empty"><span>⌕</span><strong>No matching records</strong><small>Try another search or change the filter.</small></div>`;

    $('classResultCount').textContent = `${classes.length} ${classes.length === 1 ? 'class' : 'classes'}`;
  }

  function openClassRecord(id) {
    const item = DATA.classes.find(record => record.id === id);
    if (!item) return;
    const dialog = $('classDialog');
    const sources = classSources(item);
    const key = `class:${item.id}`;
    $('classDialogContent').innerHTML = `
      <div class="eyebrow">CHARACTER RECORD</div>
      <div class="dialog-title-row"><div><div class="dialog-symbol">${escapeHtml(item.symbol || '◇')}</div><h2>${escapeHtml(item.name)}</h2></div><span class="class-release ${item.releaseGroup === '1.0' ? 'new-release' : ''}">${escapeHtml(item.releaseLabel)}</span></div>
      <p class="dialog-summary">${escapeHtml(item.summary)}</p>
      <div class="dialog-section"><div class="eyebrow">ASCENDANCY NAMES</div><div class="ascendancy-chip-list">${item.ascendancies.map(name => `<span>${escapeHtml(name)}</span>`).join('')}</div></div>
      <div class="dialog-section"><div class="eyebrow">SOURCE REFERENCES</div>${sources.length ? sources.map(source => `<div class="dialog-source">${sourceLink(source, source.title)}<small>${escapeHtml(source.kind)}</small></div>`).join('') : '<p class="muted-copy">No source record attached.</p>'}</div>
      <div class="dialog-section"><label class="field-label" for="dialogNote">YOUR PRIVATE NOTE</label><textarea id="dialogNote" class="field-textarea" rows="4" maxlength="6000" placeholder="Add a personal note about this class..."></textarea><div class="note-actions"><span>Saved locally on this PC</span><button class="button button-primary" id="saveDialogNote">Save note</button></div></div>
    `;
    $('dialogNote').value = String(state.notes[key] || '');
    $('saveDialogNote').addEventListener('click', () => {
      const note = $('dialogNote').value.trim();
      if (note) state.notes[key] = note;
      else delete state.notes[key];
      persistState();
      toast('Class note saved.');
      renderNotesPanel();
    });
    if (typeof dialog.showModal === 'function') dialog.showModal();
  }

  function renderGlossary() {
    const query = $('glossarySearch').value.trim().toLocaleLowerCase();
    const category = $('glossaryCategory').value;
    const items = DATA.glossary.filter(item => {
      const matchesCategory = category === 'all' || item.category === category;
      const haystack = `${item.term} ${item.category} ${item.definition}`.toLocaleLowerCase();
      return matchesCategory && haystack.includes(query);
    });
    $('glossaryGrid').innerHTML = items.length ? items.map(item => {
      const refs = (item.sourceIds || []).map(sourceById).filter(Boolean);
      return `<article class="glossary-card"><div class="eyebrow">${escapeHtml(item.category)}</div><h3>${escapeHtml(item.term)}</h3><p>${escapeHtml(item.definition)}</p><div class="glossary-foot">${refs.length ? refs.map(source => sourceLink(source, source.publisher)).join(' · ') : '<span>General reference</span>'}</div></article>`;
    }).join('') : `<div class="empty-state compact codex-empty"><span>⌕</span><strong>No matching terms</strong><small>Try another search or category.</small></div>`;
    $('glossaryResultCount').textContent = `${items.length} ${items.length === 1 ? 'term' : 'terms'}`;
  }

  function populateGlossaryCategories() {
    const select = $('glossaryCategory');
    const categories = [...new Set(DATA.glossary.map(item => item.category))].sort((a, b) => a.localeCompare(b));
    select.innerHTML = '<option value="all">All categories</option>' + categories.map(value => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('');
  }

  function renderUpdates() {
    const updates = [...DATA.updates].sort((a, b) => b.date.localeCompare(a.date));
    $('patchTimeline').innerHTML = updates.map(item => {
      const refs = (item.sourceIds || []).map(sourceById).filter(Boolean);
      return `<article class="patch-entry"><div class="patch-entry-date"><b>${escapeHtml(item.version)}</b><span>${escapeHtml(formatDate(item.date))}</span></div><div class="patch-entry-body"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.summary)}</p><div class="patch-entry-links">${refs.map(source => sourceLink(source, `${source.publisher} notes`)).join('')}</div></div></article>`;
    }).join('');
  }

  function renderSources() {
    $('referenceSourceList').innerHTML = DATA.sources.map(source => `
      <article class="reference-source-card"><div class="reference-source-meta"><span>${escapeHtml(source.kind)}</span>${source.publishedAt ? `<time>${escapeHtml(formatDate(source.publishedAt))}</time>` : '<time>Reference page</time>'}</div>
      <h3>${escapeHtml(source.title)}</h3><p class="reference-source-publisher">${escapeHtml(source.publisher)}</p><p>${escapeHtml(source.note || '')}</p><span class="source-attribution">Offline attribution record · ${escapeHtml(source.id)}</span></article>
    `).join('');
  }

  function renderNotesPanel() {
    const select = $('noteRecord');
    const previous = select.value || activeRecordKey;
    const records = [
      ...DATA.classes.map(item => ({ key: `class:${item.id}`, label: `Class · ${item.name}`, hint: `${item.ascendancies.length} ascendancy names` })),
      ...DATA.glossary.map(item => ({ key: `term:${item.term}`, label: `Term · ${item.term}`, hint: item.category }))
    ];
    select.innerHTML = records.map(item => `<option value="${escapeHtml(item.key)}">${escapeHtml(item.label)}</option>`).join('');
    if (records.some(item => item.key === previous)) select.value = previous;
    else if (records.length) select.value = records[0].key;
    loadActiveNote();
    const noteCount = Object.values(state.notes).filter(value => typeof value === 'string' && value.trim()).length;
    $('noteSaveStatus').textContent = `${noteCount} saved ${noteCount === 1 ? 'note' : 'notes'}`;
  }

  function loadActiveNote() {
    const key = $('noteRecord').value;
    activeRecordKey = key;
    const record = getRecord(key);
    $('noteTitle').textContent = record?.title || 'Select a record';
    $('noteRecordHint').textContent = record?.hint || 'Choose a class or glossary term to add a private note.';
    $('noteText').value = String(state.notes[key] || '');
    $('noteSaveStatus').textContent = state.notes[key] ? 'Saved note loaded' : 'No note saved';
  }

  function getRecord(key) {
    if (key.startsWith('class:')) {
      const item = DATA.classes.find(value => `class:${value.id}` === key);
      return item ? { title: item.name, hint: `${item.ascendancies.length} ascendancy names` } : null;
    }
    if (key.startsWith('term:')) {
      const item = DATA.glossary.find(value => `term:${value.term}` === key);
      return item ? { title: item.term, hint: item.category } : null;
    }
    return null;
  }

  function exportNotes() {
    const backup = {
      app: 'Exile Builder Reference Library',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      gameVersion: DATA.gameVersion,
      datasetVersion: DATA.datasetVersion,
      favorites: state.favorites,
      notes: state.notes
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'exile-builder-reference-notes.json';
    document.body.appendChild(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Your notes backup was exported.');
  }

  async function importNotesFile(file) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed?.app !== 'Exile Builder Reference Library' || parsed?.schemaVersion !== 1) {
        throw new Error('This is not a supported Exile Builder reference-notes backup.');
      }
      const validClassIds = new Set(DATA.classes.map(item => item.id));
      const validNoteKeys = new Set([
        ...DATA.classes.map(item => `class:${item.id}`),
        ...DATA.glossary.map(item => `term:${item.term}`)
      ]);
      const favorites = Array.isArray(parsed.favorites) ? parsed.favorites.filter(id => validClassIds.has(id)) : [];
      const notes = {};
      if (parsed.notes && typeof parsed.notes === 'object' && !Array.isArray(parsed.notes)) {
        for (const [key, value] of Object.entries(parsed.notes)) {
          if (validNoteKeys.has(key) && typeof value === 'string' && value.trim()) notes[key] = value.slice(0, 6000);
        }
      }
      state.favorites = [...new Set(favorites)];
      state.notes = notes;
      persistState();
      renderClasses(); renderNotesPanel();
      toast('Reference notes imported.');
    } catch (error) {
      toast(error.message || 'Could not import that file.');
    } finally {
      $('notesFile').value = '';
    }
  }

  function clearNotes() {
    if (!window.confirm('Clear all favourites and personal notes from this computer? The bundled reference catalog will remain unchanged.')) return;
    state.favorites = [];
    state.notes = {};
    persistState();
    renderClasses(); renderNotesPanel();
    toast('Local notes cleared.');
  }

  function renderDataSummary() {
    const ascCount = DATA.classes.reduce((total, item) => total + item.ascendancies.length, 0);
    $('dataVersion').textContent = DATA.gameVersion;
    $('coverageClasses').textContent = `${DATA.classes.length} catalogued records`;
    $('coverageAsc').textContent = `${ascCount} class mappings`;
    $('coverageGlossary').textContent = `${DATA.glossary.length} common terms`;
    $('coverageUpdates').textContent = `${DATA.updates.length} dated summaries`;
    $('coverageSources').textContent = `${DATA.sources.length} registered references`;
  }

  function renderAll() {
    const ascCount = DATA.classes.reduce((total, item) => total + item.ascendancies.length, 0);
    $('codexClassCount').textContent = String(DATA.classes.length).padStart(2, '0');
    $('codexAscCount').textContent = String(ascCount).padStart(2, '0');
    $('codexGlossaryCount').textContent = String(DATA.glossary.length).padStart(2, '0');
    $('homeClassCount').textContent = String(DATA.classes.length).padStart(2, '0');
    $('homeAscCount').textContent = String(ascCount).padStart(2, '0');
    $('homeGlossaryCount').textContent = String(DATA.glossary.length).padStart(2, '0');
    $('homeGameVersion').textContent = DATA.gameVersion;
    $('homeDatasetVersion').textContent = `Dataset ${DATA.datasetVersion}`;
    $('codexVerified').textContent = formatDate(DATA.verifiedAt, { month: 'short', day: '2-digit' }).toUpperCase();
    $('codexDatasetVersion').textContent = `Dataset ${DATA.datasetVersion}`;
    $('headerGameVersion').textContent = DATA.gameVersion;
    $('topPatch').textContent = `DATA ${DATA.gameVersion}`;
    $('sidebarDataset').textContent = `Reference · ${DATA.gameVersion}`;
    $('disclaimerDate').textContent = formatDate(DATA.verifiedAt, { day: 'numeric', month: 'long', year: 'numeric' });
    $('aboutGameData').textContent = DATA.gameVersion;
    $('aboutDataset').textContent = DATA.datasetVersion;
    populateGlossaryCategories();
    renderClasses(); renderGlossary(); renderUpdates(); renderSources(); renderDataSummary();
  }

  document.querySelectorAll('.nav-item[data-view]').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
  document.addEventListener('click', event => {
    const target = event.target.closest('[data-go-view]');
    if (target) setView(target.dataset.goView);
  });
  $('mobileMenu').addEventListener('click', () => $('sidebar').classList.toggle('open'));
  $('referenceTabs').addEventListener('click', event => {
    const button = event.target.closest('[data-ref-tab]');
    if (button) setReferenceTab(button.dataset.refTab);
  });
  document.addEventListener('click', event => {
    const jump = event.target.closest('[data-ref-tab-jump]');
    if (jump) { setView('reference'); setReferenceTab(jump.dataset.refTabJump); }
  });
  $('referenceSearch').addEventListener('input', renderClasses);
  $('referenceFilter').addEventListener('change', renderClasses);
  $('glossarySearch').addEventListener('input', renderGlossary);
  $('glossaryCategory').addEventListener('change', renderGlossary);
  $('classCodexGrid').addEventListener('click', event => {
    const favorite = event.target.closest('[data-favorite]');
    if (favorite) { event.stopPropagation(); toggleFavorite(favorite.dataset.favorite); return; }
    const card = event.target.closest('[data-open-class]');
    if (card) openClassRecord(card.dataset.openClass);
  });
  $('classCodexGrid').addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const card = event.target.closest('[data-open-class]');
    if (card && event.target === card) { event.preventDefault(); openClassRecord(card.dataset.openClass); }
  });
  $('noteRecord').addEventListener('change', loadActiveNote);
  $('saveNote').addEventListener('click', () => {
    const key = $('noteRecord').value;
    const note = $('noteText').value.trim();
    if (!key) return;
    if (note) state.notes[key] = note.slice(0, 6000);
    else delete state.notes[key];
    persistState();
    $('noteSaveStatus').textContent = note ? 'Saved on this PC' : 'Note cleared';
    toast('Note saved locally.');
  });
  $('exportNotes').addEventListener('click', exportNotes);
  $('exportNotesTop').addEventListener('click', exportNotes);
  $('exportNotesSettings').addEventListener('click', exportNotes);
  $('importNotes').addEventListener('click', () => $('notesFile').click());
  $('importNotesSettings').addEventListener('click', () => $('notesFile').click());
  $('notesFile').addEventListener('change', event => importNotesFile(event.target.files?.[0]));
  $('clearNotes').addEventListener('click', clearNotes);
  $('resetNotes').addEventListener('click', clearNotes);
  $('classDialog').addEventListener('click', event => {
    if (event.target === $('classDialog')) $('classDialog').close();
  });

  renderAll();
  setReferenceTab('classes');
})();
