// Direction 2 · 命令台（dark DSH）— local-only interactive prototype.
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
  const icons = {
    chat: '<svg class="chat-mark" width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 4.7A1.7 1.7 0 0 1 4.7 3h6.6A1.7 1.7 0 0 1 13 4.7v4.6a1.7 1.7 0 0 1-1.7 1.7H7.2l-2.8 2v-2A1.7 1.7 0 0 1 3 9.3V4.7Z" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/></svg>',
    archive: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2.3" y="3" width="11.4" height="3" rx="1" stroke="currentColor" stroke-width="1.15"/><path d="M3.4 6v5.4A1.6 1.6 0 0 0 5 13h6a1.6 1.6 0 0 0 1.6-1.6V6M6.4 8.8h3.2" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/></svg>',
    sparkle: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.8 9.4 6l4.2 1.4-4.2 1.4L8 13l-1.4-4.2L2.4 7.4 6.6 6 8 1.8Z" stroke="currentColor" stroke-width="1.05" stroke-linejoin="round"/><path d="M12.2 11.2v2.4M11 12.4h2.4" stroke="currentColor" stroke-width="1.05" stroke-linecap="round"/></svg>',
    arrow: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8h9M8.8 4.8 12 8l-3.2 3.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    folder: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 4.3A1.3 1.3 0 0 1 3.3 3h2.5l1.2 1.3h5.7A1.3 1.3 0 0 1 14 5.6v6.1a1.3 1.3 0 0 1-1.3 1.3H3.3A1.3 1.3 0 0 1 2 11.7V4.3Z" stroke="currentColor" stroke-width="1.1"/></svg>',
  };

  const rows = [
    {
      id: 'checklist', group: 'attention', status: 'attention', title: '发布前检查清单',
      source: '准备 v0.4 发布', time: '刚刚', snippet: '等待你批准：运行兼容性测试',
      badge: '等待你批准', badgeClass: 'warning', primary: '打开并处理',
      kicker: '测试停在这里', keywords: '测试 批准 兼容性 检查 发布',
      detail: '<div class="preview-callout"><span class="warn-mark" aria-hidden="true">!</span><div><strong>等待你批准后继续</strong><br>运行兼容性测试<br><code>npm run test:affected</code></div></div><p>批准后我会继续执行，并把结果写回检查清单。现在已经确认了 6 项，还剩测试结果和发布说明两处。</p>',
    },
    {
      id: 'research', group: 'running', status: 'running', title: '接口兼容性调研',
      source: '准备 v0.4 发布', time: '2 分钟前', snippet: '正在比对 0.4 的侧栏扩展点…',
      badge: '进行中 · 已打开', badgeClass: 'running', primary: '切换到该标签',
      kicker: '最近一轮', keywords: '侧栏 扩展点 加号 0.4 兼容性 接口',
      detail: '<p><strong>你：</strong>0.4 的右侧栏还支持插件往加号菜单里加条目吗？</p><p><strong>侧聊：</strong>支持，0.4 已有 <span class="inline-code">sidebar.right.tab.add.actions</span> 扩展点。旧的 DOM 捕获方案可以退役，真正要补的是状态、搜索和归档恢复。</p>',
    },
    {
      id: 'copy', group: 'running', status: 'running', title: '错误文案重写',
      source: '准备 v0.4 发布', time: '3 分钟前', snippet: '正在整理 12 条错误提示…',
      badge: '进行中', badgeClass: 'running', primary: '打开侧聊',
      kicker: '正在处理', keywords: '错误 提示 文案 重试 重新检测 设置',
      detail: '<p>正在整理设置页的 12 条错误提示，把「重试」和「重新检测」各自适用的场景分开。</p><p>已处理 7 条，预计下一轮回答里会给出完整的文案表。</p>',
    },
    {
      id: 'palette', group: 'continue', status: 'fresh', title: '配色对比',
      source: '准备 v0.4 发布', time: '2 小时前', snippet: '三套配色的对比已经整理好',
      badge: '可继续 · 新进展', badgeClass: '', primary: '打开侧聊',
      kicker: '2 小时前的新进展', keywords: '配色 颜色 标签 对比度 hover 侧栏',
      detail: '<p>三套配色的对比已经整理好。差别主要在标签对比度和 hover 状态：</p><p>第一套最接近 DSH 现有界面；第二套的 amber 提示在浅色背景上更清楚；第三套更安静，但侧聊标识太弱。</p>',
    },
    {
      id: 'unnamed', group: 'continue', status: 'generic', title: 'Side conversation (2)',
      source: '准备 v0.4 发布', time: '昨天', snippet: '自动命名失败，仍是默认标题',
      badge: '仍是默认标题', badgeClass: '', primary: '打开侧聊', canRename: true,
      kicker: '首轮生成的标题', keywords: '设置页 提醒 触发条件 默认标题 命名',
      detail: '<p><strong>你：</strong>设置页改完以后，提醒的触发条件是什么？</p><p><strong>侧聊：</strong>只有保存失败后再次尝试时才提醒；重新进入设置页不会重复触发。</p>',
    },
    {
      id: 'notes', group: 'continue', status: 'idle', title: '发布说明草稿',
      source: '准备 v0.4 发布', time: '昨天', snippet: '初稿已整理，还差版本号与支持范围',
      badge: '可继续', badgeClass: '', primary: '打开侧聊',
      kicker: '上次停在这里', keywords: '发布说明 草稿 版本号 支持范围 文档',
      detail: '<p>初稿已整理，版本号和支持范围还留着空，等你确认后补上。</p><p>结构已经按「新增 / 变更 / 修复」分好了。</p>',
    },
    {
      id: 'empty', group: 'continue', status: 'fresh', title: '设置页空状态',
      source: '重构设置页', time: '5 小时前', snippet: '两版空状态文案已经整理好',
      badge: '可继续 · 新进展', badgeClass: '', primary: '打开侧聊',
      kicker: '5 小时前的新进展', keywords: '设置页 空状态 文案 友好',
      detail: '<p>两版空状态文案整理好了：一版偏操作指引，一版偏说明现状。</p><p>我倾向前者，因为它能直接告诉用户下一步该做什么。</p>',
    },
    {
      id: 'old-api', group: 'archived', status: 'archived', title: '旧接口排查', archived: true,
      source: '准备 v0.4 发布', time: '5 天前归档', snippet: '旧的 session/title 事件字段与 0.4 的差异',
      badge: '已归档', badgeClass: '', primary: '恢复侧聊', keywords: '旧接口 session title 事件 字段 迁移',
      kicker: '归档前最后一段',
      detail: '<p>旧的 session/title 事件字段在 0.4 里仍然兼容，但新的 scoped refresh 还没有公开参数。</p><p>归档原因：已被「接口兼容性调研」的结果取代。</p>',
    },
    {
      id: 'review-v03', group: 'archived', status: 'archived', title: 'v0.3 发布复盘', archived: true,
      source: '准备 v0.4 发布', time: '12 天前归档', snippet: '发布延迟的两个原因与下次的检查项',
      badge: '已归档', badgeClass: '', primary: '恢复侧聊', keywords: '复盘 发布 延迟 版本号 引导 检查项',
      kicker: '归档前最后一段',
      detail: '<p>发布延迟的两个原因：版本号没有同步，以及干净安装后的首次引导漏测。</p><p>这两项已经进入下一次发布的检查清单。</p>',
    },
    {
      id: 'rain', group: 'archived', status: 'archived', title: '雨天收集方案', archived: true,
      source: 'Plan a community garden', time: '2 天前归档', snippet: '雨水桶放在后院东南角，先接屋面排水',
      badge: '已归档', badgeClass: '', primary: '恢复侧聊', keywords: '雨水 收集 花园 排水 后院',
      kicker: '归档前最后一段',
      detail: '<p>雨水桶放在后院东南角，先接屋面排水。等确认社区许可后再决定要不要扩容。</p>',
    },
  ];
  const archivedIds = new Set(rows.filter((row) => row.archived).map((row) => row.id));
  const state = { query: '', filter: 'all', selectedId: 'checklist', overlayOpen: true, backgroundId: 'research' };
  const ui = {
    overlay: $('#overlay'), nav: $('#deckNav'), navCount: $('#navCount'), search: $('#searchInput'),
    filters: $('#filters'), list: $('#deckList'), preview: $('#previewScroll'), actions: $('#previewActions'),
    bgPane: $('#bgPane'), bgTabTitle: $('#bgTabTitle'), bgTabSpinner: $('#bgTabSpinner'),
    toast: $('#toast'), toastText: $('#toastText'),
  };
  let toastTimer;

  function notify(text, error = false) {
    ui.toastText.textContent = text;
    ui.toast.classList.toggle('is-error', error);
    ui.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove('is-visible'), 3200);
  }
  const activeRows = () => rows.filter((row) => !archivedIds.has(row.id));
  const counts = () => ({
    all: activeRows().length,
    attention: activeRows().filter((row) => row.status === 'attention').length,
    running: activeRows().filter((row) => row.status === 'running').length,
    archived: rows.filter((row) => archivedIds.has(row.id)).length,
  });
  const selectedRow = () => rows.find((row) => row.id === state.selectedId);

  function matches(row) {
    if (state.filter === 'archived') { if (!archivedIds.has(row.id)) return false; }
    else if (archivedIds.has(row.id)) return false;
    if (state.filter === 'attention' && row.status !== 'attention') return false;
    if (state.filter === 'running' && row.status !== 'running') return false;
    const query = state.query.trim().toLowerCase();
    return !query || `${row.title} ${row.source} ${row.snippet} ${row.keywords ?? ''}`.toLowerCase().includes(query);
  }
  function visibleRows() { return rows.filter(matches); }
  function ensureSelection() {
    const visible = visibleRows();
    if (!visible.some((row) => row.id === state.selectedId)) state.selectedId = visible[0]?.id ?? '';
  }
  function statusMark(row) {
    if (row.status === 'attention') return '<span class="warn-mark" aria-hidden="true">!</span>';
    if (row.status === 'running') return '<span class="spinner" aria-hidden="true"></span>';
    if (row.status === 'archived') return icons.archive;
    return icons.chat;
  }
  function tagFor(row) {
    if (row.status === 'fresh') return '<span class="sep">·</span><span class="new-label">新进展</span>';
    if (row.status === 'generic') return '<span class="sep">·</span><span class="tag warm">待命名</span>';
    if (row.status === 'archived') return '';
    if (row.id === state.backgroundId || row.id === 'research') return '<span class="sep">·</span><span class="tag">已打开</span>';
    return '';
  }
  function renderFilters() {
    const c = counts();
    const defs = [['all', '全部', c.all], ['attention', '待处理', c.attention], ['running', '进行中', c.running], ['archived', '已归档', c.archived]];
    ui.filters.innerHTML = defs.map(([id, label, count]) => `<button class="filter-chip" type="button" data-filter="${id}" aria-pressed="${state.filter === id}">${label}<span class="chip-count">${count}</span></button>`).join('');
  }
  function renderList() {
    const visible = visibleRows();
    if (visible.length === 0) {
      const emptyHint = state.query ? '换个关键词，或清空搜索后再试。' : '这个筛选下还没有侧聊。';
      ui.list.innerHTML = `<div class="deck-empty"><strong>没有找到侧聊</strong>${esc(emptyHint)}<br><button type="button" data-reset>清空筛选</button></div>`;
      return;
    }
    const groups = state.filter === 'archived'
      ? [['archived', '已归档', visible]]
      : [['attention', '需要你处理', visible.filter((row) => row.group === 'attention')], ['running', '进行中', visible.filter((row) => row.group === 'running')], ['continue', '可继续', visible.filter((row) => row.group === 'continue')]];
    ui.list.innerHTML = groups.filter(([, , list]) => list.length > 0).map(([group, label, list]) => `
      <section class="deck-group ${group}" aria-label="${label}">
        <div class="group-label"><span>${label}</span><span class="count">${list.length}</span></div>
        ${list.map((row) => `<button class="deck-row" type="button" role="option" aria-selected="${row.id === state.selectedId}" data-row-id="${row.id}">
          <span class="row-status" aria-hidden="true">${statusMark(row)}</span>
          <span class="row-body"><span class="row-title">${esc(row.title)}</span><span class="row-snippet">${esc(row.snippet)}</span><span class="row-sub">${tagFor(row)}${tagFor(row) ? '<span class="sep">·</span>' : ''}${esc(row.time)}<span class="sep">·</span>${esc(row.source)}</span></span>
        </button>`).join('')}
      </section>`).join('');
  }
  function renderPreview() {
    const row = selectedRow();
    if (!row || !visibleRows().some((candidate) => candidate.id === row.id)) {
      ui.preview.innerHTML = '<div class="deck-empty"><strong>选择一个侧聊</strong>左侧列表为空，或还没有选中任何侧聊。清空搜索后试试看。</div>';
      ui.actions.innerHTML = '';
      return;
    }
    const badgeClass = row.badgeClass ? ` ${row.badgeClass}` : '';
    ui.preview.innerHTML = `
      <div class="preview-crumb">${icons.folder}<span>来源会话</span><span>/</span><strong>${esc(row.source)}</strong></div>
      <div class="preview-head"><h3 class="preview-title">${esc(row.title)}</h3><span class="preview-badge${badgeClass}"><span class="dot" aria-hidden="true"></span>${esc(row.badge)}</span></div>
      <div class="preview-meta">${esc(row.time)} · 侧聊</div>
      <div class="preview-rule"></div>
      <p class="preview-kicker">${esc(row.kicker)}</p>
      <div class="preview-detail">${row.detail}</div>
      <div class="preview-switch">${icons.folder}继续之前的工作 <span style="margin-left:auto">来自 ${esc(row.source)}</span></div>
    `;
    const rename = row.canRename ? `<button class="btn-ghost" type="button" data-rename>${icons.sparkle}重新生成标题</button>` : '';
    ui.actions.innerHTML = `<button class="btn-primary" type="button" data-primary>${esc(row.primary)}${icons.arrow}</button>${rename}<span class="actions-spacer"></span><button class="btn-ghost" type="button" data-footer-action="archive" aria-label="归档或查看归档说明">${icons.archive}<span>${row.archived ? '归档说明' : '归档'}</span></button>`;
  }
  function renderBackground() {
    const row = rows.find((candidate) => candidate.id === state.backgroundId) ?? rows.find((candidate) => candidate.id === 'research');
    if (!row) return;
    ui.bgTabTitle.textContent = row.title;
    ui.bgTabSpinner.style.display = row.status === 'running' ? '' : 'none';
    const dotClass = row.status === 'attention' ? 'warning' : row.status === 'running' ? 'running' : '';
    ui.bgPane.innerHTML = `<div class="pane-inner">
      <div class="pane-context">${icons.chat}<span>从「${esc(row.source)}」分叉</span></div>
      <div class="pane-title-row"><h1 class="pane-title">${esc(row.title)}</h1><span class="pane-status"><span class="dot ${dotClass}" aria-hidden="true"></span>${esc(row.badge)}</span></div>
      <div class="pane-meta">侧聊 · ${esc(row.time)}</div>
      <div class="pane-divider">基于主对话继续</div>
      <div class="pane-messages"><div class="pane-assistant">${row.detail}</div></div>
      <div class="pane-composer"><div class="composer"><div class="composer-input">继续追问侧聊…</div><div class="composer-tools"><span class="icon-btn" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg></span><span class="send-btn" style="margin-left:auto" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M8 12.3V3.7M4.2 7.2 8 3.4l3.8 3.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div></div></div>
    </div>`;
  }
  function renderAll() {
    ensureSelection();
    ui.navCount.textContent = String(counts().attention);
    ui.navCount.hidden = counts().attention === 0;
    ui.nav.setAttribute('aria-expanded', String(state.overlayOpen));
    ui.overlay.hidden = !state.overlayOpen;
    renderFilters();
    renderList();
    renderPreview();
    renderBackground();
  }
  function openOverlay() {
    state.overlayOpen = true;
    if (state.filter === 'archived') state.filter = 'all';
    state.query = '';
    ui.search.value = '';
    renderAll();
    requestAnimationFrame(() => ui.search.focus({ preventScroll: true }));
  }
  function closeOverlay(restoreFocus = true) {
    state.overlayOpen = false;
    ui.overlay.hidden = true;
    ui.nav.setAttribute('aria-expanded', 'false');
    if (restoreFocus) ui.nav.focus({ preventScroll: true });
  }
  function select(id) {
    if (!visibleRows().some((row) => row.id === id)) return;
    state.selectedId = id;
    renderList();
    renderPreview();
  }
  function openSelected() {
    const row = selectedRow();
    if (!row) return;
    if (row.archived) { notify(`「${row.title}」已归档，先恢复再继续。`); return; }
    state.backgroundId = row.id;
    renderBackground();
    closeOverlay(false);
    notify(`已打开「${row.title}」`);
  }
  function restoreRow(id) {
    const row = rows.find((candidate) => candidate.id === id);
    if (!row || !row.archived) return;
    archivedIds.delete(id);
    row.archived = false;
    row.status = 'idle';
    row.group = 'continue';
    row.badge = '已恢复 · 可继续';
    row.badgeClass = '';
    row.primary = '打开侧聊';
    row.time = '刚刚恢复';
    row.snippet = '已恢复，可以继续上一次的对话';
    row.kicker = '刚刚恢复';
    row.detail = '<p>已从归档恢复。可以继续上一次的对话，或把它打开到右侧栏。</p>';
    row.canRename = false;
    state.filter = 'all';
    state.query = '';
    ui.search.value = '';
    state.selectedId = id;
    ensureSelection();
    renderAll();
    notify(`已恢复「${row.title}」到可继续`);
  }
  function regenerateTitle() {
    const row = selectedRow();
    if (!row || !row.canRename) return;
    const btn = ui.actions.querySelector('[data-rename]');
    if (btn) { btn.disabled = true; btn.textContent = '正在生成…'; }
    setTimeout(() => {
      row.title = '设置页提醒的触发条件';
      row.status = 'idle';
      row.badge = '可继续';
      row.canRename = false;
      row.snippet = '已根据首条消息生成标题';
      row.time = '刚刚';
      row.kicker = '已根据首条消息生成标题';
      renderAll();
      notify('已根据首条消息生成标题');
    }, 560);
  }
  function resetFilters() {
    state.query = '';
    ui.search.value = '';
    state.filter = 'all';
    state.selectedId = '';
    ensureSelection();
    renderAll();
    ui.search.focus({ preventScroll: true });
  }

  ui.nav.addEventListener('click', () => { if (state.overlayOpen) closeOverlay(); else openOverlay(); });
  ui.overlay.addEventListener('click', (event) => {
    const filter = event.target.closest('[data-filter]');
    if (filter) { state.filter = filter.dataset.filter; state.selectedId = ''; state.query = ''; ui.search.value = ''; ensureSelection(); renderAll(); return; }
    const row = event.target.closest('[data-row-id]');
    if (row) { select(row.dataset.rowId); ui.search.focus({ preventScroll: true }); return; }
    if (event.target.closest('[data-reset]')) { resetFilters(); return; }
    if (event.target.closest('[data-rename]')) { regenerateTitle(); return; }
    if (event.target.closest('[data-primary]')) {
      const selected = selectedRow();
      if (selected?.archived) restoreRow(selected.id); else openSelected();
      return;
    }
    const footerAction = event.target.closest('[data-footer-action]');
    if (footerAction) {
      const selected = selectedRow();
      if (!selected) return;
      notify(selected.archived ? '恢复后会重新出现在“全部”里。' : '原型：归档会移除条目，并保留可恢复记录。');
      return;
    }
    if (event.target === ui.overlay) closeOverlay();
  });
  ui.search.addEventListener('input', () => {
    state.query = ui.search.value;
    state.selectedId = '';
    ensureSelection();
    renderList();
    renderPreview();
  });
  document.addEventListener('keydown', (event) => {
    const combo = (event.metaKey || event.ctrlKey) && event.shiftKey && !event.altKey && event.key.toLowerCase() === 'j';
    if (combo) {
      event.preventDefault();
      if (state.overlayOpen) closeOverlay(); else openOverlay();
      return;
    }
    if (!state.overlayOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeOverlay();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const visible = visibleRows();
      if (visible.length === 0) return;
      event.preventDefault();
      const index = Math.max(0, visible.findIndex((row) => row.id === state.selectedId));
      const next = event.key === 'ArrowDown' ? Math.min(visible.length - 1, index + (state.selectedId ? 1 : 0)) : Math.max(0, index - 1);
      state.selectedId = visible[next].id;
      renderList();
      renderPreview();
      const selectedEl = ui.list.querySelector(`[data-row-id="${state.selectedId}"]`);
      selectedEl?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (event.key === 'Enter' && !event.isComposing) {
      if (event.target instanceof HTMLElement && event.target.closest('button[data-filter], [data-reset], [data-rename], [data-primary], [data-footer-action], [data-row-id]')) return;
      event.preventDefault();
      const selected = selectedRow();
      if (selected?.archived) restoreRow(selected.id); else openSelected();
      return;
    }
    if (event.key === '/' && document.activeElement !== ui.search) {
      event.preventDefault();
      ui.search.focus();
    }
  });

  renderAll();
  requestAnimationFrame(() => ui.search.focus({ preventScroll: true }));
})();
