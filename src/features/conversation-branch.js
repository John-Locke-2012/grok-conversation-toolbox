import { GrokApiError } from '../adapters/grok-api.js';
import { makeNextBranchTitle } from '../shared/branch-naming.js';

export function installConversationBranch({ adapter, api, ui, storage }) {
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
        <span>创建分支</span>`;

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
    button.setAttribute('aria-label', '创建分支');
    button.title = '创建分支';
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
      showToast('已有分支任务正在进行，请稍候。', 'warning');
      return;
    }

    const conversationId = adapter.conversationIdFromLocation();
    if (!conversationId) {
      showToast('当前页面不是 Grok 会话页面。', 'error');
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
        isLatestVisibleResponse ? '正在克隆当前会话…' : '正在创建会话分支…',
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
        ? `自动命名失败：${formatError(titleResult.error)}`
        : null;
      if (branchTitle) {
        try {
          await renameConversationWithRetry(result.conversationId, branchTitle);
        } catch (error) {
          renameWarning = `自动命名失败：${formatError(error)}`;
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
          `${warnings.join('\n')}\n分支已创建，仍将跳转到新会话。`,
          'warning',
          2400,
        );
        window.setTimeout(() => {
          location.assign(`/c/${encodeURIComponent(result.conversationId)}`);
        }, 1800);
      } else {
        showToast(
          branchTitle
            ? `分支已创建并命名为“${branchTitle}”，正在跳转…`
            : '分支已创建，正在跳转…',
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
      throw new Error('脚本配置禁止临时分享，无法创建真实分支。');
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
        '目标消息已有团队、组织或定向分享设置。为避免改变原权限，脚本已停止。请先在 Grok 中移除该消息的分享设置。',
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
        throw new Error('Grok 没有返回可克隆的公开分享 ID。');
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
        cleanupError = new Error('未能取得用于撤销分享的内部 shareLinkId。');
      }
    }

    if (!clonedConversationId) {
      throw new Error('Grok 没有返回新会话 ID。');
    }

    return {
      conversationId: clonedConversationId,
      method: 'share-clone-delete',
      cleanupWarning: cleanupError
        ? `临时分享链接可能未撤销：${formatError(cleanupError)}`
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
    throw new Error('无法读取原会话标题。');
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
          throw new Error(`Grok 返回了不同的会话标题：“${updated.title}”。`);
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
    throw lastError || new Error('自动重命名失败。');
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
    throw lastError || new Error('撤销临时分享失败。');
  }

  async function requireTemporaryShareConsent() {
    if (await storageGet(KEYS.temporaryShareConsent, false)) return;

    const accepted = window.confirm(
      '从中间消息创建真实分支，需要使用 Grok 网页自身的“分享到该消息 → 克隆 → 撤销分享”流程。\n\n' +
      '期间会短暂生成一个不可猜测的公开分享链接，脚本会在克隆完成后立即删除，并禁止搜索引擎索引。' +
      '如果撤销失败，脚本会明确提示你手动处理。\n\n是否同意并继续？',
    );

    if (!accepted) throw new BranchCancelledError();
    await storageSet(KEYS.temporaryShareConsent, true);
  }

  function requireConversationId(data) {
    const id = data?.conversation?.conversationId || data?.conversationId;
    if (!id || typeof id !== 'string') {
      throw new Error('Grok 返回结果中没有新会话 ID。');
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
        return `Grok 拒绝了请求（${error.status}）。请确认已登录、会话属于你，并刷新页面后重试。${error.message ? ` ${error.message}` : ''}`;
      }
      return `Grok 接口错误（${error.status}）：${error.message}`;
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
      super('用户取消了分支操作。');
      this.name = 'BranchCancelledError';
    }
  }
}
