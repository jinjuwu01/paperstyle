# 纸序 PaperStyle

Automated manuscript formatting for academic journals.

在浏览器本地调整 Word 论文的版式，下载前逐项比对原文。默认中英对照，右上角可切换中文或 English。语言切换只影响界面。

PaperStyle formats Word manuscripts on your device and checks the text before download. The bilingual interface also offers Chinese and English views. Changing the interface language leaves the manuscript in its original language.

## 试用 · Try it

1. 下载 [PaperStyle.html](docs/PaperStyle.html)（GitHub 文件页右上角的 Download raw file），在现代桌面浏览器打开。也可以直接访问已部署的网站。
   Download the raw HTML file above and open it in a modern desktop browser, or use the deployed site.
2. 选择「试用示例」或导入一篇标准的 `.docx` 论文，文件上限 20 MB。
   Choose **Try sample** or load a standard `.docx` manuscript of up to 20 MB.
3. 选择期刊，检查设置，比较原稿和排版后预览。点击「开始排版」，查看核对清单，下载新的 Word 副本。
   Pick a journal, review the settings and compare the previews. Select **Format manuscript** to review the checks and download a new Word copy.

## 期刊依据 · Editorial guidance

| 期刊 / Journal | 默认处理 / Preset | 人工复核 / Review in Word |
| --- | --- | --- |
| [Late Imperial China](https://qingstudies.press.jhu.edu/authors) | Letter，四边 1 英寸，12 磅，双倍行距，脚注。 US Letter, one-inch margins, 12 pt, double spacing and footnotes. | 芝加哥第 18 版人文体例、书目、汉字、译名、匿名和 15,000 词上限。官网列明 `.doc`，请另存或确认接受 `.docx`。 Check Chicago 18, bibliography, Chinese characters, translations, anonymity and the 15,000-word limit. The journal requests `.doc`. Use Save As or check with the editors. |
| [Modern China](https://www.sagepub.com/docs/default-source/msg/mcx.pdf) | 双倍行距、尾注、识别出的参考文献标题另起页。 Double spacing, endnotes and a page break before detected reference headings. | 核对尾注、书目、表格和图表是否分别另起页，向编辑部索取样式表。 Confirm separate pages for endnotes, references, tables and charts. Request the detailed style sheet from the editor. |

西文字体、标题居中、书目悬挂缩进和 Modern China 的字号是可调默认值。期刊名称用于识别投稿目标。两个选刊图标是自制插图。工具独立于出版方，投稿前请核对最新指南。

The Latin font, title alignment, bibliography indent and Modern China font size are adjustable defaults. The cover icons are original illustrations. This independent tool has no publisher affiliation. Check current author instructions before submission.

## 数据与边界 · Data and limits

- 浏览器直接处理 DOCX 包，保留引文管理器字段、图片和未编辑的部件。导出前重新读取副本，核对正文、书目、注释文字及标记。核对失败会阻止导出。
  The browser works on the DOCX package, preserving citation fields, images and untouched parts. It reopens the output and compares text, references, notes and anchors before enabling download.
- 仅转换结构一致的原生脚注或尾注。混用、特殊标记或链接冲突时保留原位。识别书目样式和独立标题后的条目，保留标点与排序。
  Only compatible native notes are converted. Mixed notes and unsupported structures stay in place. Paragraph styles and separate headings identify reference entries. Punctuation and entry order are preserved.
- 文字预览按区域最多显示 400 个非空段落。分页、公式、图表、页眉页脚和域更新需在 Word 中复核。文档属性和批注仍在，请自行匿名。暂不支持加密、限制编辑、数字签名、宏、未解决修订和过于复杂的文档。
  Text previews show up to 400 nonempty paragraphs per area. Review pagination, equations, figures, headers, footers and field updates in Word. Check comments and metadata for anonymity. Encryption, editing restrictions, signatures, macros, unresolved tracked changes and overly complex files are unsupported.
- 页面不上传稿件，无分析脚本。脚本、图标和字体内嵌，离线版还包含山水图。托管方会收到网页访问请求。
  No manuscript uploads or analytics. Scripts, icons and fonts are bundled. The offline edition includes the landscape as well. The web host receives ordinary page requests.

## 开发与验证 · Development and verification

Use Node.js 22 or later and Python 3.11 or later. Build from the repository root.

```sh
npm ci
npm run build
npm start
```

本地开发默认地址为 `http://127.0.0.1:3000/`。另开终端运行测试。测试使用合成稿件，输出位于被 Git 忽略的目录。

Use another terminal for the tests. Tests generate synthetic manuscripts and keep their results in ignored directories.

```sh
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
npm test
npm run test:ui
```

`src/engine.js` 调整版式并校验重新读入的文档。`src/notes.js` 负责原生注释、关系和设置。`tests/fixtures/verify.py` 用独立的 Python 解析器比对实际下载的 Word 包。页面文案和规则修改后需重新构建。

`src/engine.js` formats and checks the reloaded output. `src/notes.js` maintains native notes, relationships and settings. `tests/fixtures/verify.py` independently checks downloaded Word packages with Python. Rebuild after changing the rules or interface.

## 发布 · Deployment

只有 `docs/` 是公开试用版的发布目录。GitHub Pages 在套餐允许的情况下可选 `main` 分支和 `/docs`，仓库继续保持私有。公开页面的脚本和资源可被访客下载。发布前确认目录里没有真实文稿。第三方许可见 [licenses.txt](src/licenses.txt)。

Publish only `docs/`. Where supported by the GitHub plan, select the `main` branch and `/docs` in Pages settings. Keep the repository private. Visitors can download all public client assets. Keep real manuscripts out of the publishing folder. See the bundled third-party notices above.

[试用验证计划 · Pilot plan](PILOT.md)
