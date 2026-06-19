import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Briefly flashes its content green/red when `value` changes — the up/down tick
 * highlight financial grids use. Direction is inferred for numbers; any change
 * flashes "up" otherwise. Self-clearing after `duration` ms.
 */
export function FlashValue({
  value,
  children,
  duration = 600,
}: {
  value: unknown;
  children: ReactNode;
  duration?: number;
}): ReactNode {
  const prev = useRef(value);
  const [cls, setCls] = useState("");

  useEffect(() => {
    if (Object.is(prev.current, value)) return;
    const dir =
      typeof value === "number" && typeof prev.current === "number"
        ? value >= prev.current
          ? "up"
          : "down"
        : "up";
    prev.current = value;
    setCls(`ct-flash ct-flash--${dir}`);
    const t = setTimeout(() => setCls(""), duration);
    return () => clearTimeout(t);
  }, [value, duration]);

  return <span className={cls}>{children}</span>;
}
