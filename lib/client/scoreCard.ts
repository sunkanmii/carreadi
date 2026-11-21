// The shareable score card: a picture of how ready someone is for a role, made in the browser.
// It carries a percentage and a job title (which the person can leave out). It never includes
// résumé text, a name, a company or anything else from the check.
import type { Analysis } from "../analysis/schema";
import { scoreOf, type Score } from "./store";

export const CARD_SITE = "carreadi.naijabukana.com";
/** Where a shared card sends people, tagged so the share shows up in analytics. */
export const CARD_LINK = `https://${CARD_SITE}/?utm_source=share&utm_medium=score_card`;

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

export interface CardModel {
  /** 0–100. */
  percent: number;
  shown: number;
  total: number;
  /** The role the check was for, tidied and shortened. */
  role: string;
  /** The percentage from the check before this one for the same job, when there was one. */
  previousPercent: number | null;
}

const percentOf = (s: Score) => (s.total > 0 ? Math.max(0, Math.min(100, Math.round((s.shown / s.total) * 100))) : 0);

/** Strips control characters and extra spaces, and shortens to fit the card. */
export function tidyRole(role: string, max = 70) {
  const clean = role.replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, " ").replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/** What the card shows. Null when there is nothing to score (no requirements found). */
export function cardModel(analysis: Analysis, previous?: Score): CardModel | null {
  const s = scoreOf(analysis);
  if (s.total <= 0) return null;
  return {
    percent: percentOf(s),
    shown: s.shown,
    total: s.total,
    role: tidyRole(analysis.roleTitle),
    previousPercent: previous && previous.total > 0 ? percentOf(previous) : null,
  };
}

/** Breaks text into lines no wider than `maxWidth`; the last line ends in "…" if it had to be cut. */
export function wrapLines(measure: (s: string) => number, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  const push = (l: string) => lines.push(l);
  for (const word of words) {
    // A single word wider than the card (a long compound, or a language written without spaces) is split by letters.
    let rest = word;
    while (measure(rest) > maxWidth && rest.length > 1) {
      let n = rest.length - 1;
      while (n > 1 && measure(rest.slice(0, n)) > maxWidth) n--;
      if (line) (push(line), (line = ""));
      push(rest.slice(0, n));
      rest = rest.slice(n);
    }
    const next = line ? `${line} ${rest}` : rest;
    if (measure(next) <= maxWidth) line = next;
    else {
      push(line);
      line = rest;
    }
  }
  if (line) push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.length > 1 && measure(`${last}…`) > maxWidth) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last.trimEnd()}…`;
  return kept;
}

/** Everything written on the card, already translated by the caller. */
export interface CardText {
  eyebrow: string;
  /** e.g. "Ready for Junior Data Analyst". */
  headline: string;
  /** e.g. "7 of 12 requirements already shown on my CV". */
  detail: string;
  /** e.g. "Up from 52%". Left out when there is no earlier check. */
  progress?: string;
  cta: string;
}

const GREEN = "#1f5f4a";
const GREEN_DARK = "#174a3a";

export function drawCard(ctx: CanvasRenderingContext2D, m: CardModel, t: CardText, dir: "ltr" | "rtl" = "ltr") {
  const W = CARD_WIDTH;
  const H = CARD_HEIGHT;
  const cx = W / 2;
  const family = "Inter, 'Noto Sans Arabic', 'Segoe UI', system-ui, sans-serif";
  const font = (weight: number, size: number) => (ctx.font = `${weight} ${size}px ${family}`);
  ctx.direction = dir;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, GREEN);
  bg.addColorStop(1, GREEN_DARK);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#ffffff";
  font(700, 46);
  ctx.fillText("carreadi", cx, 110);
  ctx.globalAlpha = 0.8;
  font(600, 32);
  ctx.fillText(t.eyebrow.toUpperCase(), cx, 215);
  ctx.globalAlpha = 1;

  // The ring: a faint full circle with the score drawn over it, starting at the top.
  const ringY = 520;
  const radius = 215;
  ctx.lineWidth = 38;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath();
  ctx.arc(cx, ringY, radius, 0, Math.PI * 2);
  ctx.stroke();
  if (m.percent > 0) {
    ctx.strokeStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx, ringY, radius, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * m.percent) / 100);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  font(800, m.percent === 100 ? 150 : 180);
  ctx.fillText(`${m.percent}%`, cx, ringY + 6);

  font(700, 62);
  const lines = wrapLines((s) => ctx.measureText(s).width, t.headline, W - 160, 3);
  const lineHeight = 78;
  let y = 860;
  for (const l of lines) (ctx.fillText(l, cx, y), (y += lineHeight));

  ctx.globalAlpha = 0.88;
  font(500, 36);
  const detail = wrapLines((s) => ctx.measureText(s).width, t.detail, W - 200, 2);
  y += 8;
  for (const l of detail) (ctx.fillText(l, cx, y), (y += 50));
  ctx.globalAlpha = 1;

  if (t.progress) {
    font(700, 34);
    const w = Math.min(W - 160, ctx.measureText(t.progress).width + 72);
    y += 18;
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, y - 30, w, 60, 30);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(t.progress, cx, y + 2);
  }

  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.fillRect(140, H - 200, W - 280, 2);
  ctx.fillStyle = "#ffffff";
  font(700, 44);
  ctx.fillText(t.cta, cx, H - 140);
  ctx.globalAlpha = 0.85;
  font(500, 34);
  ctx.fillText(CARD_SITE, cx, H - 80);
  ctx.globalAlpha = 1;
}

/** Draws the card and returns it as a PNG. Null if this browser can't make one. */
export async function renderCard(m: CardModel, t: CardText, dir: "ltr" | "rtl" = "ltr"): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  // Make sure the site's fonts are ready, or the first card would be drawn in a fallback font.
  try {
    await Promise.all(["800 60px Inter", "700 60px Inter", "500 34px Inter", ...(dir === "rtl" ? ["700 60px 'Noto Sans Arabic'"] : [])].map((f) => document.fonts.load(f)));
  } catch {}
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  drawCard(ctx, m, t, dir);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

/** Opens the phone's share sheet with the picture. "unsupported" when the browser can't share files. */
export async function shareCard(blob: Blob, text: string): Promise<"shared" | "cancelled" | "unsupported"> {
  const file = new File([blob], "carreadi-score.png", { type: "image/png" });
  if (typeof navigator === "undefined" || !navigator.canShare?.({ files: [file] })) return "unsupported";
  try {
    await navigator.share({ files: [file], text });
    return "shared";
  } catch (e) {
    return e instanceof DOMException && e.name === "AbortError" ? "cancelled" : "unsupported";
  }
}

export const canShareFiles = (blob: Blob) =>
  typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [new File([blob], "carreadi-score.png", { type: "image/png" })] });
