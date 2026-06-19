/**
 * A single-slot memoizer keyed on `Object.is` identity of its dependencies.
 *
 * This is the primitive that keeps derived data (filter → sort → paginate)
 * referentially stable across reads, which is exactly what React's
 * `useSyncExternalStore` requires of a snapshot. As long as the inputs are
 * unchanged by identity, the same output reference is returned — so changing
 * only `page` reuses the cached `sorted` array and merely re-slices.
 *
 * Framework-agnostic by design: the memoization lives here in core so future
 * Vue/Svelte adapters reuse the same derivations instead of re-implementing them.
 */
export function memo<TDeps extends readonly unknown[], R>(
  getDeps: () => TDeps,
  compute: (deps: TDeps) => R,
): () => R {
  let lastDeps: TDeps | undefined;
  let lastResult: R;
  let hasRun = false;

  return () => {
    const deps = getDeps();
    if (
      !hasRun ||
      lastDeps === undefined ||
      deps.length !== lastDeps.length ||
      deps.some((d, i) => !Object.is(d, (lastDeps as TDeps)[i]))
    ) {
      lastDeps = deps;
      lastResult = compute(deps);
      hasRun = true;
    }
    return lastResult;
  };
}
