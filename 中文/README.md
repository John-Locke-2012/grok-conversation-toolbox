# Grok 对话工具箱

**简体中文**

一个面向 Grok 网页的模块化 Manifest V3 扩展：

- 多格式导出对话：Markdown、HTML、JSON、纯文本、打印/PDF。
- 从任意消息创建由 Grok 服务端保存的真实会话分支。
- 作为独立的 Manifest V3 Chrome 扩展运行。

## 使用条件

- 需要支持 Manifest V3 扩展的 Chromium 内核浏览器。
- 已登录 `https://grok.com/`。
- 只有从源码构建时才需要 Node.js 22.13 或更高版本。

## 安装

1. 从 GitHub Releases 下载扩展 ZIP 并解压。
2. 打开 `chrome://extensions/`。
3. 开启“开发者模式”。
4. 点击“加载已解压的扩展程序”，选择含有 `manifest.json` 的目录。
5. 停用旧的扩展副本，避免菜单重复。

从源码构建：

```bash
npm install
npm run build:extension
```

完成后加载 `中文/` 目录。

## 使用

### 导出对话

打开 Grok 历史对话条目的三点菜单，选择“导出对话”，再选择格式：

| 格式 | 适用场景 |
| --- | --- |
| Markdown | 笔记与后续编辑 |
| HTML | 保留排版和可点击链接 |
| JSON | 结构化备份与程序处理 |
| TXT | 最好的纯文本兼容性 |
| 打印 / PDF | 通过浏览器打印窗口另存为 PDF |

导出入口只会添加到历史对话菜单，不会添加到输入框的文件菜单。

图片和文件卡片只会按已加载页面中可见的文字、预览图和链接写入导出结果。工具不会
下载附件二进制文件，也不会把附件打包进导出文件。带签名或访问限制的链接以后可能
失效。

### 创建分支

打开一条消息的三点菜单，选择“创建分支”。新对话由 Grok 服务端保存，不是只在
浏览器中模拟。

从中间消息创建分支时，Grok 当前网页流程需要短暂创建公开分享链接。工具会先征求
同意、要求禁止搜索引擎索引、完成克隆，并立即尝试撤销链接；清理失败时会明确警告。

## 权限与隐私

Chrome 扩展只匹配 `https://grok.com/*`，不申请其他 Chrome 权限。导出文件完全在
浏览器本地整理；项目没有统计分析或外部数据收集服务器。分支功能使用当前已登录
会话访问 Grok 自己的同源接口。

完整说明见 [PRIVACY.md](PRIVACY.md)。

## 模块结构

| 模块 | 负责内容 |
| --- | --- |
| `src/adapters/grok-web.js` | Grok DOM 选择器、菜单与消息定位 |
| `src/adapters/grok-api.js` | Grok 接口路径与请求格式 |
| `src/features/conversation-export.js` | 对话提取与多格式导出 |
| `src/features/conversation-branch.js` | 服务端分支、命名与清理 |
| `src/shared/` | 共用命名、存储与提示界面 |
| `中文/` | 可独立加载的中文扩展 |

Grok 页面结构变化时通常只需修改 `grok-web.js`；接口变化时通常只需修改
`grok-api.js`。

## 开发

```bash
npm install
npm test
npm run build:extension
```

生成文件：

- `中文/dist/content.js`

## 文档

- [隐私说明](PRIVACY.md)
- [故障排查](TROUBLESHOOTING.md)
- [更新记录](CHANGELOG.md)

文档提供英文和简体中文版本。

## 许可证

本项目采用 [MIT 许可证](LICENSE)。
