import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { localizeSource } from './localization.mjs';

const root = resolve(import.meta.dirname, '..');

const modules = [
  {
    id: 'grokApi',
    path: 'src/adapters/grok-api.js',
    exports: ['GrokApiError', 'createGrokApiAdapter'],
  },
  {
    id: 'grokWeb',
    path: 'src/adapters/grok-web.js',
    exports: ['createGrokWebAdapter'],
  },
  {
    id: 'branchNaming',
    path: 'src/shared/branch-naming.js',
    exports: ['makeNextBranchTitle'],
  },
  {
    id: 'storage',
    path: 'src/shared/storage.js',
    exports: ['createStorage'],
  },
  {
    id: 'toast',
    path: 'src/shared/toast.js',
    exports: ['createUi'],
  },
  {
    id: 'conversationExport',
    path: 'src/features/conversation-export.js',
    exports: ['installConversationExport'],
  },
  {
    id: 'conversationBranch',
    path: 'src/features/conversation-branch.js',
    imports: [
      ['grokApi', 'GrokApiError'],
      ['branchNaming', 'makeNextBranchTitle'],
    ],
    exports: ['installConversationBranch'],
  },
];

export async function buildToolboxBundle(language = 'zh-CN') {
  const chunks = [];

  for (const module of modules) {
    let source = await readFile(resolve(root, module.path), 'utf8');
    source = localizeSource(source, language);
    source = source.replace(/^import .+\r?\n/gm, '');
    source = source.replace(/^export /gm, '');

    const importBindings = (module.imports || [])
      .map(([moduleId, name]) => `  const { ${name} } = __${moduleId};`)
      .join('\n');
    const exports = module.exports.join(', ');

    chunks.push(
      `const __${module.id} = (() => {\n` +
        `${importBindings}${importBindings ? '\n\n' : ''}` +
        `${indent(source.trim(), 2)}\n\n` +
        `  return { ${exports} };\n` +
        `})();`,
    );
  }

  let entry = await readFile(resolve(root, 'src/index.js'), 'utf8');
  entry = localizeSource(entry, language);
  entry = entry.replace(/^import .+\r?\n/gm, '').trim();

  const entryBindings = [
    'const { createGrokApiAdapter } = __grokApi;',
    'const { createGrokWebAdapter } = __grokWeb;',
    'const { createStorage } = __storage;',
    'const { createUi } = __toast;',
    'const { installConversationExport } = __conversationExport;',
    'const { installConversationBranch } = __conversationBranch;',
  ].join('\n');

  return (
    `(() => {\n  'use strict';\n\n` +
    `${indent(chunks.join('\n\n'), 2)}\n\n` +
    `${indent(entryBindings, 2)}\n\n` +
    `${indent(entry, 2)}\n` +
    `})();\n`
  );
}

function indent(value, spaces) {
  const prefix = ' '.repeat(spaces);
  return value
    .split(/\r?\n/)
    .map((line) => (line ? `${prefix}${line}` : ''))
    .join('\n');
}
