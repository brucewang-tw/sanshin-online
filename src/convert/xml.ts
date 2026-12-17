/** 只夠讀 MusicXML 的小型 XML 解析器。不依賴額外套件，測試與瀏覽器走同一份程式。 */

export interface XmlNode {
  name: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

export function child(node: XmlNode | undefined, name: string): XmlNode | undefined {
  return node?.children.find((item) => item.name === name);
}

export function children(node: XmlNode | undefined, name: string): XmlNode[] {
  return node?.children.filter((item) => item.name === name) ?? [];
}

export function childText(node: XmlNode | undefined, name: string): string | undefined {
  const found = child(node, name);
  const text = found?.text.trim();
  return text ? text : undefined;
}

function decode(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function localName(raw: string): string {
  const index = raw.lastIndexOf(":");
  return index >= 0 ? raw.slice(index + 1) : raw;
}

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_:][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) {
    attrs[localName(match[1])] = decode(match[3] ?? match[4] ?? "");
  }
  return attrs;
}

export function parseXml(input: string): XmlNode {
  const src = input
    .replace(/^\uFEFF/, "")
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  const root: XmlNode = { name: "#root", attrs: {}, children: [], text: "" };
  const stack: XmlNode[] = [root];
  const re = /<\/?([A-Za-z_:][\w:.-]*)([^>]*)>/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(src))) {
    const text = src.slice(last, match.index);
    if (text) stack[stack.length - 1].text += decode(text);
    const full = match[0];
    const name = localName(match[1]);
    const closing = full.startsWith("</");
    const selfClosing = !closing && /\/\s*$/.test(match[2] ?? "");
    if (closing) {
      for (let i = stack.length - 1; i > 0; i -= 1) {
        if (stack[i].name === name) {
          stack.length = i;
          break;
        }
      }
    } else {
      const node: XmlNode = { name, attrs: parseAttrs(match[2] ?? ""), children: [], text: "" };
      stack[stack.length - 1].children.push(node);
      if (!selfClosing) stack.push(node);
    }
    last = re.lastIndex;
  }
  const tail = src.slice(last);
  if (tail) stack[stack.length - 1].text += decode(tail);
  const doc = root.children.find((item) => item.name === "score-partwise" || item.name === "score-timewise") ?? root.children[0];
  if (!doc) throw new Error("找不到 XML 的根節點");
  return doc;
}
