import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

import {
  conversationIdFromPath,
  getResponseId,
  isConversationUrl,
} from '../src/adapters/grok-web.js';
import { makeNextBranchTitle } from '../src/shared/branch-naming.js';

test('parses Grok conversation and response identifiers', () => {
  assert.equal(conversationIdFromPath('/c/conversation-123'), 'conversation-123');
  assert.equal(conversationIdFromPath('/'), null);
  assert.equal(getResponseId({ id: 'response-answer-456' }), 'answer-456');
  assert.equal(getResponseId({ id: 'message-answer-456' }), null);
});

test('recognizes only Grok conversation routes', () => {
  assert.equal(isConversationUrl('/c/abc', 'https://grok.com'), true);
  assert.equal(isConversationUrl('/files/abc', 'https://grok.com'), false);
  assert.equal(isConversationUrl('not a valid url', 'https://grok.com'), false);
});

test('allocates stable branch titles without stripping existing suffixes', () => {
  assert.equal(makeNextBranchTitle('标题', ['标题（1）', '标题（2）']), '标题（3）');
  assert.equal(makeNextBranchTitle('标题（3）', ['标题（3）（1）']), '标题（3）（2）');
});

test('keeps Grok change points inside adapter modules', async () => {
  const [webAdapter, apiAdapter, exportFeature, branchFeature] = await Promise.all([
    readFile(new URL('../src/adapters/grok-web.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/adapters/grok-api.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/features/conversation-export.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/features/conversation-branch.js', import.meta.url), 'utf8'),
  ]);

  assert.match(webAdapter, /data-testid="user-message"/);
  assert.match(webAdapter, /responseActionBar:\s*'\.action-buttons'/);
  assert.match(apiAdapter, /\/rest\/app-chat\/conversations/);
  assert.doesNotMatch(exportFeature, /data-testid="user-message"/);
  assert.doesNotMatch(branchFeature, /\/rest\/app-chat\//);
  assert.doesNotMatch(branchFeature, /\[role="menu"\]/);
});

test('English and Chinese are independent extension roots', async () => {
  const requiredFiles = [
    'manifest.json',
    'README.md',
    'PRIVACY.md',
    'TROUBLESHOOTING.md',
    'CHANGELOG.md',
    'LICENSE',
    'dist',
  ];

  for (const directory of ['English', '中文']) {
    const entries = await readdir(new URL(`../${directory}/`, import.meta.url));
    for (const file of requiredFiles) assert.ok(entries.includes(file), `${directory}/${file}`);
    await assert.rejects(access(new URL(`../${directory}/docs/`, import.meta.url)));
  }
});

test('each language has its own Manifest and interface bundle', async () => {
  const [englishManifestText, chineseManifestText, englishScript, chineseScript] = await Promise.all([
    readFile(new URL('../English/manifest.json', import.meta.url), 'utf8'),
    readFile(new URL('../中文/manifest.json', import.meta.url), 'utf8'),
    readFile(new URL('../English/dist/content.js', import.meta.url), 'utf8'),
    readFile(new URL('../中文/dist/content.js', import.meta.url), 'utf8'),
  ]);
  const englishManifest = JSON.parse(englishManifestText);
  const chineseManifest = JSON.parse(chineseManifestText);

  assert.equal(englishManifest.manifest_version, 3);
  assert.equal(chineseManifest.manifest_version, 3);
  assert.equal(englishManifest.name, 'Grok Conversation Toolbox');
  assert.equal(chineseManifest.name, 'Grok 对话工具箱');
  assert.match(englishManifest.description, /^Export Grok conversations/);
  assert.match(chineseManifest.description, /^为 Grok 加入/);
  assert.deepEqual(englishManifest.content_scripts[0].matches, ['https://grok.com/*']);
  assert.deepEqual(chineseManifest.content_scripts[0].matches, ['https://grok.com/*']);

  assert.match(englishScript, /Export conversation/);
  assert.match(englishScript, /Create branch/);
  assert.match(englishScript, /Best for notes and later editing/);
  assert.match(englishScript, /Intl\.DateTimeFormat\('en'/);
  assert.match(englishScript, /Do you agree and want to continue\?/);
  assert.doesNotMatch(englishScript, /导出对话|创建分支|适合笔记与二次编辑|是否同意并继续/);

  assert.match(chineseScript, /导出对话/);
  assert.match(chineseScript, /创建分支/);
  assert.match(chineseScript, /适合笔记与二次编辑/);
  assert.match(chineseScript, /Intl\.DateTimeFormat\('zh-CN'/);
  assert.notEqual(englishScript, chineseScript);
});

test('both extension roots contain their complete documentation and MIT license', async () => {
  const documents = ['README.md', 'PRIVACY.md', 'TROUBLESHOOTING.md', 'CHANGELOG.md'];
  for (const directory of ['English', '中文']) {
    for (const document of documents) {
      const text = await readFile(new URL(`../${directory}/${document}`, import.meta.url), 'utf8');
      assert.match(text, /^# /, `${directory}/${document}`);
    }
    const license = await readFile(new URL(`../${directory}/LICENSE`, import.meta.url), 'utf8');
    assert.match(license, /^MIT License/);
  }
});
