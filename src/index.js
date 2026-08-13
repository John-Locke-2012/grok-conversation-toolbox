import { createGrokApiAdapter } from './adapters/grok-api.js';
import { createGrokWebAdapter } from './adapters/grok-web.js';
import { installConversationBranch } from './features/conversation-branch.js';
import { installConversationExport } from './features/conversation-export.js';
import { createStorage } from './shared/storage.js';
import { createUi } from './shared/toast.js';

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
