export function installConversationExport({ adapter, ui }) {

  const SCRIPT_ID = 'grok-conversation-exporter';
  const ITEM_ATTR = 'data-grok-export-item';
  const SUBMENU_ID = `${SCRIPT_ID}-submenu`;
  const AUTO_PARAM = 'grok-export';

  const formats = [
    { id: 'md', label: 'Markdown', ext: 'md', hint: '适合笔记与二次编辑' },
    { id: 'html', label: 'HTML 网页', ext: 'html', hint: '保留排版和可点击链接' },
    { id: 'json', label: 'JSON 数据', ext: 'json', hint: '适合程序处理和备份' },
    { id: 'txt', label: '纯文本', ext: 'txt', hint: '兼容性最好' },
    { id: 'pdf', label: '打印 / PDF', ext: 'pdf', hint: '在打印窗口中另存为 PDF' },
  ];

  let activeSubmenu = null;
  let submenuCloseTimer = null;

  injectStyles();
  installMenuObserver();
  installGlobalCloser();
  handleAutomaticExport();

  function injectStyles() {
    if (document.getElementById(`${SCRIPT_ID}-style`)) return;
    const style = document.createElement('style');
    style.id = `${SCRIPT_ID}-style`;
    style.textContent = `
      #${SUBMENU_ID} {
        position: fixed;
        z-index: 2147483647;
        pointer-events: auto;
        box-sizing: border-box;
        width: 192px;
        min-width: 192px;
        padding: 4px;
        border: 1px solid var(--border-l1, oklch(11.57% 0 none / .06));
        border-radius: 16px;
        color: inherit;
        background: hsl(var(--surface-elevated, 0 0% 99%));
        box-shadow:
          0 4px 6px -1px rgba(0,0,0,.05),
          0 2px 4px -2px rgba(0,0,0,.05);
        font: 14px/1.35 ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
          "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
        animation: ${SCRIPT_ID}-in .12s ease-out;
      }
      #${SUBMENU_ID} .grok-export-format {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        height: 33px;
        padding: 6px 8px;
        border: 0;
        border-radius: 12px;
        color: inherit;
        background: transparent;
        text-align: left;
        cursor: pointer;
      }
      #${SUBMENU_ID} .grok-export-format:hover,
      #${SUBMENU_ID} .grok-export-format:focus-visible {
        background: var(--button-ghost-hover, oklch(11.57% 0 none / .04));
        outline: none;
      }
      #${SUBMENU_ID} .grok-export-format:active {
        background: var(--button-ghost-active, oklch(11.57% 0 none / .08));
      }
      [${ITEM_ATTR}]:hover,
      [${ITEM_ATTR}]:focus-visible,
      [${ITEM_ATTR}][data-export-open="true"] {
        background-color: var(
          --button-ghost-hover,
          oklch(11.57% 0 none / .04)
        ) !important;
      }
      #${SUBMENU_ID} .grok-export-format-icon {
        display: grid;
        place-items: center;
        width: 20px;
        height: 20px;
        flex: 0 0 20px;
        border-radius: 6px;
        background: var(--button-ghost-hover, oklch(11.57% 0 none / .04));
        font-size: 8px;
        font-weight: 700;
        letter-spacing: -.02em;
      }
      #${SUBMENU_ID} .grok-export-format-copy {
        min-width: 0;
        flex: 1;
      }
      #${SUBMENU_ID} .grok-export-format-title {
        display: block;
        font-size: 14px;
        line-height: 21px;
        font-weight: 400;
      }
      #${SUBMENU_ID} .grok-export-format-hint {
        display: none;
        margin-top: 0;
        opacity: .55;
        font-size: 10px;
        line-height: 14px;
      }
      @keyframes ${SCRIPT_ID}-in {
        from { opacity: 0; transform: translateX(-4px) scale(.98); }
        to { opacity: 1; transform: translateX(0) scale(1); }
      }
    `;
    document.documentElement.appendChild(style);
  }

  function installMenuObserver() {
    const observer = new MutationObserver(() => {
      if (
        activeSubmenu &&
        (!activeSubmenu.sourceItem.isConnected ||
          activeSubmenu.sourceMenu.getAttribute('data-state') !== 'open')
      ) {
        closeSubmenu();
      }
      document
        .querySelectorAll(`${adapter.selectors.menu}[data-state="open"]`)
        .forEach(injectExportItem);

    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-state'],
    });

    document
      .querySelectorAll(`${adapter.selectors.menu}[data-state="open"]`)
      .forEach(injectExportItem);
  }

  function installGlobalCloser() {
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (!activeSubmenu) return;
        if (
          activeSubmenu.element.contains(event.target) ||
          activeSubmenu.sourceItem.contains(event.target)
        ) {
          return;
        }
        closeSubmenu();
      },
      true
    );

    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape') closeSubmenu();
      },
      true
    );

    window.addEventListener('resize', closeSubmenu);
  }

  function injectExportItem(menu) {
    if (menu.querySelector(`[${ITEM_ATTR}]`)) return;

    const target = adapter.conversationTargetFromMenu(menu);
    if (!target?.url || !adapter.isConversationUrl(target.url)) return;

    const templateItem = menu.querySelector(adapter.selectors.menuItem);
    if (!templateItem) return;

    const item = templateItem.cloneNode(false);
    item.setAttribute(ITEM_ATTR, '');
    item.setAttribute('tabindex', '-1');
    item.removeAttribute('id');
    item.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
           xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 18v2h14v-2"
              stroke="currentColor" stroke-width="2" stroke-linecap="round"
              stroke-linejoin="round"/>
      </svg>
      <span style="flex:1">导出对话</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
           xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="m9 18 6-6-6-6" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;

    const stopRadix = (event) => {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    };

    item.addEventListener('pointerdown', stopRadix);
    item.addEventListener('click', (event) => {
      stopRadix(event);
      toggleSubmenu(item, menu, target);
    });
    item.addEventListener('mouseenter', () => {
      clearTimeout(submenuCloseTimer);
      openSubmenu(item, menu, target);
    });
    menu.addEventListener('mouseleave', scheduleSubmenuClose);
    menu.addEventListener('pointerover', (event) => {
      const hoveredItem = event.target.closest(adapter.selectors.menuItem);
      if (
        hoveredItem &&
        hoveredItem !== item &&
        menu.contains(hoveredItem) &&
        activeSubmenu?.sourceItem === item
      ) {
        closeSubmenu();
      }
    });
    item.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowRight') {
        stopRadix(event);
        openSubmenu(item, menu, target, true);
      }
    });

    menu.appendChild(item);
  }

  function toggleSubmenu(item, menu, target) {
    if (activeSubmenu?.sourceItem === item) {
      closeSubmenu();
    } else {
      openSubmenu(item, menu, target, true);
    }
  }

  function openSubmenu(item, menu, target, focusFirst = false) {
    clearTimeout(submenuCloseTimer);
    if (activeSubmenu?.sourceItem === item) return;
    closeSubmenu();

    const submenu = document.createElement('div');
    submenu.id = SUBMENU_ID;
    submenu.setAttribute('role', 'menu');
    submenu.setAttribute('aria-label', '导出格式');

    for (const format of formats) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'grok-export-format';
      button.dataset.format = format.id;
      button.title = format.hint;
      button.setAttribute('role', 'menuitem');
      button.innerHTML = `
        <span class="grok-export-format-icon">${escapeHtml(format.ext.toUpperCase())}</span>
        <span class="grok-export-format-copy">
          <span class="grok-export-format-title">${escapeHtml(format.label)}</span>
          <span class="grok-export-format-hint">${escapeHtml(format.hint)}</span>
        </span>
      `;
      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        exportTarget(target, format.id);
        closeSubmenu();
      });
      submenu.appendChild(button);
    }

    submenu.addEventListener('mouseenter', () => clearTimeout(submenuCloseTimer));
    submenu.addEventListener('mouseleave', closeSubmenu);
    document.body.appendChild(submenu);
    positionSubmenu(submenu, item);
    item.setAttribute('data-export-open', 'true');

    activeSubmenu = {
      element: submenu,
      sourceItem: item,
      sourceMenu: menu,
    };

    if (focusFirst) submenu.querySelector('button')?.focus();
  }

  function positionSubmenu(submenu, item) {
    const itemRect = item.getBoundingClientRect();
    const submenuRect = submenu.getBoundingClientRect();
    const gap = 6;
    let left = itemRect.right + gap;
    let top = itemRect.top;

    if (left + submenuRect.width > window.innerWidth - 8) {
      left = itemRect.left - submenuRect.width - gap;
    }
    if (top + submenuRect.height > window.innerHeight - 8) {
      top = window.innerHeight - submenuRect.height - 8;
    }

    submenu.style.left = `${Math.max(8, left)}px`;
    submenu.style.top = `${Math.max(8, top)}px`;
  }

  function scheduleSubmenuClose() {
    clearTimeout(submenuCloseTimer);
    submenuCloseTimer = setTimeout(closeSubmenu, 360);
  }

  function closeSubmenu() {
    clearTimeout(submenuCloseTimer);
    activeSubmenu?.sourceItem?.removeAttribute('data-export-open');
    activeSubmenu?.element?.remove();
    activeSubmenu = null;
  }

  async function exportTarget(target, format) {
    localStorage.setItem(`${SCRIPT_ID}:last-format`, format);

    const targetUrl = new URL(target.url, location.origin);
    const isCurrent = targetUrl.pathname === location.pathname;

    if (!isCurrent) {
      targetUrl.hash = new URLSearchParams({
        [AUTO_PARAM]: format,
        close: format === 'pdf' ? '0' : '1',
      }).toString();
      const opened = window.open(targetUrl.href, '_blank');
      if (!opened) {
        showToast('浏览器阻止了新标签页，请允许 grok.com 打开弹出式窗口后重试。', 5500);
      } else {
        opened.opener = null;
        showToast(`正在新标签页加载并导出“${target.title}”…`);
      }
      return;
    }

    try {
      showToast('正在整理对话…');
      await waitForConversationReady();
      const data = await collectConversation(document, target);
      await writeExport(data, format, false);
    } catch (error) {
      console.error(`[${SCRIPT_ID}]`, error);
      showToast(`导出失败：${error.message || error}`, 6000);
    }
  }

  async function handleAutomaticExport() {
    const params = new URLSearchParams(location.hash.slice(1));
    const format = params.get(AUTO_PARAM);
    if (!formats.some((item) => item.id === format)) return;

    const cleanUrl = `${location.pathname}${location.search}`;
    history.replaceState(history.state, '', cleanUrl);

    try {
      showToast('正在等待对话加载并准备导出…', 30000);
      await waitForConversationReady();
      const data = await collectConversation(document, {
        url: location.href,
        title: adapter.titleFromDocument(document),
      });
      await writeExport(data, format, true);

      if (params.get('close') === '1') {
        showToast('导出完成，此标签页将自动关闭。');
        setTimeout(() => window.close(), 1100);
      }
    } catch (error) {
      console.error(`[${SCRIPT_ID}]`, error);
      showToast(`自动导出失败：${error.message || error}`, 8000);
    }
  }

  function waitForConversationReady(timeoutMs = 45000) {
    return new Promise((resolve, reject) => {
      const started = Date.now();
      let lastSignature = '';
      let stableTicks = 0;

      const check = () => {
        const nodes = adapter.getVisibleMessageNodes(document);
        const signature = nodes
          .map((node) => `${node.dataset.testid}:${node.textContent.length}`)
          .join('|');

        if (nodes.length >= 1 && signature === lastSignature) {
          stableTicks += 1;
        } else {
          stableTicks = 0;
          lastSignature = signature;
        }

        if (nodes.length >= 1 && stableTicks >= 3) {
          resolve();
          return;
        }
        if (Date.now() - started >= timeoutMs) {
          reject(new Error('等待对话加载超时'));
          return;
        }
        setTimeout(check, 500);
      };

      check();
    });
  }

  async function collectConversation(doc, target = {}) {
    const nodes = adapter.getVisibleMessageNodes(doc);
    if (!nodes.length) throw new Error('未找到可导出的对话消息');

    const messages = nodes.map((node) => {
      const role = adapter.getMessageRole(node);
      const contentRoot = adapter.getMessageContentRoot(node);
      return {
        role,
        text: cleanPlainText(contentRoot.innerText || contentRoot.textContent || ''),
        markdown: domToMarkdown(contentRoot),
        html: sanitizeRichHtml(contentRoot),
      };
    });

    return {
      title: target.title || adapter.titleFromDocument(doc),
      url: stripExportHash(target.url || doc.location?.href || location.href),
      exportedAt: new Date().toISOString(),
      messageCount: messages.length,
      messages,
    };
  }

  async function writeExport(data, format, automaticTab) {
    const baseName = sanitizeFileName(data.title || 'Grok 对话');

    if (format === 'pdf') {
      openPrintableDocument(data, automaticTab);
      return;
    }

    let content;
    let mime;
    let extension;

    switch (format) {
      case 'md':
        content = `\uFEFF${buildMarkdown(data)}`;
        mime = 'text/markdown;charset=utf-8';
        extension = 'md';
        break;
      case 'html':
        content = buildHtmlDocument(data, false);
        mime = 'text/html;charset=utf-8';
        extension = 'html';
        break;
      case 'json':
        content = JSON.stringify(data, null, 2);
        mime = 'application/json;charset=utf-8';
        extension = 'json';
        break;
      case 'txt':
        content = `\uFEFF${buildPlainText(data)}`;
        mime = 'text/plain;charset=utf-8';
        extension = 'txt';
        break;
      default:
        throw new Error(`不支持的格式：${format}`);
    }

    downloadBlob(content, mime, `${baseName}.${extension}`);
    showToast(`已导出 ${extension.toUpperCase()}：${baseName}.${extension}`);
  }

  function buildMarkdown(data) {
    const lines = [
      `# ${data.title}`,
      '',
      `> 来源：[Grok 对话](${data.url})`,
      `> 导出时间：${formatDate(data.exportedAt)}`,
      `> 消息数：${data.messageCount}`,
      '',
    ];

    data.messages.forEach((message) => {
      lines.push(
        message.role === 'user' ? '## 👤 用户' : '## 🤖 Grok',
        '',
        message.markdown.trim(),
        ''
      );
    });

    return `${lines.join('\n').trim()}\n`;
  }

  function buildPlainText(data) {
    const lines = [
      data.title,
      `来源：${data.url}`,
      `导出时间：${formatDate(data.exportedAt)}`,
      `消息数：${data.messageCount}`,
      '',
      '='.repeat(64),
      '',
    ];

    data.messages.forEach((message) => {
      lines.push(
        message.role === 'user' ? '【用户】' : '【Grok】',
        message.text,
        '',
        '-'.repeat(64),
        ''
      );
    });

    return `${lines.join('\n').trim()}\n`;
  }

  function buildHtmlDocument(data, autoPrint) {
    const messages = data.messages
      .map(
        (message) => `
          <article class="message ${message.role}">
            <div class="role">${message.role === 'user' ? '用户' : 'Grok'}</div>
            <div class="content">${message.html}</div>
          </article>`
      )
      .join('\n');

    return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(data.title)}</title>
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: #202124;
      background: #f5f6f8;
      font: 16px/1.72 ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
        "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    main { width: min(860px, calc(100% - 32px)); margin: 42px auto 80px; }
    header { margin-bottom: 30px; }
    h1 { margin: 0 0 12px; font-size: clamp(28px, 5vw, 42px); line-height: 1.2; }
    .meta { color: #6b7280; font-size: 13px; }
    .meta a { color: inherit; }
    .message {
      margin: 18px 0;
      padding: 22px 24px;
      border: 1px solid #e1e4e8;
      border-radius: 18px;
      background: #fff;
      box-shadow: 0 3px 12px rgba(0,0,0,.035);
      break-inside: avoid;
    }
    .message.user { margin-left: 13%; background: #edf3ff; border-color: #d8e4fb; }
    .role {
      margin-bottom: 10px;
      color: #6b7280;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: .08em;
      text-transform: uppercase;
    }
    .content > :first-child { margin-top: 0; }
    .content > :last-child { margin-bottom: 0; }
    h1, h2, h3, h4, h5, h6 { line-height: 1.35; }
    h2 { font-size: 1.45em; } h3 { font-size: 1.2em; }
    a { color: #185abc; text-underline-offset: 2px; }
    img { max-width: 100%; height: auto; border-radius: 10px; }
    pre {
      overflow-x: auto;
      padding: 14px 16px;
      border-radius: 10px;
      color: #e5e7eb;
      background: #17191c;
      font: 13px/1.55 ui-monospace, SFMono-Regular, Consolas, monospace;
    }
    code {
      padding: .12em .32em;
      border-radius: 5px;
      background: #eef0f3;
      font: .9em ui-monospace, SFMono-Regular, Consolas, monospace;
    }
    pre code { padding: 0; background: transparent; }
    blockquote {
      margin-left: 0;
      padding-left: 1em;
      border-left: 3px solid #c7cbd1;
      color: #5f6368;
    }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 8px 10px; border: 1px solid #d9dde3; text-align: left; }
    th { background: #f1f3f5; }
    @media (prefers-color-scheme: dark) {
      body { color: #e6e7e9; background: #111315; }
      .message { background: #1b1e21; border-color: #30343a; }
      .message.user { background: #172237; border-color: #2a3b58; }
      code { background: #292d31; }
      th { background: #24282c; }
      th, td { border-color: #3a3f45; }
      a { color: #8ab4f8; }
    }
    @media print {
      :root { color-scheme: light; }
      body { color: #111; background: #fff; font-size: 11pt; }
      main { width: 100%; margin: 0; }
      header { margin-bottom: 18pt; }
      .message, .message.user {
        margin: 10pt 0;
        padding: 12pt;
        border-color: #ddd;
        background: #fff;
        box-shadow: none;
      }
      a { color: inherit; word-break: break-all; }
      pre { white-space: pre-wrap; word-break: break-word; }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>${escapeHtml(data.title)}</h1>
      <div class="meta">
        <a href="${escapeHtml(data.url)}">Grok 原对话</a>
        · ${escapeHtml(formatDate(data.exportedAt))}
        · ${data.messageCount} 条消息
      </div>
    </header>
    ${messages}
  </main>
  ${
    autoPrint
      ? '<script>addEventListener("load",()=>setTimeout(()=>print(),350));<\/script>'
      : ''
  }
</body>
</html>`;
  }

  function openPrintableDocument(data, reuseCurrentTab) {
    const html = buildHtmlDocument(data, true);

    if (reuseCurrentTab) {
      document.open();
      document.write(html);
      document.close();
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      downloadBlob(
        buildHtmlDocument(data, false),
        'text/html;charset=utf-8',
        `${sanitizeFileName(data.title)}-打印版.html`
      );
      showToast('打印窗口被拦截，已改为下载打印版 HTML。', 6000);
      return;
    }

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  }

  function downloadBlob(content, type, filename) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function sanitizeRichHtml(root) {
    const clone = root.cloneNode(true);
    clone
      .querySelectorAll(
        'script, style, noscript, iframe, object, embed, form, button, input, textarea, select, svg'
      )
      .forEach((node) => node.remove());

    [clone, ...clone.querySelectorAll('*')].forEach((node) => {
      if (!(node instanceof Element)) return;
      for (const attr of Array.from(node.attributes)) {
        const name = attr.name.toLowerCase();
        const allowed = [
          'href',
          'src',
          'alt',
          'title',
          'colspan',
          'rowspan',
          'start',
          'reversed',
        ].includes(name);
        if (!allowed) node.removeAttribute(attr.name);
      }

      if (node.hasAttribute('href')) {
        node.setAttribute('href', safeAbsoluteUrl(node.getAttribute('href')));
      }
      if (node.hasAttribute('src')) {
        node.setAttribute('src', safeAbsoluteUrl(node.getAttribute('src')));
      }
    });

    return clone.innerHTML.trim();
  }

  function domToMarkdown(root) {
    const renderChildren = (node, context = {}) =>
      Array.from(node.childNodes)
        .map((child) => renderNode(child, context))
        .join('');

    const renderNode = (node, context = {}) => {
      if (node.nodeType === Node.TEXT_NODE) {
        return node.nodeValue.replace(/\u00a0/g, ' ');
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return '';

      const tag = node.tagName.toLowerCase();
      if (['script', 'style', 'noscript', 'button', 'svg', 'form'].includes(tag)) {
        return '';
      }

      if (tag === 'br') return '\n';
      if (/^h[1-6]$/.test(tag)) {
        return `\n\n${'#'.repeat(Number(tag[1]))} ${cleanInline(renderChildren(node))}\n\n`;
      }
      if (tag === 'p') return `\n\n${renderChildren(node)}\n\n`;
      if (tag === 'strong' || tag === 'b') {
        const content = renderChildren(node);
        return content.trim() ? `**${content.trim()}**` : '';
      }
      if (tag === 'em' || tag === 'i') {
        const content = renderChildren(node);
        return content.trim() ? `*${content.trim()}*` : '';
      }
      if (tag === 'del' || tag === 's') return `~~${renderChildren(node).trim()}~~`;
      if (tag === 'code' && node.parentElement?.tagName.toLowerCase() !== 'pre') {
        const content = node.textContent || '';
        const fence = content.includes('`') ? '``' : '`';
        return `${fence}${content}${fence}`;
      }
      if (tag === 'pre') {
        const code = node.querySelector('code');
        const content = (code?.textContent || node.textContent || '').replace(/\n$/, '');
        const languageMatch = String(code?.className || '').match(
          /(?:language-|lang-)([\w+-]+)/
        );
        const longestTicks = Math.max(
          3,
          ...Array.from(content.matchAll(/`+/g), (match) => match[0].length + 1)
        );
        const fence = '`'.repeat(longestTicks);
        return `\n\n${fence}${languageMatch?.[1] || ''}\n${content}\n${fence}\n\n`;
      }
      if (tag === 'a') {
        const label = cleanInline(renderChildren(node)) || node.getAttribute('href') || '';
        const href = safeAbsoluteUrl(node.getAttribute('href') || '');
        return href ? `[${label}](${href})` : label;
      }
      if (tag === 'img') {
        const src = safeAbsoluteUrl(node.getAttribute('src') || '');
        return src ? `![${node.getAttribute('alt') || ''}](${src})` : '';
      }
      if (tag === 'blockquote') {
        const content = normalizeMarkdown(renderChildren(node)).trim();
        return `\n\n${content
          .split('\n')
          .map((line) => `> ${line}`)
          .join('\n')}\n\n`;
      }
      if (tag === 'hr') return '\n\n---\n\n';
      if (tag === 'ul' || tag === 'ol') return renderList(node, tag === 'ol', context);
      if (tag === 'li') return renderChildren(node, context);
      if (tag === 'table') return renderTable(node);
      if (tag === 'sup') return `<sup>${renderChildren(node)}</sup>`;
      if (tag === 'sub') return `<sub>${renderChildren(node)}</sub>`;
      if (tag === 'details') {
        const summary = node.querySelector(':scope > summary');
        const summaryText = summary ? cleanInline(summary.textContent) : '详情';
        const body = Array.from(node.childNodes)
          .filter((child) => child !== summary)
          .map((child) => renderNode(child, context))
          .join('');
        return `\n\n**${summaryText}**\n\n${body}\n\n`;
      }
      if (tag === 'summary') return '';

      return renderChildren(node, context);
    };

    const renderList = (list, ordered, context = {}) => {
      const depth = context.listDepth || 0;
      const start = Number(list.getAttribute('start')) || 1;
      const items = Array.from(list.children).filter(
        (child) => child.tagName.toLowerCase() === 'li'
      );

      const lines = items.map((item, index) => {
        const marker = ordered ? `${start + index}. ` : '- ';
        const childParts = Array.from(item.childNodes);
        const nestedLists = childParts.filter(
          (child) =>
            child.nodeType === Node.ELEMENT_NODE &&
            ['ul', 'ol'].includes(child.tagName.toLowerCase())
        );
        const main = childParts
          .filter((child) => !nestedLists.includes(child))
          .map((child) => renderNode(child, { ...context, listDepth: depth + 1 }))
          .join('');
        const mainLines = normalizeMarkdown(main).trim().split('\n');
        let result = `${'  '.repeat(depth)}${marker}${mainLines[0] || ''}`;
        if (mainLines.length > 1) {
          result += `\n${mainLines
            .slice(1)
            .map((line) => `${'  '.repeat(depth + 1)}${line}`)
            .join('\n')}`;
        }
        for (const nested of nestedLists) {
          result += `\n${renderList(
            nested,
            nested.tagName.toLowerCase() === 'ol',
            { ...context, listDepth: depth + 1 }
          ).trimEnd()}`;
        }
        return result;
      });

      return `\n${lines.join('\n')}\n`;
    };

    const renderTable = (table) => {
      const rows = Array.from(table.querySelectorAll('tr')).map((row) =>
        Array.from(row.querySelectorAll(':scope > th, :scope > td')).map((cell) =>
          cleanInline(cell.textContent).replace(/\|/g, '\\|')
        )
      );
      if (!rows.length) return '';
      const width = Math.max(...rows.map((row) => row.length));
      rows.forEach((row) => {
        while (row.length < width) row.push('');
      });
      const header = rows[0];
      const body = rows.slice(1);
      return `\n\n| ${header.join(' | ')} |\n| ${header
        .map(() => '---')
        .join(' | ')} |${
        body.length ? `\n${body.map((row) => `| ${row.join(' | ')} |`).join('\n')}` : ''
      }\n\n`;
    };

    return normalizeMarkdown(renderChildren(root)).trim();
  }

  function normalizeMarkdown(value) {
    return value
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n');
  }

  function cleanInline(value) {
    return String(value || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function cleanPlainText(value) {
    return String(value || '')
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function safeAbsoluteUrl(value) {
    if (!value) return '';
    try {
      const url = new URL(value, location.origin);
      if (url.protocol === 'data:') {
        return /^data:image\//i.test(value) ? value : '';
      }
      if (!['http:', 'https:'].includes(url.protocol)) return '';
      return url.href;
    } catch {
      return '';
    }
  }

  function stripExportHash(value) {
    try {
      const url = new URL(value, location.href);
      url.hash = '';
      return url.href;
    } catch {
      return value;
    }
  }

  function sanitizeFileName(value) {
    const cleaned = String(value || 'Grok 对话')
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
      .replace(/[. ]+$/g, '')
      .trim()
      .slice(0, 100);
    return cleaned || 'Grok 对话';
  }

  function formatDate(value) {
    try {
      return new Intl.DateTimeFormat('zh-CN', {
        dateStyle: 'medium',
        timeStyle: 'medium',
      }).format(new Date(value));
    } catch {
      return value;
    }
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, duration = 3200) {
    ui.toast(message, { duration });
  }
}
