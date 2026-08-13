export const grokSelectors = Object.freeze({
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

export function createGrokWebAdapter() {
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

export function conversationIdFromLocation() {
  return conversationIdFromPath(location.pathname);
}

export function conversationIdFromPath(pathname) {
  const match = pathname.match(/(?:^|\/)c\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function conversationTargetFromMenu(menu) {
  const triggerId = menu.getAttribute('aria-labelledby');
  const trigger = triggerId ? document.getElementById(triggerId) : null;
  const link = trigger?.closest(grokSelectors.conversationLink);
  return link ? conversationTargetFromLink(link) : null;
}

export function conversationTargetFromLink(link) {
  if (!link) return null;
  const titleNode = Array.from(link.children).find(
    (node) => node.tagName === 'SPAN' && node.textContent.trim(),
  );
  return {
    url: new URL(link.getAttribute('href'), location.origin).href,
    title: (titleNode?.textContent || link.textContent || 'Grok 对话').trim(),
  };
}

export function isConversationUrl(
  value,
  origin = globalThis.location?.origin || 'https://grok.com',
) {
  try {
    return new URL(value, origin).pathname.startsWith('/c/');
  } catch {
    return false;
  }
}

export function getResponseId(row) {
  const id = row?.id || '';
  return id.startsWith('response-') ? id.slice('response-'.length) : null;
}

export function getVisibleResponseIds(doc = document) {
  return [...doc.querySelectorAll(grokSelectors.responseRow)]
    .map(getResponseId)
    .filter(Boolean);
}

export function getVisibleMessageNodes(doc = document) {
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

export function getMessageContentRoot(node) {
  return node.querySelector(grokSelectors.responseMarkdown) || node;
}

export function getMessageRole(node) {
  return node.getAttribute('data-testid') === 'user-message'
    ? 'user'
    : 'assistant';
}

export function isResponseMenu(menu) {
  const menuText = (menu.textContent || '').toLowerCase();
  return RESPONSE_MENU_MARKERS.some((marker) => menuText.includes(marker));
}

export function titleFromDocument(doc = document) {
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
  return pageTitle && pageTitle !== 'Grok' ? pageTitle : 'Grok 对话';
}
