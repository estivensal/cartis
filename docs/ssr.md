# SSR / RSC

## Import is server-safe

Both packages are safe to **import** in a server environment. There is no
module-scope access to `window`, `document`, `navigator`, or other DOM globals
anywhere in either package — every DOM reference lives inside an event handler,
an effect, or a function that only runs after mount. The two places that read
environment globals at call time (theme version detection and
`devicePixelRatio`) are guarded with `typeof window === "undefined"` checks.

`@cartis/core` is pure TypeScript with zero dependencies and no DOM usage at all, so
it runs unchanged on the server, in workers, or at the edge.

## The components are client components

`useTable`, `DataGrid`, and every chart use React hooks (`useState`,
`useSyncExternalStore`, `useRef`, `useEffect`) and ultimately render interactive
DOM. They are **client components** — they cannot render in a React Server
Component.

### Next.js App Router

Import the interactive pieces from a file that opts into the client boundary:

```tsx
// app/grid.tsx
"use client";

import { DataGrid } from "@cartis/react";
import "@cartis/react/styles.css";

export function Grid(props) {
  return <DataGrid {...props} />;
}
```

Then use `<Grid />` from a server component. Data fetching can stay on the
server; pass the rows down as props.

> The library does not ship `"use client"` directives inside its bundles (tsup
> doesn't preserve them, and the consumer's own boundary is what matters). Mark
> your wrapper, as above.

### Pages Router / other SSR

The components hydrate normally. They read no DOM during render, so initial
server render and client hydration agree. Anything that genuinely needs the DOM
(canvas sizing, resize observation, clipboard, image export) runs in effects
after mount.

## What can run on the server

| API                              | Server-safe import | Server-safe to _call_                                   |
| -------------------------------- | ------------------ | ------------------------------------------------------- |
| `@cartis/core` (everything)      | ✅                 | ✅ — pure logic, no DOM                                 |
| `@cartis/core/chart` math        | ✅                 | ✅ — scales/geometry are pure                           |
| `toCSV` / `toJSON`               | ✅                 | ✅ — string serializers                                 |
| `createTable`                    | ✅                 | ✅ — `enqueue`/`flush` fall back gracefully without rAF |
| `useTable` / `DataGrid` / charts | ✅                 | ❌ — client components (need mount)                     |
| `exportChartPNG/SVG`, clipboard  | ✅                 | ❌ — require the DOM at call time                       |
