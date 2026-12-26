// Direction 1 · lightweight revision — a compact popup with only small additions.
(() => {
  const CURRENT_SOURCE = '准备 v0.4 发布';
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
  const svg = {
    close: '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="m3 3 6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>',
    chevron: '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="m4.5 2.5 3.5 3.5-3.5 3.5" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chat: '<svg class="chat-mark" width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 4.7A1.7 1.7 0 0 1 4.7 3h6.6A1.7 1.7 0 0 1 13 4.7v4.6a1.7 1.7 0 0 1-1.7 1.7H7.2l-2.8 2v-2A1.7 1.7 0 0 1 3 9.3V4.7Z" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/></svg>',
    archive: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2.3" y="3" width="11.4" height="3" rx="1" stroke="currentColor" stroke-width="1.15"/><path d="M3.4 6v5.4A1.6 1.6 0 0 0 5 13h6a1.6 1.6 0 0 0 1.6-1.6V6M6.4 8.8h3.2" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/></svg>',
    pencil: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 11.9.6-2.7L10.8 2a1 1 0 0 1 1.4 0l1.8 1.8a1 1 0 0 1 0 1.4l-7.2 7.2-2.8.5Z" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/><path d="m9.3 3.5 3.2 3.2" stroke="currentColor" stroke-width="1.15"/></svg>',
    compass: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.6" stroke="currentColor" stroke-width="1.2"/><path d="M10.6 5.4 9 9l-3.6 1.6L7 7l3.6-1.6Z" fill="currentColor"/></svg>',
  };

  const state = {
    activeId: 'research', tabs: ['research'], menuOpen: true, view: 'closed',
    rows: [
      { id: 'checklist', title: '发布前检查清单', status: 'attention', snippet: '等待你批准：运行兼容性测试', time: '刚刚' },
      { id: 'copy', title: '错误文案重写', status: 'running', time: '3 分钟前' },
      { id: 'palette', title: '配色对比', status: 'idle', time: '2 小时前' },
      { id: 'unnamed', title: 'Side conversation (2)', status: 'idle', time: '昨天' },
      { id: 'notes', title: '发布说明草稿', status: 'idle', time: '昨天' },
    ],
    archived: [
      { id: 'old-api', title: '旧接口排查', status: 'archived', time: '5 天前' },
      { id: 'review-v03', title: 'v0.3 发布复盘', status: 'archived', time: '12 天前' },
    ],
  };
  const panes = {
    research: ['接口兼容性调研', 'running', '进行中', '2 分钟前', [['user', '0.4 的右侧栏还支持插件往加号菜单里加条目吗？'], ['assistant', '<p>支持。0.4 已经提供 <span class="inline-code">sidebar.right.tab.add.actions</span> 扩展点。</p><p>旧的 DOM 捕获方案可以退役；真正要补的是状态、搜索和归档恢复。</p>']]],
    checklist: ['发布前检查清单', 'attention', '等待你批准', '刚刚', [['user', '帮我跑一下兼容性测试，然后按结果更新检查清单。'], ['assistant', '<p>测试停在等你的这一步。批准后我会继续，并把结果写回清单。</p><div class="pane-callout"><span class="warn-mark" aria-hidden="true">!</span><span>等待批准：运行 <span class="inline-code">npm run test:affected</span></span></div>']]],
    copy: ['错误文案重写', 'running', '进行中', '3 分钟前', [['user', '把设置页里所有错误提示的用词统一一下。'], ['assistant', '<p>正在整理 12 条错误提示，会区分「重试」和「重新检测」各自适用的场景。</p>']]],
    palette: ['配色对比', 'idle', '可继续', '2 小时前', [['user', '三套侧栏配色还差哪些检查？'], ['assistant', '<p>对比已经整理好。差别主要在标签对比度和 hover 状态，等你回来拍板。</p>']]],
    unnamed: ['Side conversation (2)', 'idle', '可继续', '昨天', [['user', '设置页改完以后，提醒的触发条件是什么？'], ['assistant', '<p>只有保存失败后再次尝试时才提醒；重新进入设置页不会重复触发。</p>']]],
    notes: ['发布说明草稿', 'idle', '可继续', '昨天', [['user', '先帮我起一个发布说明的草稿。'], ['assistant', '<p>初稿已整理，版本号和支持范围留了空，等你确认后补上。</p>']]],
    'old-api': ['旧接口排查', 'archived', '已归档', '5 天前', [['assistant', '<p>这是已归档侧聊的只读预览。恢复后可以继续追问。</p>']]],
    'review-v03': ['v0.3 发布复盘', 'archived', '已归档', '12 天前', [['assistant', '<p>发布延迟的两个原因：版本号未同步，以及干净安装后的首次引导漏测。</p>']]],
  };

  const ui = {
    rightbar: $('#rightbar'), tabs: $('#tabs'), pane: $('#pane'), plus: $('#plusBtn'), plusDot: $('#plusDot'),
    menu: $('#sideMenu'), list: $('#menuList'), footer: $('#menuFooter'), heading: $('#menuHeading'), count: $('#menuCount'),
    toast: $('#toast'), toastText: $('#toastText'),
  };
  let toastTimer;
  function notify(text) {
    ui.toastText.textContent = text;
    ui.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove('is-visible'), 3000);
  }
  const closedRows = () => state.rows.filter((row) => !state.tabs.includes(row.id));
  const attentionCount = () => closedRows().filter((row) => row.status === 'attention').length;
  const markFor = (status) => status === 'attention' ? '<span class="warn-mark" aria-hidden="true">!</span>'
    : status === 'running' ? '<span class="spinner" aria-hidden="true"></span>'
    : status === 'archived' ? svg.archive : svg.chat;

  function renderTabs() {
    ui.tabs.innerHTML = state.tabs.map((id) => {
      const pane = panes[id];
      const active = id === state.activeId;
      const mark = pane[1] === 'running' ? '<span class="spinner" aria-hidden="true" style="width:11px;height:11px;border-width:1.3px"></span>'
        : pane[1] === 'attention' ? '<span class="warn-mark" aria-hidden="true" style="width:15px;height:15px;font-size:10px">!</span>'
        : svg.chat;
      return `<div class="tab" role="tab" tabindex="0" aria-selected="${active}" data-tab-id="${esc(id)}" title="${esc(pane[0])}">
        <span class="tab-icon" aria-hidden="true">${mark}</span><span class="tab-title">${esc(pane[0])}</span>
        <button class="tab-close" type="button" aria-label="关闭标签：${esc(pane[0])}" data-close-tab="${esc(id)}">${svg.close}</button>
      </div>`;
    }).join('');
  }

  function renderPane() {
    const pane = panes[state.activeId];
    if (!pane) {
      ui.pane.innerHTML = `<div class="pane-inner"><div class="start-page"><h2>开始</h2><p>当前右侧栏还没有打开的标签。</p><button class="start-card" type="button" data-open-start><span class="start-card-icon" aria-hidden="true">${svg.compass}</span><span><strong>从当前对话开启侧聊</strong><small>基于「准备 v0.4 发布」的上下文继续</small></span><kbd>⌘⇧;</kbd></button></div></div>`;
      return;
    }
    const [title, status, statusLabel, time, messages] = pane;
    const dotClass = status === 'attention' ? 'warning' : status === 'running' ? 'running' : '';
    const body = messages.map(([role, text]) => role === 'user'
      ? `<div class="pane-user">${esc(text)}</div>`
      : `<div class="pane-assistant">${text}</div>`).join('');
    ui.pane.innerHTML = `<div class="pane-inner">
      <div class="pane-context">${svg.chat}<span>从「准备 v0.4 发布」分叉</span></div>
      <div class="pane-title-row"><h1 class="pane-title">${esc(title)}</h1><span class="pane-status"><span class="dot ${dotClass}" aria-hidden="true"></span>${esc(statusLabel)}</span></div>
      <div class="pane-meta"><span>侧聊</span><span>·</span><span>${esc(time)}</span></div>
      <div class="pane-divider">基于主对话继续</div>
      <div class="pane-messages">${body}</div>
      ${status === 'archived' ? '' : `<div class="pane-composer"><div class="composer"><div class="composer-input">继续追问侧聊…</div><div class="composer-tools"><span class="icon-btn" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg></span><span class="send-btn" style="margin-left:auto" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M8 12.3V3.7M4.2 7.2 8 3.4l3.8 3.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div></div></div>`}
    </div>`;
  }

  function renderDot() {
    const count = attentionCount();
    ui.plusDot.hidden = count === 0;
    ui.plus.setAttribute('aria-label', count > 0 ? `已关闭侧聊：${count} 个需要你处理` : '已关闭侧聊');
  }

  function renderMenu() {
    ui.rightbar.dataset.menuOpen = String(state.menuOpen);
    ui.plus.setAttribute('aria-expanded', String(state.menuOpen));
    if (!state.menuOpen) return;
    const archived = state.view === 'archived';
    ui.heading.textContent = archived ? '已归档' : '已关闭侧聊';
    ui.count.textContent = String(archived ? state.archived.length : closedRows().length);
    const rows = archived ? state.archived : closedRows();
    if (rows.length === 0) {
      ui.list.innerHTML = `<div class="menu-empty">${archived ? '还没有已归档的侧聊。' : '已关闭的侧聊都打开了。'}</div>`;
    } else if (archived) {
      ui.list.innerHTML = rows.map((row) => `<div class="sc-row lite-row lite-archived" role="button" tabindex="0" data-open-id="${esc(row.id)}">
        <span class="row-status" aria-hidden="true">${svg.archive}</span>
        <span class="row-body"><span class="row-title">${esc(row.title)}</span></span>
        <span class="row-time">${esc(row.time)}</span>
        <button class="restore-link" type="button" data-restore-id="${esc(row.id)}">恢复</button>
      </div>`).join('');
    } else {
      ui.list.innerHTML = rows.map((row) => `<div class="sc-row lite-row" role="button" tabindex="0" data-open-id="${esc(row.id)}" data-status="${row.status}" aria-label="${esc(row.title)}，${esc(row.time)}">
        <span class="row-status" aria-hidden="true">${markFor(row.status)}</span>
        <span class="row-body"><span class="row-title">${esc(row.title)}</span></span>
        <span class="row-time">${esc(row.time)}</span>
        <span class="row-actions">
          <button class="row-action" type="button" aria-label="重命名：${esc(row.title)}" title="重命名" data-rename-id="${esc(row.id)}">${svg.pencil}</button>
          <button class="row-action" type="button" aria-label="归档：${esc(row.title)}" title="归档" data-archive-id="${esc(row.id)}">${svg.archive}</button>
        </span>
      </div>`).join('');
    }
    ui.footer.innerHTML = archived
      ? `<button class="footer-btn" id="backToClosed" type="button">← 已关闭侧聊</button><span class="footer-spacer"></span><button class="footer-btn" type="button" data-open-start>${svg.compass}<span>开始</span></button>`
      : `<button class="footer-btn" id="openArchived" type="button">${svg.archive}<span>已归档</span><span class="count">${state.archived.length}</span>${svg.chevron}</button><span class="footer-spacer"></span><button class="footer-btn" type="button" data-open-start>${svg.compass}<span>开始</span></button>`;
  }

  function renderAll() { renderTabs(); renderPane(); renderDot(); renderMenu(); }
  function openSidechat(id) {
    const archived = state.archived.find((row) => row.id === id);
    if (archived) { notify('已归档的侧聊可在「已归档」中恢复'); state.view = 'archived'; state.menuOpen = true; renderMenu(); return; }
    const row = state.rows.find((candidate) => candidate.id === id);
    if (!row) return;
    if (!state.tabs.includes(id)) state.tabs.push(id);
    state.activeId = id; state.menuOpen = false; state.view = 'closed';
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
  function archiveRow(id) {
    const index = state.rows.findIndex((row) => row.id === id);
    if (index < 0) return;
    const [row] = state.rows.splice(index, 1);
    row.status = 'archived'; row.time = '刚刚';
    state.archived.unshift(row);
    if (state.tabs.includes(id)) {
      state.tabs = state.tabs.filter((tab) => tab !== id);
      if (state.activeId === id) state.activeId = state.tabs[state.tabs.length - 1] ?? '';
    }
    renderAll();
    notify(`已归档「${row.title}」，可在已归档中恢复`);
  }
  function restoreRow(id) {
    const index = state.archived.findIndex((row) => row.id === id);
    if (index < 0) return;
    const [row] = state.archived.splice(index, 1);
    row.status = 'idle'; row.time = '刚刚恢复';
    state.rows.push(row);
    renderAll();
    notify(`已恢复「${row.title}」到可继续`);
  }
  function openStart() { state.activeId = ''; state.menuOpen = false; renderAll(); }
  function showClosed() { state.view = 'closed'; renderMenu(); }
  function showArchived() { state.view = 'archived'; renderMenu(); }
  function toggleMenu() {
    if (state.menuOpen) { state.menuOpen = false; renderMenu(); return; }
    if (closedRows().length === 0) { openStart(); return; }
    state.menuOpen = true; state.view = 'closed'; renderMenu();
  }

  ui.tabs.addEventListener('click', (event) => {
    const close = event.target.closest('[data-close-tab]');
    if (close) { event.stopPropagation(); closeTab(close.dataset.closeTab); return; }
    const tab = event.target.closest('[data-tab-id]');
    if (!tab) return;
    state.activeId = tab.dataset.tabId; state.menuOpen = false; renderAll();
  });
  ui.tabs.addEventListener('keydown', (event) => {
    const tab = event.target.closest('[data-tab-id]');
    if (!tab || event.target.closest('[data-close-tab]') || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    state.activeId = tab.dataset.tabId; state.menuOpen = false; renderAll();
  });
  ui.plus.addEventListener('click', (event) => { event.stopPropagation(); toggleMenu(); });
  ui.menu.addEventListener('click', (event) => {
    event.stopPropagation();
    const restore = event.target.closest('[data-restore-id]');
    if (restore) { event.stopPropagation(); restoreRow(restore.dataset.restoreId); return; }
    const archive = event.target.closest('[data-archive-id]');
    if (archive) { event.stopPropagation(); archiveRow(archive.dataset.archiveId); return; }
    const rename = event.target.closest('[data-rename-id]');
    if (rename) { event.stopPropagation(); notify('重命名仍沿用现有行内编辑，本次修订未改动'); return; }
    if (event.target.closest('#openArchived')) { showArchived(); return; }
    if (event.target.closest('#backToClosed')) { showClosed(); return; }
    if (event.target.closest('[data-open-start]')) { openStart(); return; }
    const open = event.target.closest('[data-open-id]');
    if (open) openSidechat(open.dataset.openId);
  });
  ui.menu.addEventListener('keydown', (event) => {
    const row = event.target.closest('[data-open-id]');
    if (!row || event.target.closest('button')) return;
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openSidechat(row.dataset.openId); }
  });
  ui.pane.addEventListener('click', (event) => {
    if (event.target.closest('[data-open-start]')) notify('原型：这里会从当前对话创建一条新侧聊');
  });
  document.addEventListener('click', (event) => {
    if (!state.menuOpen) return;
    if (event.target.closest('#sideMenu') || event.target.closest('#plusBtn')) return;
    state.menuOpen = false; state.view = 'closed'; renderMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.menuOpen) { state.menuOpen = false; state.view = 'closed'; renderMenu(); ui.plus.focus(); }
  });

  renderAll();
})();
