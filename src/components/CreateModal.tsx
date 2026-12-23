import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import type { NotebookSummary, WritingMode } from "../types/vault";

export type CreateModalMode = "notebook" | "note";

interface CreateModalProps {
  mode: CreateModalMode;
  notebooks: NotebookSummary[];
  initialNotebookSlug?: string | null;
  onClose: () => void;
  onSwitchMode: (mode: CreateModalMode) => void;
  onCreateNotebook: (title: string, defaultWritingMode: WritingMode) => Promise<void>;
  onCreateNote: (notebookSlug: string, title: string, writingMode: WritingMode) => Promise<void>;
}

interface NotebookSelectProps {
  id: string;
  notebooks: NotebookSummary[];
  value: string;
  onChange: (slug: string) => void;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
}

function NotebookSelect({
  id,
  notebooks,
  value,
  onChange,
  onOpenChange,
  disabled,
}: NotebookSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    onOpenChange?.(isOpen);
  }, [isOpen, onOpenChange]);

  const selectedIndex = Math.max(
    0,
    notebooks.findIndex((nb) => nb.slug === value)
  );
  const selectedNotebook = notebooks[selectedIndex] ?? null;

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function openDropdown() {
    if (disabled || notebooks.length === 0) {
      return;
    }
    setHighlightedIndex(selectedIndex);
    setIsOpen(true);
  }

  function selectIndex(index: number) {
    const nb = notebooks[index];
    if (!nb) {
      return;
    }
    onChange(nb.slug);
    setIsOpen(false);
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled || notebooks.length === 0) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isOpen) {
        openDropdown();
      } else {
        setHighlightedIndex((prev) => (prev + 1) % notebooks.length);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) {
        openDropdown();
      } else {
        setHighlightedIndex((prev) => (prev - 1 + notebooks.length) % notebooks.length);
      }
      return;
    }

    if (event.key === "Home" && isOpen) {
      event.preventDefault();
      setHighlightedIndex(0);
      return;
    }

    if (event.key === "End" && isOpen) {
      event.preventDefault();
      setHighlightedIndex(notebooks.length - 1);
      return;
    }

    if ((event.key === "Enter" || event.key === " ") && isOpen) {
      event.preventDefault();
      selectIndex(highlightedIndex);
    }
  }

  return (
    <div className="custom-select" ref={containerRef}>
      <button
        id={id}
        type="button"
        className="custom-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        disabled={disabled}
        onClick={() => (isOpen ? setIsOpen(false) : openDropdown())}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="custom-select-value">
          <span className="custom-select-value-text">
            {selectedNotebook ? selectedNotebook.title : "教科を選択"}
          </span>
          {selectedNotebook?.defaultWritingMode === "vertical" && (
            <span className="noir-badge noir-badge-quiet">縦書き</span>
          )}
        </span>
        <ChevronDown size={14} strokeWidth={1.5} className="custom-select-chevron" aria-hidden="true" />
      </button>

      {isOpen && (
        <ul id={listboxId} role="listbox" className="custom-select-list" aria-label="教科を選択">
          {notebooks.map((nb, index) => {
            const isSelected = nb.slug === value;
            const isHighlighted = index === highlightedIndex;
            return (
              <li
                key={nb.id}
                role="option"
                aria-selected={isSelected}
                className={`custom-select-option${isHighlighted ? " is-highlighted" : ""}`}
                onMouseEnter={() => setHighlightedIndex(index)}
                onClick={() => selectIndex(index)}
              >
                <span className="custom-select-option-main">
                  <span className="custom-select-option-title">{nb.title}</span>
                  {nb.defaultWritingMode === "vertical" && (
                    <span className="noir-badge noir-badge-quiet">縦書き</span>
                  )}
                </span>
                {isSelected && (
                  <Check size={13} strokeWidth={1.75} className="custom-select-check" aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function CreateModal({
  mode,
  notebooks,
  initialNotebookSlug,
  onClose,
  onSwitchMode,
  onCreateNotebook,
  onCreateNote,
}: CreateModalProps) {
  const initialNotebook =
    notebooks.find((nb) => nb.slug === initialNotebookSlug) ?? notebooks[0] ?? null;

  const [notebookSlug, setNotebookSlug] = useState(initialNotebook?.slug ?? "");
  const [title, setTitle] = useState("");
  const [writingMode, setWritingMode] = useState<WritingMode>(
    mode === "note" ? (initialNotebook?.defaultWritingMode ?? "horizontal") : "horizontal"
  );
  const [hasEditedMode, setHasEditedMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const titleInputId = useId();
  const notebookSelectId = useId();
  const modalTitleId = useId();
  const titleInputRef = useRef<HTMLInputElement>(null);
  const isSelectOpenRef = useRef(false);

  useEffect(() => {
    setError(null);
    setTitle("");
    setHasEditedMode(false);
    isSelectOpenRef.current = false;
    if (mode === "note") {
      const target =
        notebooks.find((nb) => nb.slug === initialNotebookSlug) ?? notebooks[0] ?? null;
      setNotebookSlug(target?.slug ?? "");
      setWritingMode(target?.defaultWritingMode ?? "horizontal");
    } else {
      setWritingMode("horizontal");
    }
    // Only reset form state when switching modal mode or initial target notebook.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialNotebookSlug]);

  useEffect(() => {
    titleInputRef.current?.focus();
  }, [mode]);

  useEffect(() => {
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !isSelectOpenRef.current && !isSubmitting) {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, isSubmitting]);

  function handleSelectNotebook(slug: string) {
    setNotebookSlug(slug);
    if (!hasEditedMode) {
      const target = notebooks.find((nb) => nb.slug === slug);
      if (target) {
        setWritingMode(target.defaultWritingMode);
      }
    }
  }

  function handleChangeMode(nextMode: WritingMode) {
    setHasEditedMode(true);
    setWritingMode(nextMode);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError(mode === "notebook" ? "教科名を入力してください。" : "ノートタイトルを入力してください。");
      return;
    }
    if (mode === "note" && !notebookSlug) {
      setError("教科を選択してください。");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      if (mode === "notebook") {
        await onCreateNotebook(trimmed, writingMode);
      } else {
        await onCreateNote(notebookSlug, trimmed, writingMode);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  const isNoteWithoutNotebooks = mode === "note" && notebooks.length === 0;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={modalTitleId}
      >
        <div className="modal-header">
          <h2 id={modalTitleId} className="modal-title">
            {mode === "notebook" ? "新規教科" : "新規ノート"}
          </h2>
          <button
            type="button"
            className="icon-action-button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="閉じる"
          >
            <X size={14} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {isNoteWithoutNotebooks ? (
          <>
            <div className="modal-body">
              <div className="modal-empty-notice">
                <p className="modal-empty-copy">
                  ノートを作成するには、先に教科を作成してください。
                </p>
                <button
                  type="button"
                  className="noir-button noir-button-sm"
                  onClick={() => onSwitchMode("notebook")}
                >
                  新規教科を作成
                </button>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="noir-button noir-button-sm" onClick={onClose}>
                キャンセル
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              {mode === "note" && (
                <div className="modal-field">
                  <label htmlFor={notebookSelectId} className="modal-label">
                    教科
                  </label>
                  <NotebookSelect
                    id={notebookSelectId}
                    notebooks={notebooks}
                    value={notebookSlug}
                    onChange={handleSelectNotebook}
                    onOpenChange={(open) => {
                      isSelectOpenRef.current = open;
                    }}
                    disabled={isSubmitting}
                  />
                </div>
              )}

              <div className="modal-field">
                <label htmlFor={titleInputId} className="modal-label">
                  {mode === "notebook" ? "教科名" : "タイトル"}
                </label>
                <input
                  ref={titleInputRef}
                  id={titleInputId}
                  type="text"
                  className="modal-input"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={mode === "notebook" ? "例: 現代文、世界史" : "例: 第1回 講義ノート"}
                  disabled={isSubmitting}
                />
              </div>

              <div className="modal-field">
                <span className="modal-label">
                  {mode === "notebook" ? "デフォルト書字方向" : "書字方向"}
                </span>
                <div
                  className="segmented-control modal-segmented"
                  role="group"
                  aria-label="書字方向"
                >
                  <button
                    type="button"
                    className={`segmented-option${writingMode === "horizontal" ? " is-active" : ""}`}
                    aria-pressed={writingMode === "horizontal"}
                    disabled={isSubmitting}
                    onClick={() => handleChangeMode("horizontal")}
                  >
                    横書き
                  </button>
                  <button
                    type="button"
                    className={`segmented-option${writingMode === "vertical" ? " is-active" : ""}`}
                    aria-pressed={writingMode === "vertical"}
                    disabled={isSubmitting}
                    onClick={() => handleChangeMode("vertical")}
                  >
                    縦書き
                  </button>
                </div>
              </div>

              {error && (
                <p className="modal-error" role="alert">
                  {error}
                </p>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="noir-button noir-button-sm"
                onClick={onClose}
                disabled={isSubmitting}
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="noir-button noir-button-sm noir-button-primary"
                disabled={isSubmitting || !title.trim()}
              >
                {isSubmitting ? "作成中..." : "作成"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
