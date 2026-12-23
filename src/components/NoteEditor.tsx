import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import {
  type Editor,
  EditorContent,
  type JSONContent,
  mergeAttributes,
  Node,
  useEditor,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  ArrowLeft,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Minus,
  Quote,
  SquareTerminal,
} from "lucide-react";
import {
  type NoteFrontmatter,
  type TipTapDoc,
  markdownToTipTapJson,
  parseNoteMarkdown,
  serializeNoteMarkdown,
  stripLeadingMatchingHeading,
  tipTapJsonToMarkdown,
} from "../lib/markdown";
import { readNote, writeNote } from "../lib/vault";
import type { NoteSummary } from "../types/vault";
import { EditorToolbar } from "./EditorToolbar";

type SaveStatus = "idle" | "loading" | "saving" | "saved" | "error";

interface SlashRange {
  from: number;
  to: number;
}

interface SlashMenuState {
  range: SlashRange;
  query: string;
  selectedIndex: number;
  top: number;
  left: number;
}

interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  icon: typeof Heading1;
  run: (editor: Editor, range: SlashRange) => void;
}

const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: "h1",
    label: "見出し 1",
    description: "大見出し",
    keywords: ["h1", "heading", "title", "見出し", "1"],
    icon: Heading1,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).setHeading({ level: 1 }).run();
    },
  },
  {
    id: "h2",
    label: "見出し 2",
    description: "中見出し",
    keywords: ["h2", "heading", "section", "見出し", "2"],
    icon: Heading2,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).setHeading({ level: 2 }).run();
    },
  },
  {
    id: "h3",
    label: "見出し 3",
    description: "小見出し",
    keywords: ["h3", "heading", "subsection", "見出し", "3"],
    icon: Heading3,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).setHeading({ level: 3 }).run();
    },
  },
  {
    id: "bullet-list",
    label: "箇条書きリスト",
    description: "シンプルな箇条書き",
    keywords: ["bullet", "list", "ul", "箇条書き", "リスト"],
    icon: List,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleBulletList().run();
    },
  },
  {
    id: "ordered-list",
    label: "番号付きリスト",
    description: "順序付きのリスト",
    keywords: ["ordered", "number", "list", "ol", "番号", "リスト"],
    icon: ListOrdered,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleOrderedList().run();
    },
  },
  {
    id: "callout",
    label: "コールアウト",
    description: "強調用のフラット枠",
    keywords: ["callout", "note", "box", "コールアウト", "枠"],
    icon: SquareTerminal,
    run: (editor, range) => {
      const chain = editor.chain().focus().deleteRange(range);
      if (!chain.wrapIn("callout", { meta: "" }).run()) {
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent({
            type: "callout",
            attrs: { meta: "" },
            content: [{ type: "paragraph" }],
          })
          .run();
      }
    },
  },
  {
    id: "blockquote",
    label: "引用",
    description: "引用ブロック",
    keywords: ["quote", "blockquote", "引用"],
    icon: Quote,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleBlockquote().run();
    },
  },
  {
    id: "code-block",
    label: "コードブロック",
    description: "等幅フォントのコード",
    keywords: ["code", "pre", "codeblock", "コード"],
    icon: Code2,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
    },
  },
  {
    id: "divider",
    label: "区切り線",
    description: "水平ヘアライン",
    keywords: ["hr", "divider", "line", "rule", "区切り線", "線"],
    icon: Minus,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).setHorizontalRule().run();
    },
  },
];

// --- Custom TipTap extensions (no extra packages required) ---

const HighlightMark = Highlight.extend({
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-color"),
        renderHTML: (attributes) =>
          attributes.color ? { "data-color": String(attributes.color) } : {},
      },
    };
  },
}).configure({ multicolor: true });

const CalloutNode = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      meta: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-callout-meta") ?? "",
        renderHTML: (attributes) =>
          attributes.meta ? { "data-callout-meta": String(attributes.meta) } : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "callout",
        class: "editor-callout",
      }),
      0,
    ];
  },
});

const DiagramDirectiveNode = Node.create({
  name: "diagramDirective",
  group: "block",
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      id: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-diagram-id") ?? "",
        renderHTML: (attributes) => ({
          "data-diagram-id": String(attributes.id ?? ""),
        }),
      },
      raw: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-raw") ?? "",
        renderHTML: (attributes) => ({
          "data-raw": String(attributes.raw ?? ""),
        }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="diagram-directive"]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const id = typeof node.attrs.id === "string" && node.attrs.id ? node.attrs.id : "unassigned";
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "diagram-directive",
        class: "editor-directive-stub",
        contenteditable: "false",
      }),
      `Diagram · ${id}`,
    ];
  },
});

const RawDirectiveNode = Node.create({
  name: "rawDirective",
  group: "block",
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      name: {
        default: "directive",
        parseHTML: (element) => element.getAttribute("data-directive-name") ?? "directive",
        renderHTML: (attributes) => ({
          "data-directive-name": String(attributes.name ?? "directive"),
        }),
      },
      raw: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-raw") ?? "",
        renderHTML: (attributes) => ({
          "data-raw": String(attributes.raw ?? ""),
        }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="raw-directive"]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const name = typeof node.attrs.name === "string" && node.attrs.name ? node.attrs.name : "block";
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "raw-directive",
        class: "editor-directive-stub",
        contenteditable: "false",
      }),
      `:::${name}`,
    ];
  },
});

const TaskListNode = Node.create({
  name: "taskList",
  group: "block list",
  content: "taskItem+",
  parseHTML() {
    return [{ tag: 'ul[data-type="taskList"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "ul",
      mergeAttributes(HTMLAttributes, {
        "data-type": "taskList",
        class: "editor-task-list",
      }),
      0,
    ];
  },
});

const TaskItemNode = Node.create({
  name: "taskItem",
  content: "paragraph block*",
  defining: true,
  addAttributes() {
    return {
      checked: {
        default: false,
        parseHTML: (element) => element.getAttribute("data-checked") === "true",
        renderHTML: (attributes) => ({
          "data-checked": String(Boolean(attributes.checked)),
        }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'li[data-type="taskItem"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "li",
      mergeAttributes(HTMLAttributes, {
        "data-type": "taskItem",
        class: "editor-task-item",
      }),
      0,
    ];
  },
  addNodeView() {
    return ({ node, getPos, editor }) => {
      let currentNode = node;
      const li = document.createElement("li");
      li.className = "editor-task-item";
      li.setAttribute("data-type", "taskItem");
      li.setAttribute("data-checked", String(Boolean(currentNode.attrs.checked)));

      const label = document.createElement("label");
      label.className = "editor-task-checkbox-wrap";
      label.contentEditable = "false";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "editor-task-checkbox";
      checkbox.checked = Boolean(currentNode.attrs.checked);
      checkbox.addEventListener("change", () => {
        if (!editor.isEditable || typeof getPos !== "function") {
          checkbox.checked = Boolean(currentNode.attrs.checked);
          return;
        }
        const pos = getPos();
        if (typeof pos === "number") {
          editor.view.dispatch(
            editor.view.state.tr.setNodeMarkup(pos, undefined, {
              ...currentNode.attrs,
              checked: checkbox.checked,
            })
          );
        }
      });

      label.appendChild(checkbox);

      const content = document.createElement("div");
      content.className = "editor-task-content";

      li.appendChild(label);
      li.appendChild(content);

      return {
        dom: li,
        contentDOM: content,
        update(updatedNode) {
          if (updatedNode.type !== currentNode.type) {
            return false;
          }
          currentNode = updatedNode;
          const isChecked = Boolean(updatedNode.attrs.checked);
          li.setAttribute("data-checked", String(isChecked));
          checkbox.checked = isChecked;
          return true;
        },
      };
    };
  },
});

function detectSlashTrigger(editor: Editor): { range: SlashRange; query: string } | null {
  const { selection } = editor.state;
  if (!selection.empty) {
    return null;
  }
  const { $from } = selection;
  // Do not trigger inside code blocks.
  if ($from.parent.type.name === "codeBlock") {
    return null;
  }

  const textBefore = $from.parent.textBetween(0, $from.parentOffset, "\0", "\0");
  const match = /(?:^|\s)\/([^\s/]*)$/.exec(textBefore);
  if (!match) {
    return null;
  }
  const query = match[1];
  const slashOffset = match[0].lastIndexOf("/");
  const from = $from.start() + match.index + slashOffset;
  const to = $from.pos;
  return { range: { from, to }, query };
}

function filterSlashCommands(query: string): SlashCommandItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return SLASH_COMMANDS;
  }
  return SLASH_COMMANDS.filter(
    (item) =>
      item.label.toLowerCase().includes(normalized) ||
      item.description.toLowerCase().includes(normalized) ||
      item.keywords.some((kw) => kw.toLowerCase().includes(normalized))
  );
}

interface PendingSnapshot {
  relativePath: string;
  frontmatter: NoteFrontmatter;
  body: string;
}

const AUTOSAVE_DEBOUNCE_MS = 500;

export interface NoteEditorProps {
  note: NoteSummary;
  notebookTitle: string;
  source: "home" | "notebooks";
  onBackHome: () => void;
  onBackNotebooks: (notebookSlug?: string) => void;
  onNoteSaved?: () => void | Promise<void>;
}

export function NoteEditor({
  note,
  notebookTitle,
  source,
  onBackHome,
  onBackNotebooks,
  onNoteSaved,
}: NoteEditorProps) {
  const [title, setTitle] = useState(note.title);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [slashMenu, setSlashMenu] = useState<SlashMenuState | null>(null);

  const containerRef = useRef<HTMLElement | null>(null);
  const titleInputRef = useRef<HTMLTextAreaElement | null>(null);
  const isHydratingRef = useRef(true);
  const loadedPathRef = useRef<string | null>(null);
  const frontmatterRef = useRef<NoteFrontmatter | null>(null);
  const titleRef = useRef(note.title);
  const debounceTimerRef = useRef<number | null>(null);
  const pendingSnapshotRef = useRef<PendingSnapshot | null>(null);
  const isMountedRef = useRef(true);
  const slashMenuRef = useRef<SlashMenuState | null>(null);
  const filteredCommandsRef = useRef<SlashCommandItem[]>(SLASH_COMMANDS);
  const onNoteSavedRef = useRef(onNoteSaved);
  const noteRef = useRef(note);

  onNoteSavedRef.current = onNoteSaved;
  noteRef.current = note;
  slashMenuRef.current = slashMenu;

  const filteredCommands = useMemo(
    () => (slashMenu ? filterSlashCommands(slashMenu.query) : []),
    [slashMenu]
  );
  filteredCommandsRef.current = filteredCommands;

  const resizeTitleInput = useCallback(() => {
    const el = titleInputRef.current;
    if (!el) {
      return;
    }
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, []);

  const clearDebounceTimer = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const persistSnapshot = useCallback(async (snapshot: PendingSnapshot) => {
    const updatedFrontmatter: NoteFrontmatter = {
      ...snapshot.frontmatter,
      updatedAt: new Date().toISOString(),
    };
    const serialized = serializeNoteMarkdown({
      frontmatter: updatedFrontmatter,
      body: snapshot.body,
    });

    await writeNote(snapshot.relativePath, serialized);

    if (loadedPathRef.current === snapshot.relativePath) {
      frontmatterRef.current = updatedFrontmatter;
    }
    await onNoteSavedRef.current?.();
  }, []);

  const flushPendingSave = useCallback(async () => {
    clearDebounceTimer();
    const snapshot = pendingSnapshotRef.current;
    if (!snapshot) {
      return;
    }
    pendingSnapshotRef.current = null;

    if (isMountedRef.current) {
      setSaveStatus("saving");
    }
    try {
      await persistSnapshot(snapshot);
      if (isMountedRef.current && !pendingSnapshotRef.current) {
        setSaveStatus("saved");
      }
    } catch {
      if (isMountedRef.current) {
        setSaveStatus("error");
      }
    }
  }, [clearDebounceTimer, persistSnapshot]);

  const scheduleSave = useCallback(
    (nextTitle: string, nextBody: string) => {
      const path = loadedPathRef.current;
      const baseFrontmatter = frontmatterRef.current;
      if (!path || !baseFrontmatter) {
        return;
      }

      const nextFrontmatter: NoteFrontmatter = {
        ...baseFrontmatter,
        title: nextTitle,
      };
      frontmatterRef.current = nextFrontmatter;
      pendingSnapshotRef.current = {
        relativePath: path,
        frontmatter: nextFrontmatter,
        body: nextBody,
      };

      setSaveStatus("saving");
      clearDebounceTimer();
      debounceTimerRef.current = window.setTimeout(() => {
        void flushPendingSave();
      }, AUTOSAVE_DEBOUNCE_MS);
    },
    [clearDebounceTimer, flushPendingSave]
  );

  const updateSlashMenuFromEditor = useCallback((instance: Editor) => {
    const container = containerRef.current;
    if (!container) {
      setSlashMenu(null);
      return;
    }
    const trigger = detectSlashTrigger(instance);
    if (!trigger) {
      setSlashMenu(null);
      return;
    }
    const coords = instance.view.coordsAtPos(trigger.range.from);
    const containerRect = container.getBoundingClientRect();
    const menuWidth = 248;
    const rawLeft = coords.left - containerRect.left;
    const maxLeft = Math.max(0, containerRect.width - menuWidth - 8);
    const top = coords.bottom - containerRect.top + 8;

    setSlashMenu((prev) => ({
      range: trigger.range,
      query: trigger.query,
      selectedIndex:
        prev && prev.query === trigger.query ? prev.selectedIndex : 0,
      top,
      left: Math.min(Math.max(0, rawLeft), maxLeft),
    }));
  }, []);

  const executeSlashCommand = useCallback((instance: Editor, item: SlashCommandItem, range: SlashRange) => {
    setSlashMenu(null);
    item.run(instance, range);
  }, []);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4, 5, 6] },
      }),
      Placeholder.configure({
        placeholder: "'/' でブロックを挿入...",
      }),
      HighlightMark,
      CalloutNode,
      DiagramDirectiveNode,
      RawDirectiveNode,
      TaskListNode,
      TaskItemNode,
    ],
    content: "",
    editorProps: {
      attributes: {
        class: "noir-tiptap",
        spellcheck: "false",
      },
      handleKeyDown: (view, event) => {
        if (event.isComposing) {
          return false;
        }
        const activeMenu = slashMenuRef.current;
        if (!activeMenu) {
          return false;
        }
        const items = filteredCommandsRef.current;

        if (event.key === "Escape") {
          event.preventDefault();
          setSlashMenu(null);
          return true;
        }
        if (items.length === 0) {
          return false;
        }
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setSlashMenu((prev) =>
            prev
              ? { ...prev, selectedIndex: (prev.selectedIndex + 1) % items.length }
              : null
          );
          return true;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          setSlashMenu((prev) =>
            prev
              ? {
                  ...prev,
                  selectedIndex: (prev.selectedIndex - 1 + items.length) % items.length,
                }
              : null
          );
          return true;
        }
        if (event.key === "Enter") {
          event.preventDefault();
          const chosen = items[activeMenu.selectedIndex] ?? items[0];
          const activeEditor = (view as unknown as { __noirEditor?: Editor }).__noirEditor;
          if (chosen && activeEditor) {
            executeSlashCommand(activeEditor, chosen, activeMenu.range);
          }
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: instance }) => {
      if (isHydratingRef.current) {
        return;
      }
      updateSlashMenuFromEditor(instance);
      const bodyMarkdown = tipTapJsonToMarkdown(instance.getJSON() as TipTapDoc);
      scheduleSave(titleRef.current, bodyMarkdown);
    },
    onSelectionUpdate: ({ editor: instance }) => {
      if (isHydratingRef.current) {
        return;
      }
      updateSlashMenuFromEditor(instance);
    },
    onBlur: () => {
      setSlashMenu(null);
    },
  });

  useEffect(() => {
    if (editor) {
      (editor.view as unknown as { __noirEditor?: Editor }).__noirEditor = editor;
    }
  }, [editor]);

  // Track mounted state and flush pending saves on unmount.
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      void flushPendingSave();
    };
  }, [flushPendingSave]);

  // Load note content whenever the selected note changes.
  useEffect(() => {
    if (!editor) {
      return;
    }
    let cancelled = false;
    const targetPath = note.relativePath;

    async function load() {
      // Flush any unsaved changes from the previous note before switching.
      if (loadedPathRef.current && loadedPathRef.current !== targetPath) {
        await flushPendingSave();
      }
      if (cancelled || !editor) {
        return;
      }

      const initialNote = noteRef.current;
      isHydratingRef.current = true;
      setSlashMenu(null);
      setLoadError(null);
      setSaveStatus("loading");
      setTitle(initialNote.title);
      titleRef.current = initialNote.title;

      try {
        const raw = await readNote(targetPath);
        if (cancelled || !editor) {
          return;
        }
        const parsed = parseNoteMarkdown(raw);
        const resolvedTitle = parsed.frontmatter.title || initialNote.title;
        const normalizedFrontmatter: NoteFrontmatter = {
          ...parsed.frontmatter,
          id: parsed.frontmatter.id || initialNote.id,
          title: resolvedTitle,
          writingMode: parsed.frontmatter.writingMode || initialNote.writingMode,
          tags:
            parsed.frontmatter.tags.length > 0 ? parsed.frontmatter.tags : initialNote.tags,
          updatedAt: parsed.frontmatter.updatedAt || initialNote.updatedAt,
        };

        const editorBody = stripLeadingMatchingHeading(parsed.body, resolvedTitle);
        const docJson = markdownToTipTapJson(editorBody);

        loadedPathRef.current = targetPath;
        frontmatterRef.current = normalizedFrontmatter;
        titleRef.current = resolvedTitle;
        setTitle(resolvedTitle);
        editor.commands.setContent(docJson as JSONContent, { emitUpdate: false });
        setSaveStatus("saved");
        window.requestAnimationFrame(() => {
          resizeTitleInput();
          isHydratingRef.current = false;
        });
      } catch (err) {
        if (cancelled) {
          return;
        }
        loadedPathRef.current = null;
        frontmatterRef.current = null;
        isHydratingRef.current = false;
        setLoadError(err instanceof Error ? err.message : String(err));
        setSaveStatus("error");
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [editor, flushPendingSave, note.relativePath, resizeTitleInput]);

  useEffect(() => {
    resizeTitleInput();
  }, [title, resizeTitleInput]);

  function handleTitleChange(nextValue: string) {
    const cleaned = nextValue.replace(/\r?\n/g, "");
    setTitle(cleaned);
    titleRef.current = cleaned;
    if (isHydratingRef.current || !editor) {
      return;
    }
    const bodyMarkdown = tipTapJsonToMarkdown(editor.getJSON() as TipTapDoc);
    scheduleSave(cleaned, bodyMarkdown);
  }

  function handleTitleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      editor?.commands.focus("start");
    }
  }

  async function handleNavigateBack() {
    await flushPendingSave();
    if (source === "notebooks") {
      onBackNotebooks(note.notebookSlug);
    } else {
      onBackHome();
    }
  }

  async function handleNavigateNotebook() {
    await flushPendingSave();
    onBackNotebooks(note.notebookSlug);
  }

  const displayTitle = title.trim() || "無題のノート";
  const saveLabel =
    saveStatus === "saving"
      ? "保存中..."
      : saveStatus === "saved"
        ? "保存済"
        : saveStatus === "error"
          ? "保存エラー"
          : saveStatus === "loading"
            ? "読込中..."
            : "";

  return (
    <article
      ref={containerRef}
      className="note-editor-shell"
      aria-label={displayTitle}
    >
      <header className="editor-topbar">
        <div className="editor-topbar-left">
          <button
            type="button"
            className="editor-back-button"
            onClick={() => void handleNavigateBack()}
            aria-label={source === "notebooks" ? "Notebooks に戻る" : "Home に戻る"}
          >
            <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>{source === "notebooks" ? "Notebooks" : "Home"}</span>
          </button>

          <span className="editor-topbar-divider" aria-hidden="true" />

          <nav className="editor-breadcrumb" aria-label="Breadcrumb">
            <button
              type="button"
              className="editor-breadcrumb-link"
              onClick={() => void handleNavigateNotebook()}
            >
              {notebookTitle}
            </button>
            <span className="editor-breadcrumb-sep" aria-hidden="true">
              /
            </span>
            <span className="editor-breadcrumb-current" aria-current="page">
              {displayTitle}
            </span>
          </nav>
        </div>

        <span
          className={`editor-save-status${saveStatus === "error" ? " is-error" : ""}`}
          role="status"
          aria-live="polite"
        >
          {saveLabel}
        </span>
      </header>

      <EditorToolbar editor={editor} />

      <div className="editor-canvas">
        {loadError ? (
          <div className="placeholder-panel">
            <p className="placeholder-title">ノートを読み込めませんでした</p>
            <p className="placeholder-copy">{loadError}</p>
          </div>
        ) : (
          <>
            <textarea
              ref={titleInputRef}
              rows={1}
              className="editor-title-input"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              onKeyDown={handleTitleKeyDown}
              placeholder="無題のノート"
              aria-label="ノートタイトル"
              spellCheck={false}
            />

            <EditorContent editor={editor} className="editor-content-wrap" />
          </>
        )}
      </div>

      {slashMenu && editor && (
        <div
          className="slash-menu"
          role="listbox"
          aria-label="ブロックを挿入"
          style={
            {
              top: `${slashMenu.top}px`,
              left: `${slashMenu.left}px`,
            } satisfies CSSProperties
          }
        >
          {filteredCommands.length === 0 ? (
            <div className="slash-menu-empty">一致するブロックがありません</div>
          ) : (
            filteredCommands.map((item, index) => {
              const Icon = item.icon;
              const isSelected = index === slashMenu.selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`slash-menu-item${isSelected ? " is-selected" : ""}`}
                  onMouseEnter={() =>
                    setSlashMenu((prev) => (prev ? { ...prev, selectedIndex: index } : null))
                  }
                  onMouseDown={(event) => {
                    event.preventDefault();
                    executeSlashCommand(editor, item, slashMenu.range);
                  }}
                >
                  <span className="slash-menu-icon" aria-hidden="true">
                    <Icon size={14} strokeWidth={1.5} />
                  </span>
                  <span className="slash-menu-copy">
                    <span className="slash-menu-label">{item.label}</span>
                    <span className="slash-menu-desc">{item.description}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </article>
  );
}
