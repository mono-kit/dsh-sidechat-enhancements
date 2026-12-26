// Direction 1 · 原生就地（light DSH）— local-only interactive prototype.
(() => {
  const CURRENT_SOURCE = '准备 v0.4 发布';
  const $ = (selector, root = document) => root.querySelector(selector);
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));

  const svg = {
    close: '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="m3 3 6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>',
    chevron: '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="m4.5 2.5 3.5 3.5-3.5 3.5" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="m2.8 4.3 3.2 3.2 3.2-3.2" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chat: '<svg class="chat-mark" width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 4.7A1.7 1.7 0 0 1 4.7 3h6.6A1.7 1.7 0 0 1 13 4.7v4.6a1.7 1.7 0 0 1-1.7 1.7H7.2l-2.8 2v-2A1.7 1.7 0 0 1 3 9.3V4.7Z" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/></svg>',
    pencil: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 11.9.6-2.7L10.8 2a1 1 0 0 1 1.4 0l1.8 1.8a1 1 0 0 1 0 1.4l-7.2 7.2-2.8.5Z" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/><path d="m9.3 3.5 3.2 3.2" stroke="currentColor" stroke-width="1.15"/></svg>',
    archive: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2.3" y="3" width="11.4" height="3" rx="1" stroke="currentColor" stroke-width="1.15"/><path d="M3.4 6v5.4A1.6 1.6 0 0 0 5 13h6a1.6 1.6 0 0 0 1.6-1.6V6M6.4 8.8h3.2" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/></svg>',
    sparkle: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.8 9.4 6l4.2 1.4-4.2 1.4L8 13l-1.4-4.2L2.4 7.4 6.6 6 8 1.8Z" stroke="currentColor" stroke-width="1.05" stroke-linejoin="round"/><path d="M12.2 11.2v2.4M11 12.4h2.4" stroke="currentColor" stroke-width="1.05" stroke-linecap="round"/></svg>',
    compass: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.6" stroke="currentColor" stroke-width="1.2"/><path d="M10.6 5.4 9 9l-3.6 1.6L7 7l3.6-1.6Z" fill="currentColor"/></svg>',
  };

  const state = {
    activeId: 'research',
    tabs: ['research'],
    menuOpen: true,
    view: 'closed',
    searchOpen: false,
    query: '',
    rows: [
      { id: 'checklist', title: '发布前检查清单', source: CURRENT_SOURCE, status: 'attention', open: false, snippet: '等待你批准：运行兼容性测试', time: '刚刚', groupNote: 'attention' },
      { id: 'research', title: '接口兼容性调研', source: CURRENT_SOURCE, status: 'running', open: true, snippet: '正在比对 0.4 的侧栏扩展点…', time: '2 分钟前' },
      { id: 'copy', title: '错误文案重写', source: CURRENT_SOURCE, status: 'running', open: false, snippet: '正在整理 12 条错误提示…', time: '3 分钟前' },
      { id: 'palette', title: '配色对比', source: CURRENT_SOURCE, status: 'fresh', open: false, snippet: '三套配色的对比已经整理好', time: '2 小时前' },
      { id: 'unnamed', title: 'Side conversation (2)', source: CURRENT_SOURCE, status: 'generic', open: false, snippet: '自动命名失败，仍是默认标题', time: '昨天' },
      { id: 'notes', title: '发布说明草稿', source: CURRENT_SOURCE, status: 'idle', open: false, snippet: '初稿已整理，还差版本号与支持范围', time: '昨天' },
      { id: 'empty', title: '设置页空状态', source: '重构设置页', status: 'fresh', open: false, snippet: '两版空状态文案已经整理好', time: '5 小时前' },
    ],
    archived: [
      { id: 'old-api', title: '旧接口排查', source: CURRENT_SOURCE, status: 'archived', open: false, snippet: '旧的 session/title 事件字段与 0.4 的差异', time: '5 天前归档' },
      { id: 'review-v03', title: 'v0.3 发布复盘', source: CURRENT_SOURCE, status: 'archived', open: false, snippet: '发布延迟的两个原因与下次的检查项', time: '12 天前归档' },
      { id: 'rain', title: '雨天收集方案', source: 'Plan a community garden', status: 'archived', open: false, snippet: '雨水桶放在后院东南角，先接屋面排水', time: '2 天前归档' },
    ],
  };

  const panes = {
    research: {
      title: '接口兼容性调研', status: 'running', statusLabel: '进行中', time: '2 分钟前',
      context: '从「准备 v0.4 发布」分叉',
      messages: [
        { role: 'user', text: '0.4 的右侧栏还支持插件往加号菜单里加条目吗？' },
        { role: 'assistant', text: '<p>支持。0.4 已经提供 <span class="inline-code">sidebar.right.tab.add.actions</span> 扩展点，加号菜单可以直接注册条目。</p><p>旧的 DOM 捕获方案可以退役了；真正要补的是状态、搜索和归档恢复。</p>' },
      ],
      composer: '继续追问侧聊…',
    },
    checklist: {
      title: '发布前检查清单', status: 'attention', statusLabel: '等待你批准', time: '刚刚',
      context: '从「准备 v0.4 发布」分叉',
      messages: [
        { role: 'user', text: '帮我跑一下兼容性测试，然后按结果更新检查清单。' },
        { role: 'assistant', text: '<p>测试停在等你的这一步。批准后我会继续，并把结果写回清单。</p><div class="pane-callout"><span class="warn-mark" aria-hidden="true">!</span><span>等待批准：运行 <span class="inline-code">npm run test:affected</span></span></div>' },
      ],
      composer: '补充说明…',
    },
    copy: {
      title: '错误文案重写', status: 'running', statusLabel: '进行中', time: '3 分钟前',
      context: '从「准备 v0.4 发布」分叉',
      messages: [
        { role: 'user', text: '把设置页里所有错误提示的用词统一一下。' },
        { role: 'assistant', text: '<p>正在整理 12 条错误提示，会区分「重试」和「重新检测」各自适用的场景。</p>' },
      ],
      composer: '继续追问侧聊…',
    },
    palette: {
      title: '配色对比', status: 'fresh', statusLabel: '可继续 · 新进展', time: '2 小时前',
      context: '从「准备 v0.4 发布」分叉',
      messages: [
        { role: 'user', text: '三套侧栏配色还差哪些检查？' },
        { role: 'assistant', text: '<p>对比已经整理好。差别主要在标签对比度和 hover 状态，等你回来拍板。</p>' },
      ],
      composer: '继续追问侧聊…',
    },
    unnamed: {
      title: 'Side conversation (2)', status: 'generic', statusLabel: '仍是默认标题', time: '昨天',
      context: '从「准备 v0.4 发布」分叉',
      messages: [
        { role: 'user', text: '设置页改完以后，提醒的触发条件是什么？' },
        { role: 'assistant', text: '<p>只有保存失败后再次尝试时才提醒；重新进入设置页不会重复触发。</p>' },
      ],
      composer: '继续追问侧聊…',
    },
    notes: {
      title: '发布说明草稿', status: 'idle', statusLabel: '可继续', time: '昨天',
      context: '从「准备 v0.4 发布」分叉',
      messages: [
        { role: 'user', text: '先帮我起一个发布说明的草稿。' },
        { role: 'assistant', text: '<p>初稿已整理，版本号和支持范围留了空，等你确认后补上。</p>' },
      ],
      composer: '继续追问侧聊…',
    },
    empty: {
      title: '设置页空状态', status: 'fresh', statusLabel: '可继续 · 新进展', time: '5 小时前',
      context: '从「重构设置页」分叉',
      messages: [
        { role: 'user', text: '设置页没有条目时，空状态怎么写比较友好？' },
        { role: 'assistant', text: '<p>两版文案已经整理好：一版偏操作指引，一版偏说明现状。</p>' },
      ],
      composer: '继续追问侧聊…',
    },
  };
  panes['old-api'] = { title: '旧接口排查', status: 'archived', statusLabel: '已归档', time: '5 天前归档', context: '从「准备 v0.4 发布」分叉', messages: [{ role: 'assistant', text: '<p>这是已归档侧聊的只读预览。恢复后可以继续追问。</p>' }], composer: '' };
  panes['review-v03'] = { title: 'v0.3 发布复盘', status: 'archived', statusLabel: '已归档', time: '12 天前归档', context: '从「准备 v0.4 发布」分叉', messages: [{ role: 'assistant', text: '<p>发布延迟的两个原因：版本号未同步，以及干净安装后的首次引导漏测。</p>' }], composer: '' };
  panes.rain = { title: '雨天收集方案', status: 'archived', statusLabel: '已归档', time: '2 天前归档', context: '从「Plan a community garden」分叉', messages: [{ role: 'assistant', text: '<p>雨水桶放在后院东南角，先接屋面排水。</p>' }], composer: '' };

  const element = {
    rightbar: $('#rightbar'), tabs: $('#tabs'), pane: $('#pane'), plusBtn: $('#plusBtn'),
    plusBadge: $('#plusBadge'), menu: $('#sideMenu'), menuList: $('#menuList'), menuFooter: $('#menuFooter'),
    menuCount: $('#menuCount'), menuHeading: $('#menuHeading'), searchToggle: $('#searchToggle'),
    menuSearch: $('#menuSearch'), searchInput: $('#searchInput'), searchClear: $('#searchClear'),
    toast: $('#toast'), toastText: $('#toastText'),
  };
  let toastTimer;

  function notify(text, error = false) {
    element.toastText.textContent = text;
    element.toast.classList.toggle('is-error', error);
    element.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => element.toast.classList.remove('is-visible'), 3200);
  }

  function findRow(id) {
    return state.rows.find((row) => row.id === id) ?? state.archived.find((row) => row.id === id);
  }

  function isAttention(row) { return row.status === 'attention'; }
  function isRunning(row) { return row.status === 'running'; }
  function isContinue(row) { return ['fresh', 'generic', 'idle'].includes(row.status); }

  function statusMark(row) {
    if (row.status === 'attention') return '<span class="warn-mark" aria-hidden="true">!</span>';
    if (row.status === 'running') return '<span class="spinner" aria-hidden="true"></span>';
    return svg.chat;
  }

  function closedRows() {
    return state.rows.filter((row) => row.source === CURRENT_SOURCE && !state.tabs.includes(row.id));
  }

  function currentArchived() {
    return state.archived.filter((row) => row.source === CURRENT_SOURCE);
  }

  function renderTabs() {
    element.tabs.innerHTML = state.tabs.map((id) => {
      const pane = panes[id];
      if (!pane) return '';
      const mark = pane.status === 'attention' ? '<span class="warn-mark" aria-hidden="true" style="width:15px;height:15px;font-size:10px">!</span>'
        : pane.status === 'running' ? '<span class="spinner" aria-hidden="true" style="width:11px;height:11px;border-width:1.3px"></span>'
        : pane.status === 'fresh' ? '<span class="fresh-dot" style="margin:0" aria-hidden="true"></span>' : svg.chat;
      const selected = id === state.activeId;
      return `<div class="tab" role="tab" tabindex="0" aria-selected="${selected}" data-tab-id="${escapeHtml(id)}" title="${escapeHtml(pane.title)}">
        <span class="tab-icon" aria-hidden="true">${mark}</span><span class="tab-title">${escapeHtml(pane.title)}</span>
        <button class="tab-close" type="button" aria-label="关闭标签：${escapeHtml(pane.title)}" data-close-tab="${escapeHtml(id)}">${svg.close}</button>
      </div>`;
    }).join('');
  }

  function renderPane() {
    const pane = panes[state.activeId];
    if (!pane) {
      element.pane.innerHTML = `<div class="pane-inner"><div class="start-page"><h2>开始</h2><p>当前右侧栏还没有打开的标签。</p><button class="start-card" type="button" data-open-start><span class="start-card-icon" aria-hidden="true">${svg.compass}</span><span><strong>从当前对话开启侧聊</strong><small>基于「准备 v0.4 发布」的上下文继续</small></span><kbd>⌘⇧;</kbd></button></div></div>`;
      return;
    }
    const dotClass = pane.status === 'attention' ? 'warning' : pane.status === 'running' ? 'running' : '';
    const messages = pane.messages.map((message) => message.role === 'user'
      ? `<div class="pane-user">${escapeHtml(message.text)}</div>`
      : `<div class="pane-assistant">${message.text}</div>`).join('');
    element.pane.innerHTML = `<div class="pane-inner">
      <div class="pane-context">${svg.chat}<span>${escapeHtml(pane.context)}</span></div>
      <div class="pane-title-row"><h1 class="pane-title">${escapeHtml(pane.title)}</h1><span class="pane-status"><span class="dot ${dotClass}" aria-hidden="true"></span>${escapeHtml(pane.statusLabel)}</span></div>
      <div class="pane-meta"><span>侧聊</span><span>·</span><span>${escapeHtml(pane.time)}</span></div>
      <div class="pane-divider">基于主对话继续</div>
      <div class="pane-messages">${messages}</div>
      ${pane.composer ? `<div class="pane-composer"><div class="composer"><div class="composer-input">${escapeHtml(pane.composer)}</div><div class="composer-tools"><span class="icon-btn" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg></span><span class="send-btn" style="margin-left:auto" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M8 12.3V3.7M4.2 7.2 8 3.4l3.8 3.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div></div></div>` : ''}
    </div>`;
  }

  function plusBadgeCount() {
    return closedRows().filter(isAttention).length;
  }

  function renderBadge() {
    const count = plusBadgeCount();
    element.plusBadge.hidden = count === 0;
    element.plusBadge.textContent = String(count);
    element.plusBtn.setAttribute('aria-label', count > 0 ? `已关闭侧聊：${count} 个需要你处理` : '已关闭侧聊');
  }

  function renderMenu() {
    element.rightbar.dataset.menuOpen = String(state.menuOpen);
    element.plusBtn.setAttribute('aria-expanded', String(state.menuOpen));
    element.menuSearch.hidden = !state.searchOpen;
    element.searchToggle.setAttribute('aria-expanded', String(state.searchOpen));
    element.menuHeading.textContent = state.view === 'archived' ? '已归档侧聊' : '已关闭侧聊';
    element.menuCount.textContent = state.view === 'archived' ? String(currentArchived().length) : String(closedRows().length);
    element.searchClear.hidden = state.query.length === 0;
    if (!state.menuOpen) return;

    const query = state.query.trim().toLowerCase();
    const filtered = (state.view === 'archived' ? currentArchived() : closedRows())
      .filter((row) => !query || `${row.title} ${row.snippet} ${row.source}`.toLowerCase().includes(query));

    if (state.view === 'archived') {
      if (filtered.length === 0) {
        element.menuList.innerHTML = `<div class="menu-empty"><strong>${query ? '没有找到匹配的已归档侧聊' : '还没有已归档侧聊'}</strong>${query ? '换个关键词，或清空搜索后再试。' : '手动归档或关闭未使用的侧聊后，会在这里留下可恢复的记录。'}<br><button type="button" data-back-to-closed>返回已关闭侧聊</button></div>`;
      } else {
        element.menuList.innerHTML = `<div class="menu-group"><div class="group-label"><span>最近归档</span><span class="count">${filtered.length}</span></div>${filtered.map((row) => `
          <div class="sc-row" role="button" tabindex="0" data-open-id="${escapeHtml(row.id)}">
            <span class="row-status" aria-hidden="true">${svg.archive}</span>
            <div class="row-body"><span class="row-title">${escapeHtml(row.title)}</span><span class="row-snippet">${escapeHtml(row.snippet)}</span><span class="row-meta">${escapeHtml(row.time)}<span class="sep">·</span>${escapeHtml(row.source)}</span></div>
            <button class="restore-btn" type="button" data-restore-id="${escapeHtml(row.id)}">恢复</button>
          </div>`).join('')}</div>`;
      }
      element.menuFooter.innerHTML = `<button class="footer-btn" id="backToClosed" type="button">← 已关闭侧聊</button><span class="footer-spacer"></span><button class="footer-btn" type="button" data-open-start>${svg.compass}<span>开始</span></button>`;
      return;
    }

    const groups = [
      { id: 'attention', label: '需要你处理', rows: filtered.filter(isAttention) },
      { id: 'running', label: '进行中', rows: filtered.filter(isRunning) },
      { id: 'continue', label: '可继续', rows: filtered.filter(isContinue) },
    ];
    const markup = groups.filter((group) => group.rows.length > 0).map((group) => `
      <section class="menu-group ${group.id}" aria-label="${group.label}">
        <div class="group-label"><span>${group.label}</span><span class="count">${group.rows.length}</span></div>
        ${group.rows.map((row) => renderRow(row)).join('')}
      </section>`).join('');
    element.menuList.innerHTML = filtered.length === 0 ? `<div class="menu-empty"><strong>没有找到匹配的侧聊</strong>换个关键词，或检查是否已经被打开/归档。<br><button type="button" data-clear-search>清空搜索</button></div>` : markup;
    element.menuFooter.innerHTML = `<button class="footer-btn" id="openArchived" type="button">${svg.archive}<span>已归档</span><span class="count">${currentArchived().length}</span>${svg.chevron}</button><span class="footer-spacer"></span><button class="footer-btn" type="button" data-open-start>${svg.compass}<span>开始</span></button>`;
  }

  function renderRow(row) {
    const fresh = row.status === 'fresh' ? '<span class="fresh-dot" aria-hidden="true"></span><span class="new-label">新进展</span><span class="sep">·</span>' : '';
    const generic = row.status === 'generic'
      ? `<span class="sep">·</span><button class="rescue-link" type="button" data-rename-id="${escapeHtml(row.id)}">${svg.sparkle}<span>重新生成标题</span></button>`
      : '';
    const cta = row.status === 'attention' ? `<span class="row-cta">去处理 ${svg.chevron}</span>` : '';
    return `<div class="sc-row" role="button" tabindex="0" data-open-id="${escapeHtml(row.id)}" aria-label="${escapeHtml(row.title)}，${escapeHtml(row.snippet)}">
      <span class="row-status" aria-hidden="true">${statusMark(row)}</span>
      <div class="row-body">
        <span class="row-title">${escapeHtml(row.title)}</span>
        <span class="row-snippet">${escapeHtml(row.snippet)}</span>
        <span class="row-meta">${fresh}${escapeHtml(row.time)}${row.status !== 'attention' ? `<span class="sep">·</span>${escapeHtml(row.source)}` : ''}${generic}</span>
      </div>
      ${cta}
      <span class="row-actions">
        <button class="row-action" type="button" aria-label="重命名：${escapeHtml(row.title)}" data-rename-id="${escapeHtml(row.id)}" title="重命名">${svg.pencil}</button>
        <button class="row-action" type="button" aria-label="归档：${escapeHtml(row.title)}" data-archive-id="${escapeHtml(row.id)}" title="归档">${svg.archive}</button>
      </span>
    </div>`;
  }

  function renderAll() {
    renderTabs();
    renderPane();
    renderBadge();
    renderMenu();
  }

  function openSidechat(id) {
    const row = findRow(id);
    if (!row) return;
    if (row.status === 'archived') {
      notify(`「${row.title}」已归档，先恢复再继续。`);
      state.view = 'archived';
      state.menuOpen = true;
      renderMenu();
      return;
    }
    if (!state.tabs.includes(id)) state.tabs.push(id);
    state.activeId = id;
    state.menuOpen = false;
    state.view = 'closed';
    renderAll();
    notify(`已打开「${row.title}」`);
  }

  function closeTab(id) {
    const index = state.tabs.indexOf(id);
    if (index < 0) return;
    state.tabs.splice(index, 1);
    if (state.activeId === id) state.activeId = state.tabs[Math.max(0, index - 1)] ?? '';
    renderAll();
  }

  function showArchived() {
    state.view = 'archived';
    state.menuOpen = true;
    state.query = '';
    element.searchInput.value = '';
    renderMenu();
  }

  function restoreRow(id) {
    const index = state.archived.findIndex((row) => row.id === id);
    if (index < 0) return;
    const [row] = state.archived.splice(index, 1);
    row.status = 'idle';
    row.time = '刚刚恢复';
    row.snippet = row.source === CURRENT_SOURCE ? '已恢复，可以继续上一次的对话' : row.snippet;
    state.rows.push(row);
    notify(`已恢复「${row.title}」到可继续`);
    renderAll();
  }

  function archiveRow(id) {
    const index = state.rows.findIndex((row) => row.id === id);
    if (index < 0) return;
    const [row] = state.rows.splice(index, 1);
    row.status = 'archived';
    row.time = '刚刚归档';
    state.archived.unshift(row);
    if (state.tabs.includes(id)) closeTab(id);
    notify(`已归档「${row.title}」，可在已归档中恢复`);
    renderAll();
  }

  function regenerateTitle(id) {
    const row = state.rows.find((candidate) => candidate.id === id);
    if (!row) return;
    const link = element.menu.querySelector(`[data-rename-id="${id}"]`);
    if (link) { link.classList.add('is-busy'); link.lastElementChild.textContent = '正在生成…'; }
    setTimeout(() => {
      row.title = '设置页提醒的触发条件';
      row.status = 'idle';
      row.snippet = '已根据首条消息生成标题';
      row.time = '刚刚';
      if (panes[id]) {
        panes[id].title = row.title;
        panes[id].status = 'idle';
        panes[id].statusLabel = '可继续';
      }
      notify('已根据首条消息生成标题');
      renderAll();
    }, 520);
  }

  function openStart() {
    state.activeId = '';
    state.menuOpen = false;
    renderAll();
  }

  function toggleMenu(force) {
    const next = typeof force === 'boolean' ? force : !state.menuOpen;
    state.menuOpen = next;
    if (next) state.view = 'closed';
    renderMenu();
  }

  function toggleSearch() {
    state.searchOpen = !state.searchOpen;
    if (!state.searchOpen) {
      state.query = '';
      element.searchInput.value = '';
    }
    renderMenu();
    if (state.searchOpen) setTimeout(() => element.searchInput.focus(), 20);
  }

  element.tabs.addEventListener('click', (event) => {
    const close = event.target.closest('[data-close-tab]');
    if (close) { event.stopPropagation(); closeTab(close.dataset.closeTab); return; }
    const tab = event.target.closest('[data-tab-id]');
    if (!tab) return;
    state.activeId = tab.dataset.tabId;
    state.menuOpen = false;
    renderAll();
  });
  element.tabs.addEventListener('keydown', (event) => {
    const tab = event.target.closest('[data-tab-id]');
    if (!tab || (event.key !== 'Enter' && event.key !== ' ')) return;
    if (event.target.closest('[data-close-tab]')) return;
    event.preventDefault();
    state.activeId = tab.dataset.tabId;
    state.menuOpen = false;
    renderAll();
  });
  element.plusBtn.addEventListener('click', (event) => { event.stopPropagation(); toggleMenu(); });
  element.menu.addEventListener('click', (event) => {
    event.stopPropagation();
    const restore = event.target.closest('[data-restore-id]');
    if (restore) { event.stopPropagation(); restoreRow(restore.dataset.restoreId); return; }
    const rename = event.target.closest('[data-rename-id]');
    if (rename) { event.stopPropagation(); regenerateTitle(rename.dataset.renameId); return; }
    const archive = event.target.closest('[data-archive-id]');
    if (archive) { event.stopPropagation(); archiveRow(archive.dataset.archiveId); return; }
    if (event.target.closest('[data-back-to-closed]') || event.target.closest('#backToClosed')) { state.view = 'closed'; state.query = ''; element.searchInput.value = ''; renderMenu(); return; }
    if (event.target.closest('#openArchived')) { showArchived(); return; }
    if (event.target.closest('[data-clear-search]')) { state.query = ''; element.searchInput.value = ''; renderMenu(); element.searchInput.focus(); return; }
    if (event.target.closest('[data-open-start]')) { openStart(); return; }
    const open = event.target.closest('[data-open-id]');
    if (open) openSidechat(open.dataset.openId);
  });
  element.menu.addEventListener('keydown', (event) => {
    const open = event.target.closest('[data-open-id]');
    if (!open || (event.key !== 'Enter' && event.key !== ' ') || event.target.closest('button')) return;
    event.preventDefault();
    openSidechat(open.dataset.openId);
  });
  element.searchToggle.addEventListener('click', (event) => { event.stopPropagation(); toggleSearch(); });
  element.searchInput.addEventListener('input', () => { state.query = element.searchInput.value; renderMenu(); });
  element.searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.stopPropagation(); if (state.query) { state.query = ''; element.searchInput.value = ''; renderMenu(); } else toggleSearch(); }
  });
  element.searchClear.addEventListener('click', (event) => { event.stopPropagation(); state.query = ''; element.searchInput.value = ''; renderMenu(); element.searchInput.focus(); });
  element.pane.addEventListener('click', (event) => {
    if (event.target.closest('[data-open-start]')) {
      notify('原型：这里会从当前对话创建一条新侧聊');
    }
  });
  document.addEventListener('click', (event) => {
    if (!state.menuOpen) return;
    if (event.target.closest('#sideMenu') || event.target.closest('#plusBtn')) return;
    state.menuOpen = false;
    state.view = 'closed';
    renderMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.menuOpen) {
      if (state.searchOpen) { toggleSearch(); }
      else { toggleMenu(false); element.plusBtn.focus(); }
    }
    if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'f' && state.menuOpen) {
      event.preventDefault();
      if (!state.searchOpen) toggleSearch(); else element.searchInput.focus();
    }
  });

  renderAll();
})();
