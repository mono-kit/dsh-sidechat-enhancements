// Direction 3 · 侧聊收件箱（warm editorial）— local-only interactive prototype.
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
  const icons = {
    chat: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 4.7A1.7 1.7 0 0 1 4.7 3h6.6A1.7 1.7 0 0 1 13 4.7v4.6a1.7 1.7 0 0 1-1.7 1.7H7.2l-2.8 2v-2A1.7 1.7 0 0 1 3 9.3V4.7Z" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/></svg>',
    archive: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2.3" y="3" width="11.4" height="3" rx="1" stroke="currentColor" stroke-width="1.15"/><path d="M3.4 6v5.4A1.6 1.6 0 0 0 5 13h6a1.6 1.6 0 0 0 1.6-1.6V6M6.4 8.8h3.2" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/></svg>',
    sparkle: '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.8 9.4 6l4.2 1.4-4.2 1.4L8 13l-1.4-4.2L2.4 7.4 6.6 6 8 1.8Z" stroke="currentColor" stroke-width="1.05" stroke-linejoin="round"/><path d="M12.2 11.2v2.4M11 12.4h2.4" stroke="currentColor" stroke-width="1.05" stroke-linecap="round"/></svg>',
    pencil: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 11.9.6-2.7L10.8 2a1 1 0 0 1 1.4 0l1.8 1.8a1 1 0 0 1 0 1.4l-7.2 7.2-2.8.5Z" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/><path d="m9.3 3.5 3.2 3.2" stroke="currentColor" stroke-width="1.15"/></svg>',
    arrow: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8h9M8.8 4.8 12 8l-3.2 3.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chevron: '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="m2.8 4.3 3.2 3.2 3.2-3.2" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    restore: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.3 6.4A5 5 0 1 1 4.7 11M3.3 3.4v3h3" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    external: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3H3.6A1.6 1.6 0 0 0 2 4.6v7.8A1.6 1.6 0 0 0 3.6 14h7.8a1.6 1.6 0 0 0 1.6-1.6V10M9.5 2.5H13.5v4M13 3 7.5 8.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  const rows = [
    {
      id: 'checklist', group: 'attention', status: 'attention', title: '发布前检查清单',
      source: '准备 v0.4 发布', time: '刚刚', snippet: '测试停在等你批准的一步。',
      keywords: '测试 批准 兼容性 检查 发布 清单',
      you: '帮我跑一下兼容性测试，然后按结果更新检查清单。',
      sideHtml: '<p>测试停在等你批准的一步。批准后我会继续，把结果写回清单。</p><div class="reader-callout"><span class="warn-mark" aria-hidden="true">!</span><div>等待批准运行<br><code>npm run test:affected</code></div></div>',
    },
    {
      id: 'research', group: 'running', status: 'running', title: '接口兼容性调研',
      source: '准备 v0.4 发布', time: '2 分钟前', snippet: '正在比对 0.4 的侧栏扩展点…',
      keywords: '侧栏 扩展点 加号 0.4 兼容性 接口',
      you: '0.4 的右侧栏还支持插件往加号菜单里加条目吗？',
      sideHtml: '<p>支持。0.4 已经提供 <code>sidebar.right.tab.add.actions</code> 扩展点，加号菜单可以直接注册条目。</p><p>旧的 DOM 捕获方案可以退役了；真正要补的是状态、搜索和归档恢复。</p>',
    },
    {
      id: 'copy', group: 'running', status: 'running', title: '错误文案重写',
      source: '准备 v0.4 发布', time: '3 分钟前', snippet: '正在整理 12 条错误提示…',
      keywords: '错误 提示 文案 重试 重新检测 设置',
      you: '把设置页里所有错误提示的用词统一一下。',
      sideHtml: '<p>正在整理 12 条错误提示，会区分「重试」和「重新检测」各自适用的场景。</p><p>已处理 7 条，下一轮回答会给出完整的文案表。</p>',
    },
    {
      id: 'palette', group: 'continue', status: 'fresh', title: '配色对比',
      source: '准备 v0.4 发布', time: '2 小时前', snippet: '三套配色的对比已经整理好',
      keywords: '配色 颜色 标签 对比度 hover 侧栏',
      you: '三套侧栏配色还差哪些检查？',
      sideHtml: '<p>对比已经整理好。差别主要在标签对比度和 hover 状态，等你回来拍板。</p><p>第一套最接近 DSH 现有界面；第二套的 amber 提示在浅色背景上更清楚。</p>',
    },
    {
      id: 'unnamed', group: 'continue', status: 'generic', title: 'Side conversation (2)',
      source: '准备 v0.4 发布', time: '昨天', snippet: '自动命名失败，仍是默认标题',
      keywords: '设置页 提醒 触发条件 默认标题 命名',
      you: '设置页改完以后，提醒的触发条件是什么？',
      sideHtml: '<p>只有保存失败后再次尝试时才提醒；重新进入设置页不会重复触发。</p>',
    },
    {
      id: 'notes', group: 'continue', status: 'idle', title: '发布说明草稿',
      source: '准备 v0.4 发布', time: '昨天', snippet: '初稿已整理，还差版本号与支持范围',
      keywords: '发布说明 草稿 版本号 支持范围 文档',
      you: '先帮我起一个发布说明的草稿。',
      sideHtml: '<p>初稿已整理，版本号和支持范围留了空，等你确认后补上。</p><p>结构已经按「新增 / 变更 / 修复」分好了。</p>',
    },
    {
      id: 'empty', group: 'continue', status: 'fresh', title: '设置页空状态',
      source: '重构设置页', time: '5 小时前', snippet: '两版空状态文案已经整理好',
      keywords: '设置页 空状态 文案 友好',
      you: '设置页没有条目时，空状态怎么写比较友好？',
      sideHtml: '<p>两版空状态文案已经整理好：一版偏操作指引，一版偏说明现状。</p><p>我倾向前者，因为它能直接告诉用户下一步该做什么。</p>',
    },
    {
      id: 'old-api', group: 'archived', status: 'archived', archived: true, title: '旧接口排查',
      source: '准备 v0.4 发布', time: '5 天前归档', snippet: '旧的 session/title 事件字段与 0.4 的差异',
      keywords: '旧接口 session title 事件 字段 迁移',
      you: '旧的事件字段还要继续兼容吗？',
      sideHtml: '<p>旧的 session/title 事件字段在 0.4 里仍然兼容，但新的 scoped refresh 还没有公开参数。</p>',
    },
    {
      id: 'review-v03', group: 'archived', status: 'archived', archived: true, title: 'v0.3 发布复盘',
      source: '准备 v0.4 发布', time: '12 天前归档', snippet: '发布延迟的两个原因与下次的检查项',
      keywords: '复盘 发布 延迟 版本号 引导 检查项',
      you: '上次发布为什么比计划晚了两天？',
      sideHtml: '<p>发布延迟的两个原因：版本号没有同步，以及干净安装后的首次引导漏测。</p><p>这两项已经进入下一次发布的检查清单。</p>',
    },
    {
      id: 'rain', group: 'archived', status: 'archived', archived: true, title: '雨天收集方案',
      source: 'Plan a community garden', time: '2 天前归档', snippet: '雨水桶放在后院东南角，先接屋面排水',
      keywords: '雨水 收集 花园 排水 后院',
      you: '雨水桶放在哪里比较合适？',
      sideHtml: '<p>雨水桶放在后院东南角，先接屋面排水。等确认社区许可后再决定要不要扩容。</p>',
    },
  ];
  const state = { filter: 'all', query: '', archivedOpen: false, readerId: null };
  let lastFocused = null;
  let lastFocusId = null;
  let toastTimer;
  const ui = {
    filters: $('#filters'), list: $('#inboxList'), count: $('#inboxCount'), search: $('#searchInput'),
    reader: $('#reader'), readerScrim: $('#readerScrim'), readerScroll: $('#readerScroll'), readerBottom: $('#readerBottom'),
    readerClose: $('#readerClose'), toast: $('#toast'), toastText: $('#toastText'),
  };

  function notify(text) {
    ui.toastText.textContent = text;
    ui.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove('is-visible'), 3200);
  }
  const activeRows = () => rows.filter((row) => !row.archived);
  const archivedRows = () => rows.filter((row) => row.archived);
  const findRow = (id) => rows.find((row) => row.id === id);
  function counts() {
    const active = activeRows();
    return {
      all: active.length,
      attention: active.filter((row) => row.status === 'attention').length,
      running: active.filter((row) => row.status === 'running').length,
      continue: active.filter((row) => row.group === 'continue').length,
      archived: archivedRows().length,
    };
  }
  function matchesQuery(row) {
    const query = state.query.trim().toLowerCase();
    return !query || `${row.title} ${row.source} ${row.snippet} ${row.keywords ?? ''}`.toLowerCase().includes(query);
  }
  function visibleRows() {
    if (state.filter === 'archived') return archivedRows().filter(matchesQuery);
    let active = activeRows().filter(matchesQuery);
    if (state.filter === 'attention') active = active.filter((row) => row.group === 'attention');
    if (state.filter === 'running') active = active.filter((row) => row.group === 'running');
    if (state.filter === 'continue') active = active.filter((row) => row.group === 'continue');
    return active;
  }
  function renderFilters() {
    const c = counts();
    const defs = [['all', '全部', c.all], ['attention', '需要你', c.attention], ['running', '进行中', c.running], ['continue', '可继续', c.continue], ['archived', '已归档', c.archived]];
    ui.filters.innerHTML = defs.map(([id, label, count]) => `<button class="filter-tab" type="button" role="tab" data-filter="${id}" aria-selected="${state.filter === id}">${label}<span class="tab-count">${count}</span></button>`).join('');
  }
  function groupHead(label, count, attention = false) {
    return `<div class="group-head"><span class="label">${attention ? '<span class="group-dot" aria-hidden="true"></span>' : ''}${label}</span><span class="group-count">${count}</span><span class="rule"></span></div>`;
  }
  function statusLabel(row) {
    if (row.status === 'attention') return '等待你决定';
    if (row.status === 'running') return '正在继续';
    if (row.status === 'fresh') return '可继续 · 新进展';
    if (row.status === 'generic') return '仍是默认标题';
    if (row.status === 'archived') return '已归档';
    return '可继续';
  }
  function tagsFor(row) {
    const tags = [];
    if (row.status === 'fresh') tags.push('<span class="tag fresh">新进展</span>');
    if (row.status === 'generic') tags.push('<span class="tag warn">仍是默认标题</span>');
    if (row.status === 'running' && row.id === 'research') tags.push('<span class="tag quiet">已打开</span>');
    return tags.join('');
  }
  function focusCard(row) {
    return `<article class="focus-card" data-open-id="${row.id}">
      <div class="focus-top">
        <div>
          <div class="focus-badge"><span class="group-dot" aria-hidden="true"></span>需要你处理</div>
          <h2 class="focus-title">${esc(row.title)}</h2>
        </div>
        <span class="focus-time">${esc(row.time)}</span>
      </div>
      <p class="focus-body">测试停在等你批准的一步。<span class="focus-code">npm run test:affected</span> 批准后我会继续运行并把结果写回清单。</p>
      <div class="focus-foot">
        <div class="focus-source">${icons.chat}<span class="source-name">来自 ${esc(row.source)}</span><span class="sep">·</span><span>6 项已确认，1 项等待批准</span></div>
        <button class="btn-cta" type="button" data-open-id="${row.id}">去处理 ${icons.arrow}</button>
      </div>
    </article>`;
  }
  function itemMark(row) {
    if (row.status === 'running') return '<span class="spinner" aria-hidden="true"></span>';
    if (row.status === 'fresh') return '<span class="mark-ring fresh" aria-hidden="true"></span>';
    if (row.status === 'archived') return `<span class="mark-archive" aria-hidden="true">${icons.archive}</span>`;
    return '<span class="mark-ring" aria-hidden="true"></span>';
  }
  function itemRow(row, archivedView = false) {
    const rescue = row.status === 'generic' ? `<button class="text-link" type="button" data-rename-id="${row.id}">${icons.sparkle}重新生成标题</button>` : '';
    const right = archivedView
      ? `<button class="restore-btn" type="button" data-restore-id="${row.id}">${icons.restore}恢复</button>`
      : `<span class="item-time">${esc(row.time)}</span>
         <div class="item-hover">
           <button type="button" data-rename-id="${row.id}" aria-label="重命名：${esc(row.title)}" title="重命名">${icons.pencil}</button>
         </div>`;
    return `<div class="item" role="button" tabindex="0" data-open-id="${row.id}" aria-label="${esc(row.title)}，${esc(row.snippet)}">
      <span class="item-mark" aria-hidden="true">${itemMark(row)}</span>
      <div class="item-body">
        <div class="item-title-row"><span class="item-title">${esc(row.title)}</span>${tagsFor(row)}</div>
        <p class="item-snippet">${esc(row.snippet)}</p>
        <div class="item-meta"><span>来自 <span class="source-name">${esc(row.source)}</span></span>${rescue ? `<span class="sep">·</span>${rescue}` : ''}</div>
      </div>
      ${right}
    </div>`;
  }
  function renderInbox() {
    renderFilters();
    const visible = visibleRows();
    const query = state.query.trim();
    let body = '';
    if (state.filter === 'archived') {
      if (visible.length === 0) body = emptyState();
      else body = `<section class="inbox-group archived" aria-label="已归档">${groupHead('已归档', visible.length)}${visible.map((row) => itemRow(row, true)).join('')}</section>`;
    } else {
      const attention = visible.filter((row) => row.group === 'attention');
      const running = visible.filter((row) => row.group === 'running');
      const continuation = visible.filter((row) => row.group === 'continue');
      if (attention.length > 0) {
        body += `<section class="inbox-group attention" aria-label="需要你处理">${groupHead('需要你处理', attention.length, true)}${attention.map(focusCard).join('')}</section>`;
      }
      if (running.length > 0) {
        body += `<section class="inbox-group" aria-label="还在进行">${groupHead('还在进行', running.length)}${running.map((row) => itemRow(row)).join('')}</section>`;
      }
      if (continuation.length > 0) {
        body += `<section class="inbox-group" aria-label="可以继续">${groupHead('可以继续', continuation.length)}${continuation.map((row) => itemRow(row)).join('')}</section>`;
      }
      if (attention.length + running.length + continuation.length === 0) body = emptyState();
      if (state.filter === 'all' && !query) {
        const archived = archivedRows();
        body += `<button class="archive-toggle" type="button" data-toggle-archived aria-expanded="${state.archivedOpen}">
          <span class="archive-label">${icons.archive}<span>已归档</span><span class="archive-count">${archived.length}</span></span>
          <span class="chevron" aria-hidden="true">${icons.chevron}</span>
        </button>`;
        if (state.archivedOpen) body += `<div class="archived-list">${archived.map((row) => itemRow(row, true)).join('')}</div>`;
      }
    }
    ui.list.innerHTML = body;
    const shown = state.filter === 'archived'
      ? (query ? visible.length : archivedRows().length)
      : visible.length + (state.filter === 'all' && state.archivedOpen && !query ? archivedRows().length : 0);
    ui.count.textContent = query ? `找到 ${visible.length} 条` : `共显示 ${shown} 条`;
  }
  function emptyState() {
    const hasQuery = state.query.trim().length > 0;
    return `<div class="empty-state"><strong>${hasQuery ? '没有找到匹配的侧聊' : '这里暂时没有侧聊'}</strong>${hasQuery ? '换个关键词，或清空搜索看看全部。' : '换个筛选，或从主对话里分叉一条新的侧聊。'}<br><button type="button" data-reset>${hasQuery ? '清空搜索' : '回到全部'}</button></div>`;
  }
  function readerStatusClass(row) {
    if (row.status === 'attention') return 'warning';
    if (row.status === 'running') return 'running';
    return '';
  }
  function renderReader() {
    const row = findRow(state.readerId);
    if (!row) return;
    ui.readerScroll.innerHTML = `
      <div class="reader-source">${icons.chat}<span>来自</span><span class="source-name">「${esc(row.source)}」</span></div>
      <h2 class="reader-title">${esc(row.title)}</h2>
      <div class="reader-meta"><span class="reader-status ${readerStatusClass(row)}"><span class="status-dot" aria-hidden="true"></span>${esc(statusLabel(row))}</span><span>${esc(row.time)}</span></div>
      <div class="reader-rule"></div>
      <div class="reader-thread">
        <div class="reader-you">${esc(row.you)}</div>
        <div class="reader-side">${row.sideHtml}</div>
      </div>
    `;
    if (row.archived) {
      ui.readerBottom.innerHTML = `<div class="reader-actions"><button class="btn-cta" type="button" data-reader-restore="${row.id}">${icons.restore}恢复到可继续</button><button class="reader-link" type="button" data-open-source>${icons.external}在来源会话中打开</button></div>`;
    } else {
      ui.readerBottom.innerHTML = `<div class="reader-input">继续追问这条侧聊…</div><div class="reader-actions"><button class="reader-link" type="button" data-open-source>${icons.external}在来源会话中打开</button><span style="margin-left:auto;color:#766e61;font-size:12px">原型 · 只读预览</span></div>`;
    }
  }
  function openReader(id) {
    const row = findRow(id);
    if (!row) return;
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    lastFocusId = document.activeElement instanceof Element
      ? document.activeElement.closest('[data-open-id]')?.getAttribute('data-open-id') ?? null
      : null;
    state.readerId = id;
    if (row.status === 'fresh') row.status = 'idle';
    renderInbox();
    renderReader();
    ui.readerScrim.hidden = false;
    ui.reader.classList.add('is-open');
    ui.reader.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => { ui.readerScroll.scrollTop = 0; ui.readerClose.focus({ preventScroll: true }); });
  }
  function closeReader() {
    if (state.readerId === null) return;
    state.readerId = null;
    ui.reader.classList.remove('is-open');
    ui.reader.setAttribute('aria-hidden', 'true');
    ui.readerScrim.hidden = true;
    const returnScope = lastFocusId === null ? null : ui.list.querySelector(`[data-open-id="${lastFocusId}"]`);
    const focusTarget = returnScope?.matches('button, [href], input, [tabindex]')
      ? returnScope
      : returnScope?.querySelector('button, [href], input, [tabindex]') ?? null;
    if (focusTarget instanceof HTMLElement) focusTarget.focus({ preventScroll: true });
    else if (lastFocused?.isConnected) lastFocused.focus({ preventScroll: true });
    lastFocused = null;
    lastFocusId = null;
  }
  function restoreRow(id) {
    const row = findRow(id);
    if (!row || !row.archived) return;
    row.archived = false;
    row.group = 'continue';
    row.status = 'idle';
    row.time = '刚刚恢复';
    row.snippet = '已恢复，可以继续上一次的对话';
    renderInbox();
    if (state.readerId === id) renderReader();
    notify(`已恢复「${row.title}」到可继续`);
  }
  function regenerateTitle(id) {
    const row = findRow(id);
    if (!row || row.status !== 'generic') return;
    const trigger = ui.list.querySelector(`[data-rename-id="${id}"]`);
    if (trigger) { trigger.disabled = true; trigger.textContent = '正在生成…'; }
    setTimeout(() => {
      row.title = '设置页提醒的触发条件';
      row.status = 'idle';
      row.snippet = '已根据首条消息生成标题';
      row.time = '刚刚';
      renderInbox();
      if (state.readerId === id) renderReader();
      notify('已根据首条消息生成标题');
    }, 560);
  }
  function resetView() {
    state.query = '';
    ui.search.value = '';
    state.filter = 'all';
    renderInbox();
  }

  ui.filters.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-filter]');
    if (!tab) return;
    state.filter = tab.dataset.filter;
    renderInbox();
  });
  ui.search.addEventListener('input', () => { state.query = ui.search.value; renderInbox(); });
  ui.search.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.query) { event.stopPropagation(); state.query = ''; ui.search.value = ''; renderInbox(); }
  });
  ui.list.addEventListener('click', (event) => {
    const rename = event.target.closest('[data-rename-id]');
    if (rename) { event.stopPropagation(); regenerateTitle(rename.dataset.renameId); return; }
    const restore = event.target.closest('[data-restore-id]');
    if (restore) { event.stopPropagation(); restoreRow(restore.dataset.restoreId); return; }
    if (event.target.closest('[data-toggle-archived]')) { state.archivedOpen = !state.archivedOpen; renderInbox(); return; }
    if (event.target.closest('[data-reset]')) { resetView(); return; }
    const open = event.target.closest('[data-open-id]');
    if (open) openReader(open.dataset.openId);
  });
  ui.list.addEventListener('keydown', (event) => {
    const item = event.target.closest('.item[data-open-id]');
    if (!item || event.target.closest('button')) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    openReader(item.dataset.openId);
  });
  ui.readerClose.addEventListener('click', closeReader);
  ui.readerScrim.addEventListener('click', closeReader);
  ui.readerBottom.addEventListener('click', (event) => {
    const restore = event.target.closest('[data-reader-restore]');
    if (restore) { restoreRow(restore.dataset.readerRestore); return; }
    if (event.target.closest('[data-open-source]')) {
      const row = findRow(state.readerId);
      if (row) notify(`原型：将在「${row.source}」的右侧栏中打开这条侧聊`);
    }
  });
  document.addEventListener('keydown', (event) => {
    const find = (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'f';
    if (find) {
      event.preventDefault();
      if (state.readerId !== null) closeReader();
      ui.search.focus();
      ui.search.select();
      return;
    }
    if (event.key === 'Escape' && state.readerId !== null) {
      event.preventDefault();
      closeReader();
    }
  });

  renderInbox();
})();
