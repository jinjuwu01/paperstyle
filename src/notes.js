// Move only a single, internally consistent set of native Word notes. All DOMs
// are private until every affected part has been serialized and parsed again.
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const CT = 'http://schemas.openxmlformats.org/package/2006/content-types';
const MC = 'http://schemas.openxmlformats.org/markup-compatibility/2006';
const XMLNS = 'http://www.w3.org/2000/xmlns/';
const DOC = 'word/document.xml';
const LINKS = 'word/_rels/document.xml.rels';
const TYPES = '[Content_Types].xml';

const part = type => 'word/' + type + 's.xml';
const rels = type => 'word/_rels/' + type + 's.xml.rels';
const contentType = type => 'application/vnd.openxmlformats-officedocument.wordprocessingml.' + type + 's+xml';
const attr = (node, key) => node.getAttributeNS(W, key);
const nodes = (node, name) => Array.from(node.getElementsByTagNameNS(W, name));
const regular = node => !attr(node, 'type') || attr(node, 'type') === 'normal';
const unchanged = (warning = '') => ({ converted: 0, warning });
export const MIXED = 'This manuscript has both footnotes and endnotes, so they were left where they are. Choose one note type in Word.';
export const UNSAFE = 'Special markers or links in the notes prevented a safe conversion, so the notes were left where they are. Check the footnotes and endnotes in Word.';

function check(condition) {
  if (!condition) throw new Error('Unsupported note structure');
}

function read(bytes, ns, root) {
  const xml = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
  check(!/<!DOCTYPE/i.test(xml));
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  check(doc.documentElement.namespaceURI === ns && doc.documentElement.localName === root &&
    !doc.getElementsByTagName('parsererror').length);
  return doc;
}

function pack(doc) {
  const bytes = new TextEncoder().encode(new XMLSerializer().serializeToString(doc));
  read(bytes, doc.documentElement.namespaceURI, doc.documentElement.localName);
  return bytes;
}

function rename(node, name) {
  const next = node.ownerDocument.createElementNS(W, 'w:' + name);
  for (const a of node.attributes) next.setAttributeNS(a.namespaceURI, a.name, a.value);
  while (node.firstChild) next.append(node.firstChild);
  node.replaceWith(next);
  return next;
}

function notesOf(doc, type) {
  const notes = [...doc.documentElement.children];
  const ids = new Set();
  for (const n of notes) {
    check(n.namespaceURI === W && n.localName === type);
    const id = attr(n, 'id');
    check(/^-?\d+$/.test(id) && !ids.has(Number(id)));
    ids.add(Number(id));
    check(regular(n) ? Number(id) >= 0 :
      ['separator', 'continuationSeparator', 'continuationNotice'].includes(attr(n, 'type')));
  }
  return notes;
}

// Imported XML may use namespace prefixes in attribute *values* (mc:Ignorable,
// mc:Requires). XMLSerializer cannot infer those from the element names.
function copyNamespaces(from, to) {
  for (const a of from.attributes) {
    if (a.namespaceURI !== XMLNS) continue;
    check(!to.hasAttribute(a.name) || to.getAttribute(a.name) === a.value);
    to.setAttributeNS(XMLNS, a.name, a.value);
  }
  const ignored = [to, from].map(root => root.getAttributeNS(MC, 'Ignorable')).filter(Boolean);
  if (ignored.length) {
    to.setAttributeNS(MC, 'mc:Ignorable', [...new Set(ignored.join(' ').split(/\s+/))].join(' '));
  }
}

function register(files, changes, source, target) {
  const rel = read(files[LINKS], REL, 'Relationships');
  const ct = read(files[TYPES], CT, 'Types');
  const links = [...rel.documentElement.children];
  const overrides = [...ct.getElementsByTagNameNS(CT, 'Override')];
  const ids = new Set(links.map(n => n.getAttribute('Id')));
  for (const name of [source, target]) {
    const path = part(name);
    const linksForType = links.filter(l => l.getAttribute('Type') === R + '/' + name + 's');
    const declarations = overrides.filter(n => n.getAttribute('PartName') === '/' + path);
    if (files[path]) {
      check(linksForType.length === 1 && [null,'Internal'].includes(linksForType[0].getAttribute('TargetMode')));
      check([name + 's.xml', './' + name + 's.xml', '/' + path].includes(linksForType[0].getAttribute('Target')));
      check(declarations.length === 1 && declarations[0].getAttribute('ContentType') === contentType(name));
      continue;
    }
    check(name === target && !linksForType.length && !declarations.length);
    const link = rel.createElementNS(REL, 'Relationship');
    let i = ids.size + 1;
    while (ids.has('rId' + i)) i++;
    link.setAttribute('Id', 'rId' + i);
    link.setAttribute('Type', R + '/' + name + 's');
    link.setAttribute('Target', name + 's.xml');
    rel.documentElement.append(link);
    const def = ct.createElementNS(CT, 'Override');
    def.setAttribute('PartName', '/' + path);
    def.setAttribute('ContentType', contentType(name));
    ct.documentElement.append(def);
    changes[LINKS] = pack(rel);
    changes[TYPES] = pack(ct);
  }
}

// A notes part can be present without the corresponding settings element.
// Respect existing numbering; prefer decimal markers for a newly created part.
function settings(files, changes, source, target, separators) {
  const path = 'word/settings.xml';
  if (!files[path]) return true;
  const doc = read(files[path], W, 'settings');
  const root = doc.documentElement;
  const prop = name => doc.createElementNS(W, 'w:' + name);
  const from = nodes(root, source + 'Pr')[0];
  let to = nodes(root, target + 'Pr')[0];
  if (!to) {
    to = prop(target + 'Pr');
    // In CT_Settings, footnotePr and endnotePr precede compat and docVars.
    const later = new Set(('compat docVars rsids mathPr uiCompat97To2003 attachedSchema themeFontLang ' +
      'clrSchemeMapping doNotIncludeSubdocsInStats doNotAutoCompressPictures forceUpgrade captions ' +
      'readModeInkLockDown smartTagType schemaLibrary shapeDefaults doNotEmbedSmartTags decimalSymbol listSeparator').split(' '));
    const next = from ? (target === 'endnote' ? from.nextSibling : from) :
      [...root.children].find(n => later.has(n.localName));
    root.insertBefore(to, next || null);
    const fmt = prop('numFmt');
    fmt.setAttributeNS(W, 'w:val', 'decimal');
    to.append(fmt);
  }
  if (target === 'endnote') {
    const pos = nodes(to, 'pos')[0] || prop('pos');
    pos.setAttributeNS(W, 'w:val', 'docEnd');
    to.prepend(pos);
  }
  const ids = new Set(separators.map(n => attr(n, 'id')));
  for (const ref of nodes(to, target)) check(ids.delete(attr(ref, 'id')));
  for (const id of ids) {
    const ref = prop(target);
    ref.setAttributeNS(W, 'w:id', id);
    to.append(ref);
  }
  changes[path] = pack(doc);
  return nodes(to, 'numFmt').every(n => attr(n, 'val') === 'decimal');
}

// Some readers take the numbering only from sectPr. Mirror the default there,
// keeping any explicit section-level numbering and all header/footer references.
function decimalSections(doc, target) {
  const before = new Set(['headerReference', 'footerReference']);
  if (target === 'endnote') before.add('footnotePr');
  for (const section of nodes(doc, 'sectPr')) {
    const children = [...section.children];
    if (children.some(n => n.localName === target + 'Pr')) continue;
    const prop = doc.createElementNS(W, 'w:' + target + 'Pr');
    const fmt = doc.createElementNS(W, 'w:numFmt');
    fmt.setAttributeNS(W, 'w:val', 'decimal');
    prop.append(fmt);
    section.insertBefore(prop, children.find(n => !before.has(n.localName)) || null);
  }
}

// The two parts share their parent directory, so relative links remain valid.
// Reject existing target links and custom linked separators instead of guessing
// how to resolve relationship ID collisions.
function moveLinks(files, changes, source, target, entries) {
  const dest = rels(target);
  const old = rels(source);
  if (files[dest]) check(!read(files[dest], REL, 'Relationships').documentElement.childElementCount);
  const rel = files[old] && read(files[old], REL, 'Relationships');
  const ids = new Set(rel ? [...rel.documentElement.children].map(n => n.getAttribute('Id')) : []);
  for (const n of entries) {
    for (const el of [n, ...n.getElementsByTagName('*')]) {
      for (const a of el.attributes) {
        if (a.namespaceURI === R) check(regular(n) && ids.has(a.value));
      }
    }
  }
  if (ids.size) {
    changes[dest] = files[old];
    rel.documentElement.replaceChildren();
    changes[old] = pack(rel);
  }
}

export function convertNotes(files, target) {
  try {
    check(target === 'footnote' || target === 'endnote');
    const source = target === 'footnote' ? 'endnote' : 'footnote';
    const doc = read(files[DOC], W, 'document');
    const refs = nodes(doc, source + 'Reference');
    if (!files[part(source)] && !refs.length) return unchanged();
    const from = read(files[part(source)], W, source + 's');
    const original = notesOf(from, source);
    const entries = original.filter(regular);
    if (!entries.length && !refs.length) return unchanged();

    const existing = files[part(target)];
    const to = existing ? read(existing, W, target + 's') : from.cloneNode(true);
    if (!existing) {
      // Duplicate only the standard separators, never authored text.
      for (const n of [...to.documentElement.children]) {
        if (regular(n)) n.remove();
        else {
          check(!n.textContent.trim() && !nodes(n,'drawing').length && !nodes(n,'pict').length);
          rename(n, target);
        }
      }
      rename(to.documentElement, target + 's');
    }
    const destination = notesOf(to, target);
    if (nodes(doc, target + 'Reference').length || destination.some(regular)) {
      return unchanged(MIXED);
    }
    const occupied = new Set(destination.map(n => Number(attr(n, 'id'))));
    const pending = new Set(entries.map(n => attr(n, 'id')));
    for (const marker of refs) {
      check(pending.delete(attr(marker, 'id')));
      check(!['true','1','on'].includes(attr(marker, 'customMarkFollows')));
    }
    check(!pending.size);
    const changes = {};
    register(files, changes, source, target);
    if (settings(files, changes, source, target, destination)) decimalSections(doc, target);
    moveLinks(files, changes, source, target, original);
    copyNamespaces(from.documentElement, to.documentElement);

    // Keep paragraph/run style IDs, including localized styles. They are global
    // to the package and remain valid in both parts. Only native markers move.
    for (const n of entries) {
      check(!occupied.has(Number(attr(n, 'id'))));
      const marks = nodes(n, source + 'Ref');
      check(marks.length === 1 && !nodes(n, target + 'Ref').length);
      rename(marks[0], target + 'Ref');
      const entry = rename(n, target);
      to.documentElement.append(to.adoptNode(entry));
    }
    for (const marker of refs) rename(marker, target + 'Reference');
    changes[DOC] = pack(doc);
    changes[part(source)] = pack(from);
    changes[part(target)] = pack(to);
    Object.assign(files, changes);
    return { converted: entries.length, warning: '' };
  } catch {
    return unchanged(UNSAFE);
  }
}
