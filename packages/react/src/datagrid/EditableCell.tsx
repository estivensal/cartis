import { useState, type ReactNode } from "react";
import type { CellContext, ReactColumnDef } from "../table/useTable";

export interface EditableCellProps<T> {
  ctx: CellContext<T>;
  onCommit: (value: unknown) => void;
}

/**
 * Inline cell editor. Double-click (or Enter when focused) to edit; Enter/blur
 * commits, Escape cancels. The grid owns the data, so committing just calls
 * `onCommit` with the parsed value — you apply it to your state.
 */
export function EditableCell<T>({ ctx, onCommit }: EditableCellProps<T>): ReactNode {
  const def = ctx.column as ReactColumnDef<T>;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const display = def.cell ? def.cell(ctx) : ctx.value == null ? "" : String(ctx.value);

  const begin = () => {
    setDraft(ctx.value == null ? "" : String(ctx.value));
    setEditing(true);
  };
  const commit = () => {
    setEditing(false);
    const editType = def.editType ?? "text";
    let parsed: unknown = draft;
    if (editType === "number") parsed = draft === "" ? null : Number(draft);
    if (String(parsed) !== String(ctx.value)) onCommit(parsed);
  };
  const cancel = () => setEditing(false);

  if (!editing) {
    return (
      <span
        className="ct-editable"
        tabIndex={0}
        onDoubleClick={begin}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            begin();
          }
        }}
      >
        {display}
      </span>
    );
  }

  const common = {
    autoFocus: true,
    className: "ct-edit-input",
    value: draft,
    onChange: (e: { target: { value: string } }) => setDraft(e.target.value),
    onBlur: commit,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter") commit();
      else if (e.key === "Escape") cancel();
    },
  };

  if ((def.editType ?? "text") === "select") {
    return (
      <select {...common}>
        {(def.editOptions ?? []).map((o, i) => (
          <option key={i} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
  return <input {...common} type={def.editType === "number" ? "number" : "text"} />;
}
