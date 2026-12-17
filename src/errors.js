const fallback = 'This document could not be processed safely. Save a new .docx copy in Word and try again.'
const tooLarge = 'This file exceeds 20 MB. Compress the images in Word and try again.'

const messages = new Map([
  ['请每次选择一篇论文。', 'Select one manuscript at a time.'],
  ['请上传 .docx 文件。旧版 .doc 可先用 Word 另存为 .docx。', 'Choose a .docx file. For an older .doc file, use Save As in Word to create a .docx copy first.'],
  ['文件超过 20 MB，请压缩图片后再试。', tooLarge],
  ['文件超过 20 MB。请先在 Word 中压缩图片。', tooLarge],
  ['无法安全处理此文稿。请用 Word 另存为标准 .docx 后重试。', fallback],
  ['无法读取此文件。请用 Word 另存为未加密的标准 .docx 再试。', 'This file could not be read. Save an unencrypted .docx copy in Word and try again.'],
  ['解压后的文档过大或结构过于复杂，请缩小文件后再试。', 'The unpacked document is too large or complex to process. Reduce the file size and try again.'],
  ['暂不支持含宏、数字签名或 ActiveX 的文档。', 'Documents containing macros, digital signatures or ActiveX controls are currently unsupported.'],
  ['请将含宏文档另存为不含宏的 .docx 后再试。', 'Save a macro-free .docx copy in Word and try again.'],
  ['检测到未处理的修订。请先在 Word 副本中逐项确认修订，再导入排版。', 'This document contains tracked changes. In a copy of the document, review and accept or reject each change in Word before importing it.'],
  ['文档中有尚未展开的嵌入内容，请先用 Word 另存为新副本。', 'Word needs to process some embedded content. Open the document in Word and save a new copy before importing it.'],
  ['此文档已限制编辑，请使用可编辑的 Word 副本。', 'Editing is restricted in this document. Choose an editable Word copy.'],
  ['文档段落或格式片段过多，请在 Word 中分篇处理。', 'This document has too many paragraphs or separately formatted text segments. Use Word to split it into smaller files.'],
  ['文档没有可排版的正文。暂不支持纯图片扫描件。', 'No body text was found. Image-only scans are currently unsupported.'],
  ['导出副本与原文的内容校验未通过，已停止下载。请保留原稿。', 'The formatted copy failed the content check against the original. The download was stopped. Keep your original file.'],
  ['注释数量不一致，已停止导出。', 'The note count changed during formatting. The export was stopped.'],
  ['文稿同时含有脚注和尾注，已保留原位置。请在 Word 中核对并统一注释类型。', 'This manuscript contains both footnotes and endnotes. They remain in their original locations. Review them in Word and choose one note type throughout.'],
  ['注释含有特殊标记或链接，无法安全转换。已保留原位置，请在 Word 中检查脚注和尾注。', 'Special markers or links prevented safe note conversion. The notes remain in their original locations. Review the footnotes and endnotes in Word.']
])

export function englishError(zh) {
  return messages.get(zh) ?? fallback
}
