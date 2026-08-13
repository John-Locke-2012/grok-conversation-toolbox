(() => {
  'use strict';

  const __grokApi = (() => {
    class GrokApiError extends Error {
      constructor(status, message) {
        super(message || `HTTP ${status}`);
        this.name = 'GrokApiError';
        this.status = status;
      }
    }

    function createGrokApiAdapter() {
      return Object.freeze({
        cloneConversation(conversationId) {
          return request(
            `/rest/app-chat/conversations/${encodeURIComponent(conversationId)}/clone`,
            { method: 'POST', body: {} },
          );
        },

        cloneShareLink(shareId) {
          return request(
            `/rest/app-chat/share_links/${encodeURIComponent(shareId)}/clone`,
            { method: 'POST', body: {} },
          );
        },

        createShare(conversationId, responseId) {
          return request(
            `/rest/app-chat/conversations/${encodeURIComponent(conversationId)}/share`,
            {
              method: 'POST',
              body: {
                responseId,
                teamMembersToShare: [],
                shareWithTeamMembers: false,
                sharePublicly: true,
                allowIndexing: false,
                targetTeamIds: [],
                shareWithOrg: false,
              },
            },
          );
        },

        deleteShareLink(shareLinkId) {
          return request(
            `/rest/app-chat/share_links/${encodeURIComponent(shareLinkId)}`,
            { method: 'DELETE' },
          );
        },

        getConversation(conversationId) {
          return request(
            `/rest/app-chat/conversations_v2/${encodeURIComponent(conversationId)}`,
          );
        },

        getConversationSharing(conversationId, responseId) {
          const query = new URLSearchParams({ responseId });
          return request(
            `/rest/app-chat/conversations/${encodeURIComponent(conversationId)}/sharing?${query}`,
          );
        },

        listConversations({ pageSize = 100, pageToken, searchQuery = '' } = {}) {
          const query = new URLSearchParams({
            pageSize: String(pageSize),
            searchQuery,
          });
          if (pageToken) query.set('pageToken', pageToken);
          return request(`/rest/app-chat/conversations?${query}`);
        },

        renameConversation(conversationId, title) {
          return request(
            `/rest/app-chat/conversations/${encodeURIComponent(conversationId)}`,
            { method: 'PUT', body: { title } },
          );
        },
      });
    }

    async function request(path, options = {}) {
      const method = options.method || 'GET';
      const headers = new Headers(options.headers || {});
      headers.set('Accept', 'application/json');

      const init = {
        method,
        headers,
        credentials: 'include',
        cache: 'no-store',
      };

      if (Object.prototype.hasOwnProperty.call(options, 'body')) {
        headers.set('Content-Type', 'application/json');
        init.body = JSON.stringify(options.body);
      }

      const response = await fetch(new URL(path, location.origin), init);
      const text = await response.text();
      let data = null;

      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = { rawText: text };
        }
      }

      if (!response.ok) {
        const message =
          data?.error?.message ||
          data?.message ||
          data?.errorMessage?.message ||
          data?.rawText ||
          response.statusText;
        throw new GrokApiError(response.status, message);
      }

      return data;
    }

    return { GrokApiError, createGrokApiAdapter };
  })();

  const __grokWeb = (() => {
    const grokSelectors = Object.freeze({
      conversationLink: 'a[href^="/c/"]',
      menu: '[role="menu"]',
      menuItem: '[role="menuitem"]',
      message:
        'main [data-testid="user-message"], main [data-testid="assistant-message"]',
      responseRow: '[id^="response-"]',
      responseActionBar: '.action-buttons',
      responseMarkdown: '.response-content-markdown',
    });

    const RESPONSE_MENU_MARKERS = Object.freeze([
      '报告问题',
      '导出到 pdf',
      '朗读',
      'report issue',
      'export to pdf',
      'export as pdf',
      'read aloud',
    ]);

    function createGrokWebAdapter() {
      return Object.freeze({
        selectors: grokSelectors,
        conversationIdFromLocation,
        conversationTargetFromMenu,
        getMessageContentRoot,
        getMessageRole,
        getResponseId,
        getVisibleMessageNodes,
        getVisibleResponseIds,
        isConversationUrl,
        isResponseMenu,
        titleFromDocument,
      });
    }

    function conversationIdFromLocation() {
      return conversationIdFromPath(location.pathname);
    }

    function conversationIdFromPath(pathname) {
      const match = pathname.match(/(?:^|\/)c\/([^/?#]+)/);
      return match ? decodeURIComponent(match[1]) : null;
    }

    function conversationTargetFromMenu(menu) {
      const triggerId = menu.getAttribute('aria-labelledby');
      const trigger = triggerId ? document.getElementById(triggerId) : null;
      const link = trigger?.closest(grokSelectors.conversationLink);
      return link ? conversationTargetFromLink(link) : null;
    }

    function conversationTargetFromLink(link) {
      if (!link) return null;
      const titleNode = Array.from(link.children).find(
        (node) => node.tagName === 'SPAN' && node.textContent.trim(),
      );
      return {
        url: new URL(link.getAttribute('href'), location.origin).href,
        title: (titleNode?.textContent || link.textContent || 'Grok conversation').trim(),
      };
    }

    function isConversationUrl(
      value,
      origin = globalThis.location?.origin || 'https://grok.com',
    ) {
      try {
        return new URL(value, origin).pathname.startsWith('/c/');
      } catch {
        return false;
      }
    }

    function getResponseId(row) {
      const id = row?.id || '';
      return id.startsWith('response-') ? id.slice('response-'.length) : null;
    }

    function getVisibleResponseIds(doc = document) {
      return [...doc.querySelectorAll(grokSelectors.responseRow)]
        .map(getResponseId)
        .filter(Boolean);
    }

    function getVisibleMessageNodes(doc = document) {
      const view = doc.defaultView;
      return [...doc.querySelectorAll(grokSelectors.message)].filter((node) => {
        if (node.closest('[hidden], [aria-hidden="true"]')) return false;
        const style = view?.getComputedStyle(node);
        if (style && (style.display === 'none' || style.visibility === 'hidden')) {
          return false;
        }
        return node.getClientRects().length > 0;
      });
    }

    function getMessageContentRoot(node) {
      return node.querySelector(grokSelectors.responseMarkdown) || node;
    }

    function getMessageRole(node) {
      return node.getAttribute('data-testid') === 'user-message'
        ? 'user'
        : 'assistant';
    }

    function isResponseMenu(menu) {
      const menuText = (menu.textContent || '').toLowerCase();
      return RESPONSE_MENU_MARKERS.some((marker) => menuText.includes(marker));
    }

    function titleFromDocument(doc = document) {
      const pathname = doc.location?.pathname || location.pathname;
      const selectedLink = [...doc.querySelectorAll(grokSelectors.conversationLink)].find(
        (link) => {
          try {
            return new URL(link.href, location.origin).pathname === pathname;
          } catch {
            return false;
          }
        },
      );
      const sidebarTitle = selectedLink?.querySelector('span')?.textContent?.trim();
      if (sidebarTitle) return sidebarTitle;

      const pageTitle = doc.title.replace(/\s*[-–—]\s*Grok\s*$/i, '').trim();
      return pageTitle && pageTitle !== 'Grok' ? pageTitle : 'Grok conversation';
    }

    return { createGrokWebAdapter };
  })();

  const __branchNaming = (() => {
    function makeNextBranchTitle(parentTitle, existingTitles) {
      const normalizedParentTitle = parentTitle.normalize('NFC').trim();
      const occupied = new Set(
        existingTitles
          .filter((title) => typeof title === 'string')
          .map((title) => title.normalize('NFC').trim()),
      );

      for (let index = 1; index <= 9999; index += 1) {
        const candidate = `${normalizedParentTitle}（${index}）`;
        if (!occupied.has(candidate)) return candidate;
      }
      throw new Error('Too many branches have the same name; a new title could not be allocated.');
    }

    return { makeNextBranchTitle };
  })();

  const __storage = (() => {
    function createStorage() {
      return Object.freeze({
        async get(key, fallback) {
          try {
            const value = localStorage.getItem(key);
            return value == null ? fallback : JSON.parse(value);
          } catch {
            return fallback;
          }
        },

        async set(key, value) {
          localStorage.setItem(key, JSON.stringify(value));
        },
      });
    }

    return { createStorage };
  })();

  const __toast = (() => {
    const STYLE_ID = 'grok-toolbox-shared-styles';
    const TOAST_CLASS = 'grok-toolbox-toast';

    function createUi() {
      injectStyles();

      return Object.freeze({
        toast(message, { type = 'info', duration = 3200 } = {}) {
          document.querySelector(`.${TOAST_CLASS}`)?.remove();

          const toast = document.createElement('div');
          toast.className = `${TOAST_CLASS} is-${type}`;
          toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
          toast.textContent = message;
          document.body.append(toast);

          requestAnimationFrame(() => toast.classList.add('is-visible'));
          if (duration > 0) {
            window.setTimeout(() => toast.remove(), duration);
          }
        },
      });
    }

    function injectStyles() {
      if (document.getElementById(STYLE_ID)) return;

      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = `
        .${TOAST_CLASS} {
          position: fixed;
          left: 50%;
          bottom: 28px;
          z-index: 2147483646;
          max-width: min(680px, calc(100vw - 32px));
          padding: 10px 14px;
          border: 1px solid rgba(127,127,127,.25);
          border-radius: 12px;
          color: var(--color-fg-primary, #fff);
          background: var(--color-surface-l4, rgba(25,25,25,.96));
          box-shadow: 0 12px 36px rgba(0,0,0,.28);
          font: 500 13px/1.5 system-ui, sans-serif;
          opacity: 0;
          transform: translate(-50%, 8px);
          transition: opacity 140ms ease, transform 140ms ease;
          white-space: pre-wrap;
        }
        .${TOAST_CLASS}.is-visible {
          opacity: 1;
          transform: translate(-50%, 0);
        }
        .${TOAST_CLASS}.is-error { border-color: rgba(239,68,68,.55); }
        .${TOAST_CLASS}.is-success { border-color: rgba(34,197,94,.55); }
        .${TOAST_CLASS}.is-warning { border-color: rgba(245,158,11,.55); }
      `;
      document.documentElement.append(style);
    }

    return { createUi };
  })();

  const __conversationExport = (() => {
    function installConversationExport({ adapter, ui }) {

      const SCRIPT_ID = 'grok-conversation-exporter';
      const ITEM_ATTR = 'data-grok-export-item';
      const SUBMENU_ID = `${SCRIPT_ID}-submenu`;
      const AUTO_PARAM = 'grok-export';

      const formats = [
        { id: 'md', label: 'Markdown', ext: 'md', hint: 'Best for notes and later editing' },
        { id: 'html', label: 'HTML page', ext: 'html', hint: 'Preserves layout and clickable links' },
        { id: 'json', label: 'JSON data', ext: 'json', hint: 'Best for programmatic processing and backups' },
        { id: 'txt', label: 'Plain text', ext: 'txt', hint: 'Maximum compatibility' },
        { id: 'pdf', label: 'Print / PDF', ext: 'pdf', hint: 'Save as PDF in the print dialog' },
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
          <span style="flex:1">Export conversation</span>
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
        submenu.setAttribute('aria-label', 'Export formats');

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
            showToast('The browser blocked the new tab. Allow pop-ups from grok.com and try again.', 5500);
          } else {
            opened.opener = null;
            showToast(`Loading and exporting in a new tab: “${target.title}”…`);
          }
          return;
        }

        try {
          showToast('Preparing the conversation…');
          await waitForConversationReady();
          const data = await collectConversation(document, target);
          await writeExport(data, format, false);
        } catch (error) {
          console.error(`[${SCRIPT_ID}]`, error);
          showToast(`Export failed: ${error.message || error}`, 6000);
        }
      }

      async function handleAutomaticExport() {
        const params = new URLSearchParams(location.hash.slice(1));
        const format = params.get(AUTO_PARAM);
        if (!formats.some((item) => item.id === format)) return;

        const cleanUrl = `${location.pathname}${location.search}`;
        history.replaceState(history.state, '', cleanUrl);

        try {
          showToast('Waiting for the conversation to load and preparing the export…', 30000);
          await waitForConversationReady();
          const data = await collectConversation(document, {
            url: location.href,
            title: adapter.titleFromDocument(document),
          });
          await writeExport(data, format, true);

          if (params.get('close') === '1') {
            showToast('Export complete. This tab will close automatically.');
            setTimeout(() => window.close(), 1100);
          }
        } catch (error) {
          console.error(`[${SCRIPT_ID}]`, error);
          showToast(`Automatic export failed: ${error.message || error}`, 8000);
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
              reject(new Error('Timed out while waiting for the conversation to load'));
              return;
            }
            setTimeout(check, 500);
          };

          check();
        });
      }

      async function collectConversation(doc, target = {}) {
        const nodes = adapter.getVisibleMessageNodes(doc);
        if (!nodes.length) throw new Error('No exportable conversation messages were found');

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
        const baseName = sanitizeFileName(data.title || 'Grok conversation');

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
            throw new Error(`Unsupported format: ${format}`);
        }

        downloadBlob(content, mime, `${baseName}.${extension}`);
        showToast(`Exported ${extension.toUpperCase()}：${baseName}.${extension}`);
      }

      function buildMarkdown(data) {
        const lines = [
          `# ${data.title}`,
          '',
          `> Source: [Grok conversation](${data.url})`,
          `> Exported: ${formatDate(data.exportedAt)}`,
          `> Messages: ${data.messageCount}`,
          '',
        ];

        data.messages.forEach((message) => {
          lines.push(
            message.role === 'user' ? '## 👤 User' : '## 🤖 Grok',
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
          `Source: ${data.url}`,
          `Exported: ${formatDate(data.exportedAt)}`,
          `Messages: ${data.messageCount}`,
          '',
          '='.repeat(64),
          '',
        ];

        data.messages.forEach((message) => {
          lines.push(
            message.role === 'user' ? '[User]' : '【Grok】',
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
                <div class="role">${message.role === 'user' ? 'User' : 'Grok'}</div>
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
            <a href="${escapeHtml(data.url)}">Original Grok conversation</a>
            · ${escapeHtml(formatDate(data.exportedAt))}
            · ${data.messageCount} messages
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
            `${sanitizeFileName(data.title)}-print.html`
          );
          showToast('The print window was blocked, so a print-ready HTML file was downloaded instead.', 6000);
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
            const summaryText = summary ? cleanInline(summary.textContent) : 'Details';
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
        const cleaned = String(value || 'Grok conversation')
          .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
          .replace(/[. ]+$/g, '')
          .trim()
          .slice(0, 100);
        return cleaned || 'Grok conversation';
      }

      function formatDate(value) {
        try {
          return new Intl.DateTimeFormat('en', {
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

    return { installConversationExport };
  })();

  const __conversationBranch = (() => {
    const { GrokApiError } = __grokApi;
    const { makeNextBranchTitle } = __branchNaming;

    function installConversationBranch({ adapter, api, ui, storage }) {
      const CONFIG = Object.freeze({
        allowTemporaryPublicShare: true,

        cleanupAttempts: 3,

        showActionBarButton: false,
      });

      const BRANCH_BUTTON_SELECTOR = '.grok-branch-button';


      const KEYS = Object.freeze({
        temporaryShareConsent: 'grok-branch.temporary-share-consent.v1',
        relations: 'grok-branch.relations.v1',
      });

      const state = {
        busyResponseId: null,
        scanQueued: false,
        menuScanQueued: false,
        lastMenuResponseId: null,
        lastPathname: location.pathname,
      };

      injectStyles();
      installObservers();
      queueScan();
      document.querySelector('.grok-branch-origin')?.remove();


      function installObservers() {
        const observer = new MutationObserver(() => {
          queueScan();
          queueMenuScan();
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });
        document.addEventListener('pointerdown', rememberMenuContext, true);

        window.setInterval(() => {
          if (state.lastPathname === location.pathname) return;
          state.lastPathname = location.pathname;
          state.busyResponseId = null;
          document.querySelector('.grok-branch-origin')?.remove();
          queueScan();
        }, 500);
      }

      function rememberMenuContext(event) {
        const target = event.target instanceof Element ? event.target : null;
        const trigger = target?.closest('button, [role="button"]');
        if (!trigger || !trigger.closest(adapter.selectors.responseActionBar)) return;

        const row = trigger.closest(adapter.selectors.responseRow);
        const responseId = adapter.getResponseId(row);
        if (!responseId) return;

        const label = [
          trigger.getAttribute('aria-label'),
          trigger.getAttribute('title'),
          trigger.textContent,
        ].filter(Boolean).join(' ');

        const opensMenu =
          trigger.getAttribute('aria-haspopup') === 'menu' ||
          /more actions|more|更多操作|更多|其他操作/i.test(label);

        if (!opensMenu) return;
        state.lastMenuResponseId = responseId;
        queueMenuScan();
      }

      function queueMenuScan() {
        if (state.menuScanQueued) return;
        state.menuScanQueued = true;
        requestAnimationFrame(() => {
          state.menuScanQueued = false;
          injectBranchMenuItems();
        });
      }

      function injectBranchMenuItems() {
        const responseId = state.lastMenuResponseId;
        if (!responseId) return;

        for (const menu of document.querySelectorAll(adapter.selectors.menu)) {
          const existingItem = menu.querySelector('.grok-branch-menu-item');
          if (existingItem) {
            existingItem.dataset.responseId = responseId;
            continue;
          }

          if (!adapter.isResponseMenu(menu)) continue;


          const nativeItem = menu.querySelector(adapter.selectors.menuItem);
          const item = document.createElement('div');
          item.setAttribute('role', 'menuitem');
          item.setAttribute('tabindex', '-1');
          item.setAttribute('data-radix-collection-item', '');
          item.className = `${nativeItem?.className || ''} grok-branch-menu-item`;
          item.dataset.responseId = responseId;
          item.innerHTML = `
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="6" cy="5" r="2"></circle>
              <circle cx="18" cy="7" r="2"></circle>
              <circle cx="18" cy="18" r="2"></circle>
              <path d="M8 5h2a4 4 0 0 1 4 4v5a4 4 0 0 0 4 4"></path>
              <path d="M14 11v-1a3 3 0 0 1 3-3h1"></path>
            </svg>
            <span>Create branch</span>`;

          item.addEventListener('click', async (event) => {
            event.preventDefault();
            event.stopPropagation();
            state.lastMenuResponseId = null;
            await handleCreateBranch(item.dataset.responseId || responseId, item);
          });

          menu.prepend(item);
        }
      }

      function queueScan() {
        if (state.scanQueued) return;
        state.scanQueued = true;
        requestAnimationFrame(() => {
          state.scanQueued = false;
          addBranchButtons();
        });
      }

      function addBranchButtons() {
        if (!CONFIG.showActionBarButton) return;
        const conversationId = adapter.conversationIdFromLocation();
        if (!conversationId) return;

        for (const row of document.querySelectorAll(adapter.selectors.responseRow)) {
          const responseId = adapter.getResponseId(row);
          if (!responseId) continue;

          const actionBar = row.querySelector(adapter.selectors.responseActionBar);
          if (!actionBar || actionBar.querySelector(BRANCH_BUTTON_SELECTOR)) continue;

          const actionContainer = actionBar.firstElementChild || actionBar;
          const button = createBranchButton(responseId);
          actionContainer.append(button);
        }
      }

      function createBranchButton(responseId) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'grok-branch-button';
        button.setAttribute('aria-label', 'Create branch');
        button.title = 'Create branch';
        button.dataset.responseId = responseId;
        button.innerHTML = `
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="6" cy="5" r="2"></circle>
            <circle cx="18" cy="7" r="2"></circle>
            <circle cx="18" cy="18" r="2"></circle>
            <path d="M8 5h2a4 4 0 0 1 4 4v5a4 4 0 0 0 4 4"></path>
            <path d="M14 11v-1a3 3 0 0 1 3-3h1"></path>
          </svg>`;

        button.addEventListener('click', async (event) => {
          event.preventDefault();
          event.stopPropagation();
          await handleCreateBranch(responseId, button);
        });
        return button;
      }

      async function handleCreateBranch(responseId, button) {
        if (state.busyResponseId) {
          showToast('A branch operation is already running. Please wait.', 'warning');
          return;
        }

        const conversationId = adapter.conversationIdFromLocation();
        if (!conversationId) {
          showToast('The current page is not a Grok conversation.', 'error');
          return;
        }

        state.busyResponseId = responseId;
        setButtonBusy(button, true);

        try {
          const visibleIds = adapter.getVisibleResponseIds();
          const routeLeafId = new URLSearchParams(location.search).get('rid');
          const isLatestVisibleResponse =
            routeLeafId === responseId || visibleIds.at(-1) === responseId;

          showToast(
            isLatestVisibleResponse ? 'Cloning the current conversation…' : 'Creating the conversation branch…',
            'info',
            0,
          );

          const branchTitleTask = chooseBranchTitle(conversationId)
            .then((title) => ({ title, error: null }))
            .catch((error) => ({ title: null, error }));

          let result;
          if (isLatestVisibleResponse) {
            result = await cloneWholeConversation(conversationId, responseId);
          } else {
            result = await cloneViaTargetShare(conversationId, responseId);
          }

          const titleResult = await branchTitleTask;
          const branchTitle = titleResult.title;
          let renameWarning = titleResult.error
            ? `Automatic naming failed: ${formatError(titleResult.error)}`
            : null;
          if (branchTitle) {
            try {
              await renameConversationWithRetry(result.conversationId, branchTitle);
            } catch (error) {
              renameWarning = `Automatic naming failed: ${formatError(error)}`;
            }
          }

          await saveRelation(result.conversationId, {
            parentConversationId: conversationId,
            parentResponseId: responseId,
            createdAt: new Date().toISOString(),
            method: result.method,
            branchTitle,
            cleanupWarning: result.cleanupWarning || null,
            renameWarning,
          });

          const warnings = [result.cleanupWarning, renameWarning].filter(Boolean);
          if (warnings.length > 0) {
            showToast(
              `${warnings.join('\n')}\nThe branch was created. You will still be redirected to the new conversation.`,
              'warning',
              2400,
            );
            window.setTimeout(() => {
              location.assign(`/c/${encodeURIComponent(result.conversationId)}`);
            }, 1800);
          } else {
            showToast(
              branchTitle
                ? `Branch created and named “${branchTitle}”; redirecting…`
                : 'Branch created; redirecting…',
              'success',
              500,
            );
            location.assign(`/c/${encodeURIComponent(result.conversationId)}`);
          }
        } catch (error) {
          if (error?.name !== 'BranchCancelledError') {
            console.error('[Grok Branch]', error);
            showToast(formatError(error), 'error', 8000);
          }
        } finally {
          state.busyResponseId = null;
          setButtonBusy(button, false);
        }
      }

      async function cloneWholeConversation(conversationId, responseId) {
        try {
          const data = await api.cloneConversation(conversationId);

          return {
            conversationId: requireConversationId(data),
            method: 'direct-clone',
          };
        } catch (error) {
          const mayNeedOwnedConversationFallback =
            error instanceof GrokApiError && [403, 404].includes(error.status);
          if (!mayNeedOwnedConversationFallback) throw error;
          return cloneViaTargetShare(conversationId, responseId);
        }
      }

      async function cloneViaTargetShare(conversationId, responseId) {
        if (!CONFIG.allowTemporaryPublicShare) {
          throw new Error('Temporary sharing is disabled in the extension settings, so a real branch cannot be created.');
        }

        const existingSharing = await getConversationSharing(conversationId, responseId);
        if (existingSharing?.publicId) {
          const cloned = await api.cloneShareLink(existingSharing.publicId);

          return {
            conversationId: requireConversationId(cloned),
            method: 'existing-share-clone',
          };
        }

        if (existingSharing) {
          throw new Error(
            'The target message already has team, organization, or restricted sharing. The extension stopped to avoid changing existing permissions. Remove those sharing settings in Grok first.',
          );
        }

        await requireTemporaryShareConsent();

        let publicShareId = null;
        let temporaryShareLinkId = null;
        let clonedConversationId = null;
        let cleanupError = null;

        try {
          const share = await api.createShare(conversationId, responseId);

          publicShareId = share?.shareLinkId || null;
          const sharingPromise = waitForConversationSharing(conversationId, responseId);
          const provisionalClonePromise = publicShareId
            ? api.cloneShareLink(publicShareId)

                .then((data) => ({ data, error: null }))
                .catch((error) => ({ data: null, error }))
            : Promise.resolve(null);

          const [sharing, provisionalClone] = await Promise.all([
            sharingPromise,
            provisionalClonePromise,
          ]);
          const provisionalPublicShareId = publicShareId;
          publicShareId = sharing?.publicId || provisionalPublicShareId || null;
          temporaryShareLinkId = sharing?.shareLinkId || null;

          if (!publicShareId) {
            throw new Error('Grok did not return a public share ID that can be cloned.');
          }

          let cloned = provisionalClone?.data || null;
          if (!cloned) {
            if (provisionalClone?.error && publicShareId === provisionalPublicShareId) {
              throw provisionalClone.error;
            }
            cloned = await api.cloneShareLink(publicShareId);

          }
          clonedConversationId = requireConversationId(cloned);
        } finally {
          if (temporaryShareLinkId) {
            try {
              await deleteShareLinkWithRetry(temporaryShareLinkId);
            } catch (error) {
              cleanupError = error;
            }
          } else if (publicShareId) {
            cleanupError = new Error('Could not obtain the internal shareLinkId required to revoke the share.');
          }
        }

        if (!clonedConversationId) {
          throw new Error('Grok did not return a new conversation ID.');
        }

        return {
          conversationId: clonedConversationId,
          method: 'share-clone-delete',
          cleanupWarning: cleanupError
            ? `The temporary share link may not have been revoked: ${formatError(cleanupError)}`
            : null,
        };
      }

      async function chooseBranchTitle(parentConversationId) {
        const parentTitle = await getConversationTitle(parentConversationId);
        const [serverTitles, relations] = await Promise.all([
          listConversationTitles(parentTitle),
          storageGet(KEYS.relations, {}),
        ]);

        const localTitles = Object.values(
          relations && typeof relations === 'object' && !Array.isArray(relations)
            ? relations
            : {},
        )
          .map((relation) => relation?.branchTitle)
          .filter((title) => typeof title === 'string');

        const visibleTitles = [...document.querySelectorAll(adapter.selectors.conversationLink)]
          .map((link) => (link.textContent || '').trim())
          .filter(Boolean);

        return makeNextBranchTitle(parentTitle, [
          ...serverTitles,
          ...localTitles,
          ...visibleTitles,
        ]);
      }

      async function getConversationTitle(conversationId) {
        const expectedPath = `/c/${encodeURIComponent(conversationId)}`;
        const sidebarLink = [...document.querySelectorAll(adapter.selectors.conversationLink)].find(
          (link) => {
            try {
              return new URL(link.href, location.origin).pathname === expectedPath;
            } catch {
              return false;
            }
          },
        );
        const sidebarTitle = (sidebarLink?.textContent || '').trim();
        if (sidebarTitle) return sidebarTitle;

        if (conversationId === adapter.conversationIdFromLocation()) {
          const pageTitle = document.title.replace(/\s+-\s+Grok$/, '').trim();
          if (pageTitle && pageTitle !== 'Grok') return pageTitle;
        }

        const data = await api.getConversation(conversationId);

        const title = data?.conversation?.title;
        if (typeof title === 'string' && title.trim()) return title.trim();
        throw new Error('Could not read the original conversation title.');
      }

      async function listConversationTitles(searchQuery) {
        const titles = [];
        const seenPageTokens = new Set();
        let pageToken = null;

        for (let page = 0; page < 20; page += 1) {
          const data = await api.listConversations({
            pageSize: 100,
            pageToken,
            searchQuery,
          });

          for (const conversation of data?.conversations || []) {
            if (typeof conversation?.title === 'string') titles.push(conversation.title);
          }

          const nextPageToken = data?.nextPageToken;
          if (!nextPageToken || seenPageTokens.has(nextPageToken)) break;
          seenPageTokens.add(nextPageToken);
          pageToken = nextPageToken;
        }
        return titles;
      }

      async function renameConversationWithRetry(conversationId, title) {
        let lastError = null;
        for (let attempt = 1; attempt <= 4; attempt += 1) {
          try {
            const updated = await api.renameConversation(conversationId, title);

            if (typeof updated?.title === 'string' && updated.title !== title) {
              throw new Error(`Grok returned a different conversation title: “${updated.title}”。`);
            }
            return;
          } catch (error) {
            lastError = error;
            const retryable =
              error instanceof GrokApiError &&
              [404, 409, 429, 500, 502, 503, 504].includes(error.status);
            if (!retryable || attempt === 4) break;
            await delay(200 * attempt);
          }
        }
        throw lastError || new Error('Automatic renaming failed.');
      }

      async function getConversationSharing(conversationId, responseId) {
        const data = await api.getConversationSharing(conversationId, responseId);

        return data?.sharing || null;
      }

      async function waitForConversationSharing(conversationId, responseId) {
        let sharing = null;
        for (let attempt = 1; attempt <= 5; attempt += 1) {
          sharing = await getConversationSharing(conversationId, responseId);
          if (sharing?.publicId && sharing?.shareLinkId) return sharing;
          if (attempt < 5) await delay(150 * attempt);
        }
        return sharing;
      }

      async function deleteShareLinkWithRetry(shareLinkId) {
        let lastError;
        for (let attempt = 1; attempt <= CONFIG.cleanupAttempts; attempt += 1) {
          try {
            await api.deleteShareLink(shareLinkId);

            return;
          } catch (error) {
            lastError = error;
            if (attempt < CONFIG.cleanupAttempts) {
              await delay(250 * attempt);
            }
          }
        }
        throw lastError || new Error('Failed to revoke the temporary share.');
      }

      async function requireTemporaryShareConsent() {
        if (await storageGet(KEYS.temporaryShareConsent, false)) return;

        const accepted = window.confirm(
          'Creating a real branch from an intermediate message requires Grok’s own “share to this message → clone → revoke share” flow.\n\n' +
          'An unguessable public share link will exist briefly. The extension requests no indexing and removes the link immediately after cloning. ' +
          'If revocation fails, the extension will clearly ask you to handle it manually.\n\nDo you agree and want to continue?',
        );

        if (!accepted) throw new BranchCancelledError();
        await storageSet(KEYS.temporaryShareConsent, true);
      }

      function requireConversationId(data) {
        const id = data?.conversation?.conversationId || data?.conversationId;
        if (!id || typeof id !== 'string') {
          throw new Error('The Grok response did not contain a new conversation ID.');
        }
        return id;
      }

      function setButtonBusy(button, busy) {
        if (!button?.isConnected) return;
        button.disabled = busy;
        button.classList.toggle('is-busy', busy);
        button.setAttribute('aria-busy', String(busy));
      }

      async function saveRelation(childConversationId, relation) {
        const current = await storageGet(KEYS.relations, {});
        const relations =
          current && typeof current === 'object' && !Array.isArray(current) ? current : {};
        relations[childConversationId] = relation;
        await storageSet(KEYS.relations, relations);
      }


      function showToast(message, type = 'info', duration = 4000) {
        ui.toast(message, { type, duration });
      }

      function formatError(error) {
        if (error instanceof GrokApiError) {
          if (error.status === 401 || error.status === 403) {
            return `Grok rejected the request (${error.status}). Confirm that you are signed in, the conversation belongs to you, then reload and try again.${error.message ? ` ${error.message}` : ''}`;
          }
          return `Grok API error (${error.status}）：${error.message}`;
        }
        return error?.message || String(error);
      }

      function delay(ms) {
        return new Promise((resolve) => window.setTimeout(resolve, ms));
      }

      async function storageGet(key, fallback) {
        return storage.get(key, fallback);
      }

      async function storageSet(key, value) {
        return storage.set(key, value);
      }

      function injectStyles() {
        if (document.getElementById('grok-branch-styles')) return;
        const style = document.createElement('style');
        style.id = 'grok-branch-styles';
        style.textContent = `
          .grok-branch-menu-item {
            display: flex;
            align-items: center;
            gap: 10px;
            min-height: 36px;
            padding: 7px 10px;
            border-radius: 8px;
            cursor: pointer;
            user-select: none;
          }
          .grok-branch-menu-item:hover,
          .grok-branch-menu-item:focus {
            background: var(--color-button-ghost-hover, rgba(127,127,127,.14));
            outline: none;
          }
          .grok-branch-menu-item[aria-disabled="true"] {
            opacity: .6;
            pointer-events: none;
          }
          .grok-branch-menu-item svg {
            width: 18px;
            height: 18px;
            flex: 0 0 auto;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.8;
            stroke-linecap: round;
            stroke-linejoin: round;
          }

          .grok-branch-button {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 28px;
            height: 28px;
            padding: 0;
            border: 0;
            border-radius: 999px;
            color: var(--color-fg-secondary, currentColor);
            background: transparent;
            cursor: pointer;
            transition: background-color 120ms ease, color 120ms ease, opacity 120ms ease;
          }
          .grok-branch-button:hover {
            color: var(--color-fg-primary, currentColor);
            background: var(--color-button-ghost-hover, rgba(127,127,127,.14));
          }
          .grok-branch-button:focus-visible {
            outline: 2px solid currentColor;
            outline-offset: 2px;
          }
          .grok-branch-button:disabled { cursor: wait; opacity: .6; }
          .grok-branch-button svg {
            width: 16px;
            height: 16px;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.8;
            stroke-linecap: round;
            stroke-linejoin: round;
          }
          .grok-branch-button.is-busy svg { animation: grok-branch-spin 900ms linear infinite; }
          @keyframes grok-branch-spin { to { transform: rotate(360deg); } }

        `;
        document.documentElement.append(style);
      }

      class BranchCancelledError extends Error {
        constructor() {
          super('The user cancelled the branch operation.');
          this.name = 'BranchCancelledError';
        }
      }
    }

    return { installConversationBranch };
  })();

  const { createGrokApiAdapter } = __grokApi;
  const { createGrokWebAdapter } = __grokWeb;
  const { createStorage } = __storage;
  const { createUi } = __toast;
  const { installConversationExport } = __conversationExport;
  const { installConversationBranch } = __conversationBranch;

  const TOOLBOX_VERSION = '2.0.0';

  if (window.top === window.self && !window.__grokToolboxInstalled) {
    window.__grokToolboxInstalled = true;
    document.documentElement.dataset.grokToolboxVersion = TOOLBOX_VERSION;

    const services = Object.freeze({
      adapter: createGrokWebAdapter(),
      api: createGrokApiAdapter(),
      storage: createStorage(),
      ui: createUi(),
    });

    installConversationExport(services);
    installConversationBranch(services);
  }
})();
