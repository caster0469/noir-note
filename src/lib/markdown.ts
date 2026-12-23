import type { WritingMode } from "../types/vault";

export interface FrontmatterBlock {
  kind: "entry" | "comment" | "blank";
  key?: string;
  rawLines: string[];
}

export interface NoteFrontmatter {
  id: string;
  title: string;
  writingMode: WritingMode;
  linkedPdf: string | null;
  tags: string[];
  updatedAt: string;
  hasFrontmatter: boolean;
  /** Original top-level YAML blocks kept in order so unknown keys & comments survive round-trips. */
  rawBlocks: FrontmatterBlock[];
  /** Preserved key aliases encountered in source frontmatter (e.g. writing_mode vs writingMode). */
  keyMap: Partial<Record<"id" | "title" | "writingMode" | "linkedPdf" | "tags" | "updatedAt", string>>;
}

export interface ParsedNoteDocument {
  frontmatter: NoteFrontmatter;
  body: string;
}

export interface TipTapMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface TipTapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
  marks?: TipTapMark[];
  text?: string;
}

export interface TipTapDoc extends TipTapNode {
  type: "doc";
  content: TipTapNode[];
}

function unquoteYaml(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === "string") {
        return parsed;
      }
    } catch {
      return trimmed.slice(1, -1);
    }
    return trimmed.slice(1, -1);
  }
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }
  return trimmed;
}

function yamlQuote(value: string): string {
  return JSON.stringify(value);
}

function parseInlineYamlList(raw: string): string[] {
  const inner = raw.trim();
  if (!inner.startsWith("[") || !inner.endsWith("]")) {
    return [];
  }
  const content = inner.slice(1, -1);
  const items: string[] = [];
  let current = "";
  let inQuote: '"' | "'" | null = null;
  let escaped = false;

  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i];
    if (inQuote) {
      if (escaped) {
        current += ch;
        escaped = false;
      } else if (ch === "\\" && inQuote === '"') {
        current += ch;
        escaped = true;
      } else if (ch === inQuote) {
        current += ch;
        inQuote = null;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      inQuote = ch;
      current += ch;
    } else if (ch === ",") {
      const val = unquoteYaml(current);
      if (val) {
        items.push(val);
      }
      current = "";
    } else {
      current += ch;
    }
  }

  const tail = unquoteYaml(current);
  if (tail) {
    items.push(tail);
  }
  return items;
}

function formatYamlTags(tags: string[]): string {
  if (tags.length === 0) {
    return "[]";
  }
  return `[${tags.map((tag) => yamlQuote(tag)).join(", ")}]`;
}

function normalizeWritingMode(raw: string | undefined): WritingMode {
  return raw?.trim().toLowerCase() === "vertical" ? "vertical" : "horizontal";
}

function parseFrontmatterBlocks(lines: string[]): FrontmatterBlock[] {
  const blocks: FrontmatterBlock[] = [];
  let currentEntry: FrontmatterBlock | null = null;

  for (const line of lines) {
    const keyMatch = /^([A-Za-z0-9_-]+)\s*:/.exec(line);
    if (keyMatch) {
      currentEntry = {
        kind: "entry",
        key: keyMatch[1],
        rawLines: [line],
      };
      blocks.push(currentEntry);
      continue;
    }

    const trimmed = line.trim();
    if (trimmed === "") {
      if (currentEntry) {
        currentEntry.rawLines.push(line);
      } else {
        blocks.push({ kind: "blank", rawLines: [line] });
      }
      continue;
    }

    if (trimmed.startsWith("#") && !/^\s+/.test(line)) {
      currentEntry = null;
      blocks.push({ kind: "comment", rawLines: [line] });
      continue;
    }

    if (currentEntry) {
      currentEntry.rawLines.push(line);
    } else {
      blocks.push({ kind: "comment", rawLines: [line] });
    }
  }

  return blocks;
}

function parseTagsFromBlock(block: FrontmatterBlock): string[] {
  const firstLine = block.rawLines[0] ?? "";
  const colonIdx = firstLine.indexOf(":");
  const inlineVal = colonIdx >= 0 ? firstLine.slice(colonIdx + 1).trim() : "";

  if (inlineVal.startsWith("[") && inlineVal.endsWith("]")) {
    return parseInlineYamlList(inlineVal);
  }
  if (inlineVal.length > 0 && inlineVal !== "null" && inlineVal !== "~") {
    return [unquoteYaml(inlineVal)];
  }

  const tags: string[] = [];
  for (let i = 1; i < block.rawLines.length; i += 1) {
    const trimmed = block.rawLines[i].trim();
    if (trimmed.startsWith("- ")) {
      const value = unquoteYaml(trimmed.slice(2));
      if (value) {
        tags.push(value);
      }
    }
  }
  return tags;
}

function readScalarValue(block: FrontmatterBlock): string {
  const firstLine = block.rawLines[0] ?? "";
  const colonIdx = firstLine.indexOf(":");
  if (colonIdx < 0) {
    return "";
  }
  return firstLine.slice(colonIdx + 1).trim();
}

export function parseNoteMarkdown(raw: string): ParsedNoteDocument {
  const normalized = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const defaultFrontmatter: NoteFrontmatter = {
    id: "",
    title: "",
    writingMode: "horizontal",
    linkedPdf: null,
    tags: [],
    updatedAt: "",
    hasFrontmatter: false,
    rawBlocks: [],
    keyMap: {},
  };

  if (!normalized.startsWith("---\n") && normalized !== "---") {
    return {
      frontmatter: defaultFrontmatter,
      body: normalized,
    };
  }

  const lines = normalized.split("\n");
  if (lines[0].trimEnd() !== "---") {
    return {
      frontmatter: defaultFrontmatter,
      body: normalized,
    };
  }

  let closingIndex = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === "---") {
      closingIndex = i;
      break;
    }
  }

  if (closingIndex === -1) {
    return {
      frontmatter: defaultFrontmatter,
      body: normalized,
    };
  }

  const fmLines = lines.slice(1, closingIndex);
  const bodyLines = lines.slice(closingIndex + 1);
  // Drop a single blank separator line between closing `---` and body content.
  if (bodyLines[0] === "") {
    bodyLines.shift();
  }

  const rawBlocks = parseFrontmatterBlocks(fmLines);
  const frontmatter: NoteFrontmatter = {
    ...defaultFrontmatter,
    hasFrontmatter: true,
    rawBlocks,
    keyMap: {},
  };

  for (const block of rawBlocks) {
    if (block.kind !== "entry" || !block.key) {
      continue;
    }
    const rawScalar = readScalarValue(block);
    switch (block.key) {
      case "id":
        frontmatter.id = unquoteYaml(rawScalar);
        frontmatter.keyMap.id = block.key;
        break;
      case "title":
        frontmatter.title = unquoteYaml(rawScalar);
        frontmatter.keyMap.title = block.key;
        break;
      case "writingMode":
      case "writing_mode":
        frontmatter.writingMode = normalizeWritingMode(unquoteYaml(rawScalar));
        frontmatter.keyMap.writingMode = block.key;
        break;
      case "linkedPdf":
      case "linked_pdf": {
        if (rawScalar === "" || rawScalar === "null" || rawScalar === "~") {
          frontmatter.linkedPdf = null;
        } else {
          frontmatter.linkedPdf = unquoteYaml(rawScalar);
        }
        frontmatter.keyMap.linkedPdf = block.key;
        break;
      }
      case "tags":
        frontmatter.tags = parseTagsFromBlock(block);
        frontmatter.keyMap.tags = block.key;
        break;
      case "updatedAt":
      case "updated_at":
        frontmatter.updatedAt = unquoteYaml(rawScalar);
        frontmatter.keyMap.updatedAt = block.key;
        break;
      default:
        // Unknown keys remain untouched in rawBlocks.
        break;
    }
  }

  return {
    frontmatter,
    body: bodyLines.join("\n"),
  };
}

export function serializeNoteMarkdown(doc: ParsedNoteDocument): string {
  const { frontmatter, body } = doc;
  const idKey = frontmatter.keyMap.id ?? "id";
  const titleKey = frontmatter.keyMap.title ?? "title";
  const writingModeKey = frontmatter.keyMap.writingMode ?? "writingMode";
  const linkedPdfKey = frontmatter.keyMap.linkedPdf ?? "linkedPdf";
  const tagsKey = frontmatter.keyMap.tags ?? "tags";
  const updatedAtKey = frontmatter.keyMap.updatedAt ?? "updatedAt";

  const managedValues: Record<string, string> = {
    [idKey]: `${idKey}: ${frontmatter.id}`,
    [titleKey]: `${titleKey}: ${yamlQuote(frontmatter.title)}`,
    [writingModeKey]: `${writingModeKey}: ${frontmatter.writingMode}`,
    [tagsKey]: `${tagsKey}: ${formatYamlTags(frontmatter.tags)}`,
    [updatedAtKey]: `${updatedAtKey}: ${frontmatter.updatedAt}`,
  };

  if (frontmatter.linkedPdf !== null || frontmatter.keyMap.linkedPdf !== undefined) {
    managedValues[linkedPdfKey] = `${linkedPdfKey}: ${
      frontmatter.linkedPdf === null ? "null" : yamlQuote(frontmatter.linkedPdf)
    }`;
  }

  const emittedKeys = new Set<string>();
  const outLines: string[] = [];

  for (const block of frontmatter.rawBlocks) {
    if (block.kind === "entry" && block.key && Object.prototype.hasOwnProperty.call(managedValues, block.key)) {
      outLines.push(managedValues[block.key]);
      emittedKeys.add(block.key);
    } else {
      outLines.push(...block.rawLines);
    }
  }

  const orderedDefaults = [idKey, titleKey, writingModeKey, linkedPdfKey, tagsKey, updatedAtKey];
  for (const key of orderedDefaults) {
    if (!emittedKeys.has(key) && Object.prototype.hasOwnProperty.call(managedValues, key)) {
      outLines.push(managedValues[key]);
      emittedKeys.add(key);
    }
  }

  const cleanBody = body.replace(/\r\n/g, "\n").replace(/\n+$/, "");
  const header = `---\n${outLines.join("\n")}\n---`;
  if (!cleanBody) {
    return `${header}\n`;
  }
  return `${header}\n\n${cleanBody}\n`;
}

/**
 * Strip a leading `# <title>` heading when it matches the frontmatter title
 * (e.g. notes freshly scaffolded by `vault.rs`), avoiding a duplicated H1 above
 * the editable title field.
 */
export function stripLeadingMatchingHeading(body: string, title: string): string {
  const normalizedTitle = title.trim();
  if (!normalizedTitle) {
    return body;
  }
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  let firstNonEmpty = 0;
  while (firstNonEmpty < lines.length && lines[firstNonEmpty].trim() === "") {
    firstNonEmpty += 1;
  }
  if (firstNonEmpty >= lines.length) {
    return "";
  }
  const headingMatch = /^#\s+(.+?)\s*$/.exec(lines[firstNonEmpty]);
  if (!headingMatch || headingMatch[1].trim() !== normalizedTitle) {
    return body;
  }
  let restStart = firstNonEmpty + 1;
  while (restStart < lines.length && lines[restStart].trim() === "") {
    restStart += 1;
  }
  return lines.slice(restStart).join("\n");
}

// --- Inline Markdown <-> TipTap nodes ---

function appendTextNode(nodes: TipTapNode[], text: string, marks: TipTapMark[]) {
  if (!text) {
    return;
  }
  const prev = nodes[nodes.length - 1];
  const prevMarksKey = prev?.marks ? JSON.stringify(prev.marks) : "";
  const marksKey = marks.length > 0 ? JSON.stringify(marks) : "";
  if (prev && prev.type === "text" && prevMarksKey === marksKey) {
    prev.text = `${prev.text ?? ""}${text}`;
    return;
  }
  const node: TipTapNode = { type: "text", text };
  if (marks.length > 0) {
    node.marks = marks.map((m) => ({ ...m }));
  }
  nodes.push(node);
}

function hasMark(marks: TipTapMark[], type: string): boolean {
  return marks.some((m) => m.type === type);
}

function withMark(marks: TipTapMark[], type: string): TipTapMark[] {
  return hasMark(marks, type) ? marks : [...marks, { type }];
}

function parseInlineMarkdown(input: string, activeMarks: TipTapMark[] = []): TipTapNode[] {
  const nodes: TipTapNode[] = [];
  let i = 0;

  while (i < input.length) {
    // Inline code span: `...`
    if (input[i] === "`") {
      const close = input.indexOf("`", i + 1);
      if (close > i + 1) {
        appendTextNode(nodes, input.slice(i + 1, close), withMark(activeMarks, "code"));
        i = close + 1;
        continue;
      }
    }

    // HTML <mark>...</mark>
    if (input.startsWith("<mark>", i)) {
      const close = input.indexOf("</mark>", i + 6);
      if (close !== -1) {
        nodes.push(...parseInlineMarkdown(input.slice(i + 6, close), withMark(activeMarks, "highlight")));
        i = close + 7;
        continue;
      }
    }

    // Highlight: ==...==
    if (input.startsWith("==", i)) {
      const close = input.indexOf("==", i + 2);
      if (close > i + 2) {
        nodes.push(...parseInlineMarkdown(input.slice(i + 2, close), withMark(activeMarks, "highlight")));
        i = close + 2;
        continue;
      }
    }

    // Bold+Italic: ***...***
    if (input.startsWith("***", i)) {
      const close = input.indexOf("***", i + 3);
      if (close > i + 3) {
        nodes.push(
          ...parseInlineMarkdown(
            input.slice(i + 3, close),
            withMark(withMark(activeMarks, "bold"), "italic")
          )
        );
        i = close + 3;
        continue;
      }
    }

    // Bold: **...**
    if (input.startsWith("**", i)) {
      const close = input.indexOf("**", i + 2);
      if (close > i + 2) {
        nodes.push(...parseInlineMarkdown(input.slice(i + 2, close), withMark(activeMarks, "bold")));
        i = close + 2;
        continue;
      }
    }

    // Strike: ~~...~~
    if (input.startsWith("~~", i)) {
      const close = input.indexOf("~~", i + 2);
      if (close > i + 2) {
        nodes.push(...parseInlineMarkdown(input.slice(i + 2, close), withMark(activeMarks, "strike")));
        i = close + 2;
        continue;
      }
    }

    // Italic: *...*
    if (input[i] === "*" && input[i + 1] !== " " && input[i + 1] !== "*") {
      const close = input.indexOf("*", i + 1);
      if (close > i + 1 && input[close - 1] !== " ") {
        nodes.push(...parseInlineMarkdown(input.slice(i + 1, close), withMark(activeMarks, "italic")));
        i = close + 1;
        continue;
      }
    }

    // Italic: _..._ (respect word boundaries)
    if (
      input[i] === "_" &&
      input[i + 1] !== " " &&
      input[i + 1] !== "_" &&
      (i === 0 || !/[A-Za-z0-9]/.test(input[i - 1]))
    ) {
      const close = input.indexOf("_", i + 1);
      if (
        close > i + 1 &&
        input[close - 1] !== " " &&
        (close + 1 === input.length || !/[A-Za-z0-9]/.test(input[close + 1]))
      ) {
        nodes.push(...parseInlineMarkdown(input.slice(i + 1, close), withMark(activeMarks, "italic")));
        i = close + 1;
        continue;
      }
    }

    // Backslash escape
    if (input[i] === "\\" && i + 1 < input.length && /[\\`*_{}[\]()#+\-.!~=|]/.test(input[i + 1])) {
      appendTextNode(nodes, input[i + 1], activeMarks);
      i += 2;
      continue;
    }

    appendTextNode(nodes, input[i], activeMarks);
    i += 1;
  }

  return nodes;
}

function serializeInlineNodes(nodes: TipTapNode[] | undefined): string {
  if (!nodes || nodes.length === 0) {
    return "";
  }
  return nodes
    .map((node) => {
      if (node.type === "hardBreak") {
        return "  \n";
      }
      if (node.type !== "text") {
        return serializeInlineNodes(node.content);
      }
      let out = node.text ?? "";
      const marks = node.marks ?? [];
      if (hasMark(marks, "code")) {
        return `\`${out}\``;
      }
      // Apply inner-to-outer marks consistently.
      if (hasMark(marks, "italic")) {
        out = `*${out}*`;
      }
      if (hasMark(marks, "bold")) {
        out = `**${out}**`;
      }
      if (hasMark(marks, "strike")) {
        out = `~~${out}~~`;
      }
      if (hasMark(marks, "highlight")) {
        out = `==${out}==`;
      }
      return out;
    })
    .join("");
}

// --- Block Markdown -> TipTap JSON ---

const HR_REGEX = /^ {0,3}(?:(\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/;
const HEADING_REGEX = /^(#{1,6})\s+(.*?)\s*$/;
const FENCE_OPEN_REGEX = /^```([^\s`]*)\s*$/;
const TASK_ITEM_REGEX = /^(\s*)[-*+]\s+\[([ xX])\]\s*(.*)$/;
const BULLET_ITEM_REGEX = /^(\s*)[-*+]\s+(.*)$/;
const ORDERED_ITEM_REGEX = /^(\s*)\d+\.\s+(.*)$/;
const DIRECTIVE_SINGLE_LINE_REGEX = /^:::([a-zA-Z0-9_-]+)(.*?)\s*:::\s*$/;
const DIRECTIVE_OPEN_REGEX = /^:::([a-zA-Z0-9_-]+)(.*)$/;

function getIndentWidth(rawIndent: string): number {
  let width = 0;
  for (const ch of rawIndent) {
    width += ch === "\t" ? 2 : 1;
  }
  return width;
}

function makeParagraph(text?: string): TipTapNode {
  if (!text) {
    return { type: "paragraph" };
  }
  const content = parseInlineMarkdown(text);
  return content.length > 0 ? { type: "paragraph", content } : { type: "paragraph" };
}

function parseDiagramId(meta: string): string | null {
  const match = /\bid\s*=\s*"([^"]+)"/.exec(meta) ?? /\bid\s*=\s*'([^']+)'/.exec(meta);
  return match ? match[1] : null;
}

function parseListBlock(lines: string[], startIndex: number): { node: TipTapNode; nextIndex: number } {
  const firstLine = lines[startIndex];
  const taskMatch = TASK_ITEM_REGEX.exec(firstLine);
  const bulletMatch = !taskMatch ? BULLET_ITEM_REGEX.exec(firstLine) : null;
  const orderedMatch = !taskMatch && !bulletMatch ? ORDERED_ITEM_REGEX.exec(firstLine) : null;

  const listKind = taskMatch ? "taskList" : orderedMatch ? "orderedList" : "bulletList";
  const baseIndent = getIndentWidth((taskMatch ?? bulletMatch ?? orderedMatch)?.[1] ?? "");

  const items: TipTapNode[] = [];
  let i = startIndex;

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") {
      // Peek ahead: if next non-empty line is a continuation of the same list type at baseIndent, keep going.
      let peek = i + 1;
      while (peek < lines.length && lines[peek].trim() === "") {
        peek += 1;
      }
      if (peek >= lines.length) {
        break;
      }
      const nextLine = lines[peek];
      const matchesSame =
        listKind === "taskList"
          ? TASK_ITEM_REGEX.test(nextLine)
          : listKind === "orderedList"
            ? ORDERED_ITEM_REGEX.test(nextLine)
            : BULLET_ITEM_REGEX.test(nextLine) && !TASK_ITEM_REGEX.test(nextLine);
      if (!matchesSame) {
        break;
      }
      i = peek;
      continue;
    }

    const tMatch = TASK_ITEM_REGEX.exec(line);
    const bMatch = !tMatch ? BULLET_ITEM_REGEX.exec(line) : null;
    const oMatch = !tMatch && !bMatch ? ORDERED_ITEM_REGEX.exec(line) : null;

    const match = listKind === "taskList" ? tMatch : listKind === "orderedList" ? oMatch : bMatch;
    if (!match) {
      break;
    }
    const indent = getIndentWidth(match[1]);
    if (indent < baseIndent) {
      break;
    }
    if (indent > baseIndent) {
      // Nested list belongs to the previous list item.
      const nested = parseListBlock(lines, i);
      const prevItem = items[items.length - 1];
      if (prevItem) {
        prevItem.content = [...(prevItem.content ?? []), nested.node];
      } else {
        items.push({
          type: listKind === "taskList" ? "taskItem" : "listItem",
          ...(listKind === "taskList" ? { attrs: { checked: false } } : {}),
          content: [nested.node],
        });
      }
      i = nested.nextIndex;
      continue;
    }

    if (listKind === "taskList" && tMatch) {
      const checked = tMatch[2].toLowerCase() === "x";
      items.push({
        type: "taskItem",
        attrs: { checked },
        content: [makeParagraph(tMatch[3])],
      });
    } else {
      const itemText = (bMatch ?? oMatch)?.[2] ?? "";
      items.push({
        type: "listItem",
        content: [makeParagraph(itemText)],
      });
    }
    i += 1;

    // Consume immediately following nested list lines at deeper indentation.
    while (i < lines.length) {
      const next = lines[i];
      const nextMatch = TASK_ITEM_REGEX.exec(next) ?? BULLET_ITEM_REGEX.exec(next) ?? ORDERED_ITEM_REGEX.exec(next);
      if (nextMatch && getIndentWidth(nextMatch[1]) > baseIndent) {
        const nested = parseListBlock(lines, i);
        items[items.length - 1].content = [...(items[items.length - 1].content ?? []), nested.node];
        i = nested.nextIndex;
      } else {
        break;
      }
    }
  }

  return {
    node: { type: listKind, content: items },
    nextIndex: i,
  };
}

function parseBlockLines(lines: string[]): TipTapNode[] {
  const blocks: TipTapNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === "") {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = FENCE_OPEN_REGEX.exec(line.trim());
    if (fenceMatch) {
      const language = fenceMatch[1] || null;
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== "```") {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim() === "```") {
        i += 1;
      }
      const codeText = codeLines.join("\n");
      blocks.push({
        type: "codeBlock",
        ...(language ? { attrs: { language } } : {}),
        content: codeText ? [{ type: "text", text: codeText }] : [],
      });
      continue;
    }

    // Single-line directive: e.g. :::diagram{id="..."} :::
    const singleDir = DIRECTIVE_SINGLE_LINE_REGEX.exec(line.trim());
    if (singleDir) {
      const name = singleDir[1];
      const meta = singleDir[2].trim();
      const raw = line.trim();
      if (name === "diagram") {
        blocks.push({
          type: "diagramDirective",
          attrs: { id: parseDiagramId(meta), raw },
        });
      } else if (name === "callout") {
        blocks.push({
          type: "callout",
          attrs: { meta },
          content: [makeParagraph("")],
        });
      } else {
        blocks.push({
          type: "rawDirective",
          attrs: { name, raw },
        });
      }
      i += 1;
      continue;
    }

    // Multi-line directive: :::callout ... :::, :::diagram{id="..."} ... :::, or unknown :::name ... :::
    const openDir = DIRECTIVE_OPEN_REGEX.exec(line.trim());
    if (openDir && line.trim() !== ":::") {
      const name = openDir[1];
      const meta = openDir[2].trim();
      const rawLines = [line];
      const innerLines: string[] = [];
      let closed = false;
      i += 1;
      while (i < lines.length) {
        if (lines[i].trim() === ":::") {
          rawLines.push(lines[i]);
          closed = true;
          i += 1;
          break;
        }
        rawLines.push(lines[i]);
        innerLines.push(lines[i]);
        i += 1;
      }

      if (closed) {
        if (name === "callout") {
          const innerBlocks = parseBlockLines(innerLines);
          blocks.push({
            type: "callout",
            attrs: { meta },
            content: innerBlocks.length > 0 ? innerBlocks : [makeParagraph("")],
          });
        } else if (name === "diagram") {
          blocks.push({
            type: "diagramDirective",
            attrs: { id: parseDiagramId(meta), raw: rawLines.join("\n") },
          });
        } else {
          blocks.push({
            type: "rawDirective",
            attrs: { name, raw: rawLines.join("\n") },
          });
        }
        continue;
      }

      // Unclosed directive falls back to preserving its lines as paragraphs.
      for (const fallbackLine of rawLines) {
        if (fallbackLine.trim() !== "") {
          blocks.push(makeParagraph(fallbackLine));
        }
      }
      continue;
    }

    // Horizontal rule
    if (HR_REGEX.test(line)) {
      blocks.push({ type: "horizontalRule" });
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = HEADING_REGEX.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = parseInlineMarkdown(headingMatch[2]);
      blocks.push({
        type: "heading",
        attrs: { level },
        ...(content.length > 0 ? { content } : {}),
      });
      i += 1;
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith(">")) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      const innerBlocks = parseBlockLines(quoteLines);
      blocks.push({
        type: "blockquote",
        content: innerBlocks.length > 0 ? innerBlocks : [makeParagraph("")],
      });
      continue;
    }

    // Lists (task, bullet, ordered)
    if (TASK_ITEM_REGEX.test(line) || BULLET_ITEM_REGEX.test(line) || ORDERED_ITEM_REGEX.test(line)) {
      const { node, nextIndex } = parseListBlock(lines, i);
      blocks.push(node);
      i = nextIndex;
      continue;
    }

    // Paragraph (join consecutive plain lines with hardBreak)
    const paraLines: string[] = [line];
    i += 1;
    while (i < lines.length) {
      const next = lines[i];
      if (
        next.trim() === "" ||
        HEADING_REGEX.test(next) ||
        HR_REGEX.test(next) ||
        FENCE_OPEN_REGEX.test(next.trim()) ||
        DIRECTIVE_OPEN_REGEX.test(next.trim()) ||
        next.trimStart().startsWith(">") ||
        TASK_ITEM_REGEX.test(next) ||
        BULLET_ITEM_REGEX.test(next) ||
        ORDERED_ITEM_REGEX.test(next)
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }

    const content: TipTapNode[] = [];
    paraLines.forEach((pLine, idx) => {
      if (idx > 0) {
        content.push({ type: "hardBreak" });
      }
      content.push(...parseInlineMarkdown(pLine));
    });
    blocks.push(content.length > 0 ? { type: "paragraph", content } : { type: "paragraph" });
  }

  return blocks;
}

export function markdownToTipTapJson(markdown: string): TipTapDoc {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks = parseBlockLines(lines);
  return {
    type: "doc",
    content: blocks.length > 0 ? blocks : [{ type: "paragraph" }],
  };
}

// --- TipTap JSON -> HTML ---

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderNodeToHtml(node: TipTapNode): string {
  switch (node.type) {
    case "doc":
      return (node.content ?? []).map(renderNodeToHtml).join("");
    case "text": {
      let html = escapeHtml(node.text ?? "");
      for (const mark of node.marks ?? []) {
        if (mark.type === "bold") html = `<strong>${html}</strong>`;
        else if (mark.type === "italic") html = `<em>${html}</em>`;
        else if (mark.type === "strike") html = `<s>${html}</s>`;
        else if (mark.type === "code") html = `<code>${html}</code>`;
        else if (mark.type === "highlight") html = `<mark>${html}</mark>`;
      }
      return html;
    }
    case "hardBreak":
      return "<br>";
    case "paragraph":
      return `<p>${(node.content ?? []).map(renderNodeToHtml).join("")}</p>`;
    case "heading": {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
      return `<h${level}>${(node.content ?? []).map(renderNodeToHtml).join("")}</h${level}>`;
    }
    case "bulletList":
      return `<ul>${(node.content ?? []).map(renderNodeToHtml).join("")}</ul>`;
    case "orderedList":
      return `<ol>${(node.content ?? []).map(renderNodeToHtml).join("")}</ol>`;
    case "listItem":
      return `<li>${(node.content ?? []).map(renderNodeToHtml).join("")}</li>`;
    case "taskList":
      return `<ul data-type="taskList">${(node.content ?? []).map(renderNodeToHtml).join("")}</ul>`;
    case "taskItem": {
      const checked = Boolean(node.attrs?.checked);
      return `<li data-type="taskItem" data-checked="${checked}">${(node.content ?? [])
        .map(renderNodeToHtml)
        .join("")}</li>`;
    }
    case "blockquote":
      return `<blockquote>${(node.content ?? []).map(renderNodeToHtml).join("")}</blockquote>`;
    case "codeBlock": {
      const language = typeof node.attrs?.language === "string" ? node.attrs.language : "";
      const cls = language ? ` class="language-${escapeHtml(language)}"` : "";
      const codeText = (node.content ?? []).map((child) => escapeHtml(child.text ?? "")).join("");
      return `<pre><code${cls}>${codeText}</code></pre>`;
    }
    case "horizontalRule":
      return "<hr>";
    case "callout": {
      const meta = typeof node.attrs?.meta === "string" ? node.attrs.meta : "";
      const metaAttr = meta ? ` data-callout-meta="${escapeHtml(meta)}"` : "";
      return `<div data-type="callout"${metaAttr}>${(node.content ?? [])
        .map(renderNodeToHtml)
        .join("")}</div>`;
    }
    case "diagramDirective": {
      const id = typeof node.attrs?.id === "string" ? node.attrs.id : "";
      const raw = typeof node.attrs?.raw === "string" ? node.attrs.raw : `:::diagram{id="${id}"} :::`;
      return `<div data-type="diagram-directive" data-diagram-id="${escapeHtml(id)}" data-raw="${escapeHtml(
        raw
      )}"></div>`;
    }
    case "rawDirective": {
      const name = typeof node.attrs?.name === "string" ? node.attrs.name : "directive";
      const raw = typeof node.attrs?.raw === "string" ? node.attrs.raw : "";
      return `<div data-type="raw-directive" data-directive-name="${escapeHtml(name)}" data-raw="${escapeHtml(
        raw
      )}"></div>`;
    }
    default:
      return (node.content ?? []).map(renderNodeToHtml).join("");
  }
}

export function markdownToHtml(markdown: string): string {
  return renderNodeToHtml(markdownToTipTapJson(markdown));
}

// --- TipTap JSON -> Markdown ---

function serializeListItem(item: TipTapNode, marker: string, indent: string): string {
  const children = item.content ?? [];
  const lines: string[] = [];

  children.forEach((child, idx) => {
    if (child.type === "paragraph" && idx === 0) {
      lines.push(`${indent}${marker} ${serializeInlineNodes(child.content)}`);
    } else if (child.type === "bulletList" || child.type === "orderedList" || child.type === "taskList") {
      lines.push(serializeBlockNode(child, `${indent}  `));
    } else {
      const rendered = serializeBlockNode(child, `${indent}  `);
      if (idx === 0) {
        lines.push(`${indent}${marker} ${rendered.trimStart()}`);
      } else {
        lines.push(rendered);
      }
    }
  });

  if (lines.length === 0) {
    return `${indent}${marker} `;
  }
  return lines.join("\n");
}

function serializeBlockNode(node: TipTapNode, indent = ""): string {
  switch (node.type) {
    case "paragraph": {
      const text = serializeInlineNodes(node.content);
      return indent ? `${indent}${text}` : text;
    }
    case "heading": {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
      return `${"#".repeat(level)} ${serializeInlineNodes(node.content)}`;
    }
    case "bulletList":
      return (node.content ?? []).map((item) => serializeListItem(item, "-", indent)).join("\n");
    case "orderedList":
      return (node.content ?? [])
        .map((item, idx) => serializeListItem(item, `${idx + 1}.`, indent))
        .join("\n");
    case "taskList":
      return (node.content ?? [])
        .map((item) => {
          const mark = item.attrs?.checked ? "x" : " ";
          return serializeListItem(item, `- [${mark}]`, indent);
        })
        .join("\n");
    case "blockquote": {
      const inner = serializeBlocks(node.content ?? []);
      return inner
        .split("\n")
        .map((line) => (line ? `> ${line}` : ">"))
        .join("\n");
    }
    case "codeBlock": {
      const language = typeof node.attrs?.language === "string" ? node.attrs.language : "";
      const code = (node.content ?? []).map((c) => c.text ?? "").join("");
      return `\`\`\`${language}\n${code}\n\`\`\``;
    }
    case "horizontalRule":
      return "---";
    case "callout": {
      const meta = typeof node.attrs?.meta === "string" ? node.attrs.meta.trim() : "";
      const header = meta
        ? meta.startsWith("{")
          ? `:::callout${meta}`
          : `:::callout ${meta}`
        : ":::callout";
      const inner = serializeBlocks(node.content ?? []);
      return inner ? `${header}\n${inner}\n:::` : `${header}\n:::`;
    }
    case "diagramDirective": {
      const raw = typeof node.attrs?.raw === "string" ? node.attrs.raw : "";
      if (raw) {
        return raw;
      }
      const id = typeof node.attrs?.id === "string" ? node.attrs.id : "";
      return `:::diagram{id="${id}"} :::`;
    }
    case "rawDirective":
      return typeof node.attrs?.raw === "string" ? node.attrs.raw : "";
    default:
      return serializeBlocks(node.content ?? []);
  }
}

function serializeBlocks(blocks: TipTapNode[]): string {
  const parts: string[] = [];
  for (const block of blocks) {
    parts.push(serializeBlockNode(block));
  }
  return parts.join("\n\n");
}

export function tipTapJsonToMarkdown(doc: TipTapNode): string {
  const blocks = doc.content ?? [];
  // Keep a single trailing empty paragraph from producing trailing blank noise.
  const trimmedBlocks = [...blocks];
  while (
    trimmedBlocks.length > 0 &&
    trimmedBlocks[trimmedBlocks.length - 1].type === "paragraph" &&
    (!trimmedBlocks[trimmedBlocks.length - 1].content ||
      trimmedBlocks[trimmedBlocks.length - 1].content!.length === 0)
  ) {
    trimmedBlocks.pop();
  }
  if (trimmedBlocks.length === 0) {
    return "";
  }
  return serializeBlocks(trimmedBlocks);
}
