import { useEffect, useRef, useState, type ReactNode } from "react";

export interface MenuProps {
  /** Toolbar button label. */
  label: ReactNode;
  /** Optional leading icon. */
  icon?: ReactNode;
  /** Highlight the trigger (e.g. a feature is active). */
  active?: boolean;
  /** Small count badge on the trigger (e.g. active filter count). */
  badge?: number;
  /** Menu contents (rendered in the popover). */
  children: ReactNode;
  /** Popover edge alignment. Default "right". */
  align?: "left" | "right";
  title?: string;
}

/**
 * A toolbar dropdown: a styled trigger button + a popover that closes on outside
 * click or Escape. Used for the Columns / Density / Group / Export menus so they
 * all behave identically.
 */
export function Menu({ label, icon, active, badge, children, align = "right", title }: MenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="ct-menu" ref={ref}>
      <button
        type="button"
        className={"ct-tbtn" + (active ? " ct-tbtn--active" : "")}
        aria-haspopup="menu"
        aria-expanded={open}
        title={title}
        onClick={() => setOpen((o) => !o)}
      >
        {icon}
        <span>{label}</span>
        {badge != null && badge > 0 && <span className="ct-tbtn__badge">{badge}</span>}
      </button>
      {open && (
        <div
          className={"ct-menu__pop ct-menu__pop--" + align}
          role="menu"
          onClick={() => undefined}
        >
          {children}
        </div>
      )}
    </div>
  );
}
