import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { buildToolboxBundle } from './bundle-toolbox.mjs';

const root = resolve(import.meta.dirname, '..');
const targets = [
  {
    directory: 'English',
    language: 'en',
    manifest: {
      manifest_version: 3,
      name: 'Grok Conversation Toolbox',
      version: '2.0.0',
      description: 'Export Grok conversations in multiple formats and create server-side conversation branches.',
      host_permissions: ['https://grok.com/*'],
      content_scripts: [
        {
          matches: ['https://grok.com/*'],
          js: ['dist/content.js'],
          run_at: 'document_idle',
        },
      ],
    },
  },
  {
    directory: '中文',
    language: 'zh-CN',
    manifest: {
      manifest_version: 3,
      name: 'Grok 对话工具箱',
      version: '2.0.0',
      description: '为 Grok 加入多格式对话导出和服务端会话分支。',
      host_permissions: ['https://grok.com/*'],
      content_scripts: [
        {
          matches: ['https://grok.com/*'],
          js: ['dist/content.js'],
          run_at: 'document_idle',
        },
      ],
    },
  },
];

for (const target of targets) {
  const extensionDirectory = resolve(root, target.directory);
  const outputDirectory = resolve(extensionDirectory, 'dist');
  await mkdir(outputDirectory, { recursive: true });
  await Promise.all([
    writeFile(
      resolve(extensionDirectory, 'manifest.json'),
      JSON.stringify(target.manifest, null, 2) + '\n',
      'utf8',
    ),
    writeFile(
      resolve(outputDirectory, 'content.js'),
      await buildToolboxBundle(target.language),
      'utf8',
    ),
    copyFile(resolve(root, 'LICENSE'), resolve(extensionDirectory, 'LICENSE')),
  ]);
}

console.log('Built independent English/ and 中文/ Manifest V3 extensions.');
