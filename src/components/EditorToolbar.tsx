import { type MouseEvent } from "react";
import { type Editor, useEditorState } from "@tiptap/react";
import {
  Code2,
  Highlighter,
  List,
  ListOrdered,
  Minus,
  SquareTerminal,
} from "lucide-react";

export interface EditorToolbarProps {
  editor: Editor | null;
  saveLabel?: string;
  saveIsError?: boolean;
  breadcrumb?: string;
}

interface ToolbarActiveState {
  isParagraph: boolean;
  isH1: boolean;
  isH2: boolean;
  isH3: boolean;
  isBulletList: boolean;
  isOrderedList: boolean;
  isCallout: boolean;
  isCodeBlock: boolean;
  isBold: boolean;
  isItalic: boolean;
  isHighlightYellow: boolean;
  isHighlightCrimson: boolean;
}

const DEFAULT_ACTIVE_STATE: ToolbarActiveState = {
  isParagraph: false,
  isH1: false,
  isH2: false,
  isH3: false,
  isBulletList: false,
  isOrderedList: false,
  isCallout: false,
  isCodeBlock: false,
  isBold: false,
  isItalic: false,
  isHighlightYellow: false,
  isHighlightCrimson: false,
};

function preserveFocus(event: MouseEvent<HTMLButtonElement>) {
  event.preventDefault();
}

function toggleCallout(editor: Editor) {
  if (editor.isActive("callout")) {
    editor.chain().focus().lift("callout").run();
    return;
  }
  const wrapped = editor.chain().focus().wrapIn("callout", { meta: "" }).run();
  if (!wrapped) {
    editor
      .chain()
      .focus()
      .insertContent({
        type: "callout",
        attrs: { meta: "" },
        content: [{ type: "paragraph" }],
      })
      .run();
  }
}

function setBodyParagraph(editor: Editor) {
  if (editor.isActive("heading") || editor.isActive("codeBlock")) {
    editor.chain().focus().setParagraph().run();
  } else if (editor.isActive("bulletList")) {
    editor.chain().focus().toggleBulletList().run();
  } else if (editor.isActive("orderedList")) {
    editor.chain().focus().toggleOrderedList().run();
  } else {
    editor.chain().focus().setParagraph().run();
  }
}

export function EditorToolbar({
  editor,
  saveLabel,
  saveIsError,
  breadcrumb,
}: EditorToolbarProps) {
  const activeState = useEditorState({
    editor,
    selector: ({ editor: instance }): ToolbarActiveState => {
      if (!instance) {
        return DEFAULT_ACTIVE_STATE;
      }
      const isH1 = instance.isActive("heading", { level: 1 });
      const isH2 = instance.isActive("heading", { level: 2 });
      const isH3 = instance.isActive("heading", { level: 3 });
      const isBulletList = instance.isActive("bulletList");
      const isOrderedList = instance.isActive("orderedList");
      const isCallout = instance.isActive("callout");
      const isCodeBlock = instance.isActive("codeBlock");
      return {
        isParagraph:
          instance.isActive("paragraph") &&
          !isH1 &&
          !isH2 &&
          !isH3 &&
          !isBulletList &&
          !isOrderedList &&
          !isCallout &&
          !isCodeBlock,
        isH1,
        isH2,
        isH3,
        isBulletList,
        isOrderedList,
        isCallout,
        isCodeBlock,
        isBold: instance.isActive("bold"),
        isItalic: instance.isActive("italic"),
        isHighlightYellow: instance.isActive("highlight", { color: "yellow" }),
        isHighlightCrimson: instance.isActive("highlight", { color: "crimson" }),
      };
    },
  });

  if (!editor || !activeState) {
    return null;
  }

  return (
    <div className="editor-toolbar" role="toolbar" aria-label="書式ツールバー">
      <div className="editor-toolbar-scroll">
        <div className="editor-toolbar-group" role="group" aria-label="ブロックタイプ">
          <button
            type="button"
            className={`editor-toolbar-button is-text${activeState.isParagraph ? " is-active" : ""}`}
            title="本文"
            aria-label="本文"
            aria-pressed={activeState.isParagraph}
            onMouseDown={preserveFocus}
            onClick={() => setBodyParagraph(editor)}
          >
            P
          </button>
          <button
            type="button"
            className={`editor-toolbar-button is-text${activeState.isH1 ? " is-active" : ""}`}
            title="見出し1"
            aria-label="見出し1"
            aria-pressed={activeState.isH1}
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          >
            H1
          </button>
          <button
            type="button"
            className={`editor-toolbar-button is-text${activeState.isH2 ? " is-active" : ""}`}
            title="見出し2"
            aria-label="見出し2"
            aria-pressed={activeState.isH2}
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            H2
          </button>
          <button
            type="button"
            className={`editor-toolbar-button is-text${activeState.isH3 ? " is-active" : ""}`}
            title="見出し3"
            aria-label="見出し3"
            aria-pressed={activeState.isH3}
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          >
            H3
          </button>
        </div>

        <span className="editor-toolbar-sep" aria-hidden="true" />

        <div className="editor-toolbar-group" role="group" aria-label="リスト・ブロック挿入">
          <button
            type="button"
            className={`editor-toolbar-button${activeState.isBulletList ? " is-active" : ""}`}
            title="箇条書き"
            aria-label="箇条書き"
            aria-pressed={activeState.isBulletList}
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <List size={14} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`editor-toolbar-button${activeState.isOrderedList ? " is-active" : ""}`}
            title="番号付きリスト"
            aria-label="番号付きリスト"
            aria-pressed={activeState.isOrderedList}
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered size={14} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`editor-toolbar-button${activeState.isCallout ? " is-active" : ""}`}
            title="コールアウト"
            aria-label="コールアウト"
            aria-pressed={activeState.isCallout}
            onMouseDown={preserveFocus}
            onClick={() => toggleCallout(editor)}
          >
            <SquareTerminal size={14} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`editor-toolbar-button${activeState.isCodeBlock ? " is-active" : ""}`}
            title="コードブロック"
            aria-label="コードブロック"
            aria-pressed={activeState.isCodeBlock}
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          >
            <Code2 size={14} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="editor-toolbar-button"
            title="区切り線"
            aria-label="区切り線"
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
          >
            <Minus size={14} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>

        <span className="editor-toolbar-sep" aria-hidden="true" />

        <div className="editor-toolbar-group" role="group" aria-label="テキスト装飾">
          <button
            type="button"
            className={`editor-toolbar-button is-text is-bold${activeState.isBold ? " is-active" : ""}`}
            title="太字"
            aria-label="太字"
            aria-pressed={activeState.isBold}
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            B
          </button>
          <button
            type="button"
            className={`editor-toolbar-button is-text is-italic${activeState.isItalic ? " is-active" : ""}`}
            title="斜体"
            aria-label="斜体"
            aria-pressed={activeState.isItalic}
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            I
          </button>
        </div>

        <span className="editor-toolbar-sep" aria-hidden="true" />

        <div className="editor-toolbar-group" role="group" aria-label="ハイライト">
          <span className="editor-toolbar-label-icon" aria-hidden="true">
            <Highlighter size={13} strokeWidth={1.6} />
          </span>
          <button
            type="button"
            className={`editor-toolbar-button is-swatch${activeState.isHighlightYellow ? " is-active" : ""}`}
            title="ハイライト（黄）"
            aria-label="ハイライト（黄）"
            aria-pressed={activeState.isHighlightYellow}
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().toggleHighlight({ color: "yellow" }).run()}
          >
            <span className="editor-toolbar-swatch is-yellow" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`editor-toolbar-button is-swatch${activeState.isHighlightCrimson ? " is-active" : ""}`}
            title="ハイライト（赤シート）"
            aria-label="ハイライト（赤シート）"
            aria-pressed={activeState.isHighlightCrimson}
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().toggleHighlight({ color: "crimson" }).run()}
          >
            <span className="editor-toolbar-swatch is-crimson" aria-hidden="true" />
          </button>
        </div>
      </div>

      {(breadcrumb || saveLabel) && (
        <div className="editor-toolbar-meta">
          {breadcrumb && (
            <span className="editor-toolbar-crumb" title={breadcrumb}>
              {breadcrumb}
            </span>
          )}
          {saveLabel && (
            <span
              className={`editor-save-status${saveIsError ? " is-error" : ""}`}
              role="status"
              aria-live="polite"
            >
              {saveLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
