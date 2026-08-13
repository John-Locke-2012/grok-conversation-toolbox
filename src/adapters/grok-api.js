export class GrokApiError extends Error {
  constructor(status, message) {
    super(message || `HTTP ${status}`);
    this.name = 'GrokApiError';
    this.status = status;
  }
}

export function createGrokApiAdapter() {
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
