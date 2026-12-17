export function info(b) {
  return {
    lic: `
      <h3>${b('初投稿版式', 'Initial submission')}</h3>
      <p>${b('使用 Letter 纸（8.5 × 11 英寸），四边页边距各 1 英寸，字号 12 磅。正文、缩进引文、脚注和书目均用双倍行距。', 'Use US Letter paper (8.5 × 11 inches), 1-inch margins and 12-point type. Double-space the main text, block quotations, footnotes and bibliography.')}</p>
      <h3>${b('引文与匿名要求', 'Citations and anonymous review')}</h3>
      <p>${b('脚注和文末书目须遵循《芝加哥格式手册》第 18 版人文体例。稿件须匿名，全文含注释和书目不超过 15,000 词。', 'Include footnotes and a bibliography following the humanities style in the 18th edition of The Chicago Manual of Style. Submit an anonymous manuscript of up to 15,000 words, including notes and references.')}</p>
      <p>${b('正文中的中文人名、术语等须附汉字，期刊偏好使用繁体 Unicode 汉字。脚注和书目中不用汉字。书目中的亚洲语言题名须附括号译名。请复核译名、拼音、标点和匿名信息。', 'Include Chinese characters for Chinese names and terms in the main text, preferably traditional characters in Unicode. Omit Chinese characters from footnotes and the bibliography. In the bibliography, give translations of Asian-language titles in parentheses. Check translations, romanization, punctuation and anonymity.')}</p>
      <div class="warning">${b('官网列明 Word .doc，纸序导出 .docx。投稿前请用 Word 另存为 .doc 或向编辑部确认是否接受 .docx。请勿直接改扩展名。', 'The journal specifies Word .doc files. PaperStyle exports .docx. Before submitting, use Save As in Word to create a .doc file or ask the editors if they accept .docx. Changing the filename extension alone will not convert the file.')}</div>
      <a href="https://qingstudies.press.jhu.edu/authors" rel="noopener noreferrer" target="_blank">${b('查看期刊官网作者须知', 'Read the journal’s author guidelines')}<i data-i="ArrowUpRight"></i></a>`,
    mc: `
      <h3>${b('公开投稿要求', 'Published submission guidelines')}</h3>
      <p>${b('期刊首选 Word 文件。全文用双倍行距，采用尾注。尾注、参考文献、表格和图表分别另起页。', 'The journal prefers Word files. Double-space the manuscript and use endnotes. Start endnotes, references, tables and charts on separate pages.')}</p>
      <h3>${b('自动排版范围', 'What PaperStyle formats')}</h3>
      <p>${b('纸序应用双倍行距，尝试将 Word 原生脚注转为尾注，并为识别出的参考文献标题设置段前分页。请在 Word 中确认尾注、表格和图表是否分别另起页。', 'PaperStyle applies double spacing, converts native Word footnotes to endnotes when possible and starts recognized reference headings on a new page. In Word, check that endnotes, tables and charts each start on a separate page.')}</p>
      <div class="callout">${b('公开指南未指定字号、字体、页边距或详细引注格式。可向编辑部索取样式表，再按需调整排版设置。纸序不会把引文改写成作者与年份格式。', 'The published guidelines leave font size, typeface, margins and detailed citation style unspecified. You can request a style sheet from the editors and adjust the formatting settings. PaperStyle leaves citation wording intact and does not convert citations to author–date style.')}</div>
      <a href="https://www.sagepub.com/docs/default-source/msg/mcx.pdf" rel="noopener noreferrer" target="_blank">${b('查看 SAGE 投稿指南（PDF）', 'Read the SAGE submission guidelines (PDF)')}<i data-i="ArrowUpRight"></i></a>`,
    help: `
      <h3>${b('怎样开始？', 'How do I get started?')}</h3>
      <ol>
        <li>${b('选择一份 .docx 文稿，或点击「试用示例」。', 'Choose a .docx manuscript or select “Try sample”.')}</li>
        <li>${b('选期刊，在「排版设置」中核对字号、行距、注释和参考文献选项。切换期刊会重置这些选项。', 'Choose a journal. In “Formatting settings”, check font size, line spacing, notes and references. Switching journals resets these options.')}</li>
        <li>${b('比较原稿和排版后的文字。点击「开始排版」，查看校验结果并下载新副本。', 'Compare the original and formatted text. Select “Format manuscript”, review the verification results and download a new copy.')}</li>
      </ol>
      <h3>${b('如何识别参考文献？', 'How does PaperStyle identify references?')}</h3>
      <p>${b('将 Bibliography、References、Works Cited 或“参考文献”等标题单独放在一段，或给条目应用 Word 书目样式。每条文献单独成段。纸序保留标点、作者顺序和引文管理器的字段。请核对识别范围。', 'Put a heading such as Bibliography, References, Works Cited or 参考文献 in its own paragraph, or apply the Word Bibliography style to entries. Use one paragraph per entry. PaperStyle preserves punctuation, author order and citation manager fields. Check which paragraphs it identified as references.')}</p>
      <h3>${b('哪些内容要手动确认？', 'What should I check manually?')}</h3>
      <p>${b('仅支持转换 Word 原生注释。请复核手打上标、脚注和尾注混用的情况及特殊标记。预览连续显示文字，适当缩放标题和注释，集中展示脚注，每个区域最多显示前 400 段。请在导出的 Word 副本中核对图表、公式、域、页眉页脚和分页。', 'Only native Word notes can be converted. Check manually typed superscripts, mixed footnotes and endnotes, and special markers. The preview shows continuous text, scales headings and notes, and groups footnotes together. Each section shows up to 400 paragraphs. Review figures, tables, equations, fields, headers, footers and pagination in the exported Word copy.')}</p>
      <h3>${b('无法打开文件？', 'Why won’t my file open?')}</h3>
      <p>${b('请用 Word 保存为标准 .docx，文件大小不超过 20 MB。暂不支持加密、受保护、含宏、有未确认修订或结构过于复杂的文件。请始终保留原稿。', 'Save a standard .docx file of up to 20 MB in Word. PaperStyle cannot process encrypted or protected files, macros, unresolved tracked changes or overly complex documents. Always keep your original.')}</p>`,
    privacy: `
      <h3>${b('纸序 PaperStyle · 试用版', 'PaperStyle · Preview')}</h3>
      <p>${b('纸序是一款独立的 Word 论文排版工具，面向研究者。首版支持两本中国史研究期刊，主要功能是调整版式和校验原文。', 'PaperStyle is an independent tool for researchers formatting Word manuscripts. This first release supports two journals in Chinese history and focuses on formatting and text verification.')}</p>
      <h3>${b('稿件留在设备上', 'Your manuscript stays on your device')}</h3>
      <p>${b('浏览器在当前页面的内存中解析、排版和校验文稿。纸序不上传文稿，不保存文件名、内容或使用记录，也未接入统计服务。移除文件或关闭页面即可结束处理。下载的副本仍保存在本地。', 'Your browser reads, formats and verifies your manuscript in memory on this page. PaperStyle never uploads manuscripts, stores filenames, content or usage history, or runs analytics. Remove the file or close the page to end the session. Downloaded copies remain on your device.')}</p>
      <h3>${b('内容校验范围', 'What verification covers')}</h3>
      <p>${b('导出前，纸序重新读取副本，逐段比对正文、参考文献和注释文字，检查引文字段和注释标记。字符数按 Word 文字节点统计，包含空格，不计公式代码、自动编号和页眉页脚。版面变化可能影响页码和域显示结果。文档属性、批注和外部链接会保留，请检查匿名和隐私信息。', 'Before export, PaperStyle reopens the copy, compares the main text, references and notes paragraph by paragraph, and checks citation fields and note markers. Character counts include spaces in Word text nodes and exclude equation code, automatic numbering, headers and footers. Layout changes can affect page numbers and displayed field values. Check document properties, comments and external links for identifying or private information. These remain in the copy.')}</p>
      <p class="muted">${b('访问网页时，托管方会接收常规网络请求。期刊指南链接会打开相应出版方的网站。', 'The web host receives standard requests when you visit this page. Journal guideline links open the publishers’ websites.')}</p>`
  }
}
