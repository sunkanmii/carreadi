// Discount codes in D1. Every function takes the database, so payments.ts owns the schema.
import { normalizeCode, randomCode, type DiscountCode } from "../codes";
import type { PassId } from "../plans";

export const CODE_SCHEMA = `CREATE TABLE IF NOT EXISTS discount_codes (
  code TEXT PRIMARY KEY,
  percent INTEGER NOT NULL,
  plan TEXT,
  max_uses INTEGER,
  used INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER,
  active INTEGER NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
)`;

export const findCode = (d: D1Database, code: string) => d.prepare("SELECT * FROM discount_codes WHERE code = ?").bind(code).first<DiscountCode>();

/**
 * Takes one use of a code, in a single statement so two buyers can't share the last use.
 * False when the code ended or ran out in the meantime.
 */
export async function reserveCode(d: D1Database, code: string, now = Date.now()) {
  const row = await d
    .prepare(
      `UPDATE discount_codes SET used = used + 1
       WHERE code = ? AND active = 1 AND (expires_at IS NULL OR expires_at > ?) AND (max_uses IS NULL OR used < max_uses)
       RETURNING used`,
    )
    .bind(code, now)
    .first<{ used: number }>();
  return !!row;
}

/** Gives a use back when the checkout it was taken for never got paid. */
export async function releaseCode(d: D1Database, code: string) {
  await d.prepare("UPDATE discount_codes SET used = used - 1 WHERE code = ? AND used > 0").bind(code).run();
}

export interface NewCodes {
  percent: number;
  /** How many separate codes to make. */
  count: number;
  /** A code you choose (only when making one); otherwise codes are random. */
  code?: string;
  prefix?: string;
  plan: PassId | null;
  maxUses: number | null;
  expiresAt: number | null;
  note: string;
}

/** Creates codes and returns them. Null when a chosen code already exists. */
export async function createCodes(d: D1Database, n: NewCodes): Promise<string[] | null> {
  const now = Date.now();
  const insert = (code: string) =>
    d
      .prepare("INSERT OR IGNORE INTO discount_codes (code, percent, plan, max_uses, expires_at, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING code")
      .bind(code, n.percent, n.plan, n.maxUses, n.expiresAt, n.note, now);
  const chosen = normalizeCode(n.code);
  if (chosen) return (await insert(chosen).first()) ? [chosen] : null;
  const prefix = /^[A-Za-z0-9]{2,10}$/.test(n.prefix ?? "") ? n.prefix!.toUpperCase() : "";
  const codes = Array.from({ length: n.count }, () => randomCode(prefix));
  const done = await d.batch<{ code: string }>(codes.map(insert));
  // A random code that already existed (practically never) is simply left out.
  return done.flatMap((r) => r.results.map((x) => x.code));
}

/** What happened to the orders that used one code. Read from `orders`, which keeps the code even when a checkout is dropped. */
export interface CodeStat {
  /** Checkouts begun with the code, whatever happened next. */
  started: number;
  /** Paid with real money. */
  paid: number;
  /** Free passes (a 100% code: no payment page). */
  free: number;
  /** Checkouts that failed or were never paid, so the use was given back. */
  abandoned: number;
  /** Still waiting for payment. */
  open: number;
  refunded: number;
  last24h: number;
  last7d: number;
  firstAt: number | null;
  lastAt: number | null;
  /** Money taken with this code, in minor units per currency. */
  revenue: Record<string, number>;
}

const emptyStat = (): CodeStat => ({ started: 0, paid: 0, free: 0, abandoned: 0, open: 0, refunded: 0, last24h: 0, last7d: 0, firstAt: null, lastAt: null, revenue: {} });

/** Usage of every code, from the orders. `all` adds the codes up. */
export async function codeStats(d: D1Database, now = Date.now()): Promise<{ codes: Record<string, CodeStat>; all: CodeStat }> {
  const { results } = await d
    .prepare(
      `SELECT code, COUNT(*) AS started,
         SUM(status = 'paid' AND mode != 'code') AS paid,
         SUM(status = 'paid' AND mode = 'code') AS free,
         SUM(status = 'failed') AS abandoned,
         SUM(status IN ('initializing', 'pending')) AS open,
         SUM(status = 'reversed') AS refunded,
         SUM(created_at > ?) AS last24h,
         SUM(created_at > ?) AS last7d,
         MIN(created_at) AS first_at, MAX(created_at) AS last_at
       FROM orders WHERE code IS NOT NULL GROUP BY code`,
    )
    .bind(now - 864e5, now - 7 * 864e5)
    .all<Record<string, number | string | null>>();
  const money = await d
    .prepare("SELECT code, currency, SUM(amount) AS total FROM orders WHERE code IS NOT NULL AND status = 'paid' AND mode != 'code' GROUP BY code, currency")
    .all<{ code: string; currency: string; total: number }>();

  const codes: Record<string, CodeStat> = {};
  const all = emptyStat();
  for (const r of results) {
    const s: CodeStat = {
      ...emptyStat(),
      started: Number(r.started), paid: Number(r.paid), free: Number(r.free), abandoned: Number(r.abandoned),
      open: Number(r.open), refunded: Number(r.refunded), last24h: Number(r.last24h), last7d: Number(r.last7d),
      firstAt: r.first_at == null ? null : Number(r.first_at), lastAt: r.last_at == null ? null : Number(r.last_at),
    };
    codes[String(r.code)] = s;
    for (const k of ["started", "paid", "free", "abandoned", "open", "refunded", "last24h", "last7d"] as const) all[k] += s[k];
  }
  for (const m of money.results) {
    const s = codes[m.code];
    if (!s) continue;
    s.revenue[m.currency] = (s.revenue[m.currency] ?? 0) + m.total;
    all.revenue[m.currency] = (all.revenue[m.currency] ?? 0) + m.total;
  }
  return { codes, all };
}

/** Free-code use counts that are worth an email, for codes that can be used many times. */
export const FREE_USE_MILESTONES = [1, 10, 50, 100, 500];
/** Redemptions of one code, or of all codes together, in ten minutes that look like abuse rather than a crowd. */
export const BURST_ONE_CODE = 10;
export const BURST_ALL_CODES = 20;

/**
 * Whether the use just taken deserves an email to the owner, and what to say.
 * Single-use codes never email one by one (a batch for an event would flood the inbox):
 * they are covered by the all-codes burst check. `mine` and `all` count orders in the last ten minutes.
 */
export function alertReason(c: Pick<DiscountCode, "code" | "percent" | "used" | "max_uses">, mine: number, all: number): string | null {
  if (mine === BURST_ONE_CODE) return `${c.code} was used ${BURST_ONE_CODE} times in 10 minutes. If that isn't a crowd you expected, switch it off.`;
  if (all === BURST_ALL_CODES) return `${BURST_ALL_CODES} discount-code checkouts started in 10 minutes (latest: ${c.code}). If that isn't a crowd you expected, check the codes.`;
  if (c.max_uses === 1) return null;
  if (c.max_uses != null && c.used === c.max_uses) return `${c.code} is used up (${c.used} of ${c.max_uses}).`;
  if (c.percent >= 100 && FREE_USE_MILESTONES.includes(c.used)) return `Free code ${c.code} has now been used ${c.used} time${c.used === 1 ? "" : "s"}.`;
  return null;
}

/** Checks the use that was just taken and emails the owner if it looks unusual. Never throws: a failed alert must not fail a checkout. */
export async function notifyCodeUse(d: D1Database, code: string, send: (subject: string, text: string) => Promise<unknown>, now = Date.now()) {
  try {
    const c = await findCode(d, code);
    if (!c) return;
    const row = await d
      .prepare("SELECT COALESCE(SUM(code = ?), 0) AS mine, COUNT(*) AS everything FROM orders WHERE code IS NOT NULL AND created_at > ?")
      .bind(code, now - 10 * 60_000)
      .first<{ mine: number; everything: number }>();
    const reason = alertReason(c, Number(row?.mine ?? 0), Number(row?.everything ?? 0));
    if (reason) await send(`Carreadi discount code: ${code}`, `${reason}\n\nSee every code and its usage on the admin page: https://carreadi.naijabukana.com/admin`);
  } catch {}
}

export async function listCodes(d: D1Database) {
  const { results } = await d.prepare("SELECT * FROM discount_codes ORDER BY created_at DESC, code LIMIT 500").all<DiscountCode>();
  return results;
}

export interface CodeEdit {
  /** Null means no limit. */
  maxUses: number | null;
  /** Null means no end date. */
  expiresAt: number | null;
  note: string;
}

/** Changes a code's limit, end date and note. False when there is no such code. Its discount, pass and use count never change. */
export async function updateCode(d: D1Database, code: string, e: CodeEdit): Promise<boolean> {
  const row = await d
    .prepare("UPDATE discount_codes SET max_uses = ?, expires_at = ?, note = ? WHERE code = ? RETURNING code")
    .bind(e.maxUses, e.expiresAt, e.note, code)
    .first();
  return !!row;
}

export async function setCodeActive(d: D1Database, code: string, active: boolean) {
  await d.prepare("UPDATE discount_codes SET active = ? WHERE code = ?").bind(active ? 1 : 0, code).run();
}
