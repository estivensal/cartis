import { useEffect, type ReactNode } from "react";

export interface Shortcut {
  label: string;
  keys: string;
}

const DEFAULT_SHORTCUTS: Shortcut[] = [
  { label: "Copy selected rows as TSV", keys: "⌘/Ctrl C" },
  { label: "Sort column (asc → desc → off)", keys: "Click header" },
  { label: "Multi-column sort", keys: "Shift + click" },
  { label: "Edit cell inline", keys: "Double-click cell" },
  { label: "Reorder columns", keys: "Drag header" },
  { label: "Resize column", keys: "Drag edge" },
];

/** A small modal listing the grid's keyboard/interaction shortcuts. */
export function ShortcutsModal({
  onClose,
  shortcuts = DEFAULT_SHORTCUTS,
}: {
  onClose: () => void;
  shortcuts?: Shortcut[];
}): ReactNode {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="ct-modal__backdrop" onClick={onClose}>
      <div
        className="ct-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ct-modal__head">
          <strong>Keyboard shortcuts</strong>
          <button type="button" className="ct-modal__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="ct-modal__body">
          {shortcuts.map((s) => (
            <div key={s.label} className="ct-shortcut">
              <span className="ct-shortcut__label">{s.label}</span>
              <kbd className="ct-shortcut__keys">{s.keys}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
