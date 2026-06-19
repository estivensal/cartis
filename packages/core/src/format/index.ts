// ─── Number / currency / percent formatters ────────────────────────────────────
// Pure, locale-aware, built on Intl. Intl.NumberFormat construction is relatively
// expensive, so instances are cached by their option signature.

const cache = new Map<string, Intl.NumberFormat>();

function getFormatter(
  locale: string | undefined,
  opts: Intl.NumberFormatOptions
): Intl.NumberFormat {
  const key = (locale ?? "") + "|" + JSON.stringify(opts);
  let fmt = cache.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, opts);
    cache.set(key, fmt);
  }
  return fmt;
}

export interface NumberFormatOptions {
  locale?: string;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
}

export function formatNumber(value: number, options: NumberFormatOptions = {}): string {
  if (!Number.isFinite(value)) return "—";
  const { locale, ...rest } = options;
  return getFormatter(locale, rest).format(value);
}

export interface CurrencyFormatOptions extends NumberFormatOptions {
  currency?: string;
  /** Use compact notation (e.g. $1.2B). */
  compact?: boolean;
}

export function formatCurrency(value: number, options: CurrencyFormatOptions = {}): string {
  if (!Number.isFinite(value)) return "—";
  const { locale, currency = "USD", compact, ...rest } = options;
  return getFormatter(locale, {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    ...rest,
  }).format(value);
}

export interface PercentFormatOptions extends NumberFormatOptions {
  /** Treat the input as already-scaled (23.4 → "23.4%") rather than a fraction (0.234 → "23.4%"). */
  scaled?: boolean;
  /** Prefix positive values with "+". */
  signed?: boolean;
}

export function formatPercent(value: number, options: PercentFormatOptions = {}): string {
  if (!Number.isFinite(value)) return "—";
  const { locale, scaled = true, signed = false, maximumFractionDigits = 1, ...rest } = options;
  const base = scaled ? value / 100 : value;
  const out = getFormatter(locale, {
    style: "percent",
    maximumFractionDigits,
    ...rest,
  }).format(base);
  return signed && value > 0 ? `+${out}` : out;
}

/** Compact notation for large counts (12,400 → "12.4K", 1_200_000 → "1.2M"). */
export function formatCompact(value: number, options: NumberFormatOptions = {}): string {
  if (!Number.isFinite(value)) return "—";
  const { locale, ...rest } = options;
  return getFormatter(locale, { notation: "compact", ...rest }).format(value);
}
