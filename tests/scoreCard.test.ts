import { describe, expect, it } from "vitest";
import type { Analysis } from "@/lib/analysis/schema";
import { cardModel, drawCard, tidyRole, wrapLines } from "@/lib/client/scoreCard";

const finding = (status: "demonstrated" | "missing") => ({ status }) as unknown as Analysis["findings"][number];
const analysis = (statuses: ("demonstrated" | "missing")[], extra: Partial<Analysis> = {}) =>
  ({ roleTitle: "Junior Data Analyst", findings: statuses.map(finding), ...extra }) as unknown as Analysis;

describe("cardModel", () => {
  it("turns demonstrated requirements into a percentage", () => {
    const m = cardModel(analysis(["demonstrated", "demonstrated", "missing", "missing", "demonstrated", "missing", "missing"]))!;
    expect(m).toMatchObject({ shown: 3, total: 7, percent: 43, role: "Junior Data Analyst", previousPercent: null });
  });
  it("counts the requirements a free preview keeps locked", () => {
    const m = cardModel(analysis(["demonstrated"], { preview: { locked: 3 } } as Partial<Analysis>))!;
    expect(m).toMatchObject({ shown: 1, total: 4, percent: 25 });
  });
  it("has nothing to show when no requirements were found", () => {
    expect(cardModel(analysis([]))).toBeNull();
  });
  it("shows progress against the earlier check", () => {
    const a = analysis(["demonstrated", "demonstrated", "demonstrated", "missing"]);
    expect(cardModel(a, { shown: 1, total: 4 })!.previousPercent).toBe(25);
    expect(cardModel(a, { shown: 0, total: 0 })!.previousPercent).toBeNull();
  });
  it("stays between 0 and 100", () => {
    expect(cardModel(analysis(["missing", "missing"]))!.percent).toBe(0);
    expect(cardModel(analysis(["demonstrated", "demonstrated"]))!.percent).toBe(100);
  });
});

describe("tidyRole", () => {
  it("removes control and direction-changing characters and shortens long titles", () => {
    expect(tidyRole("  Data\u0000   Analyst‮ ")).toBe("Data Analyst");
    const long = tidyRole("Senior ".repeat(30));
    expect(long.length).toBeLessThanOrEqual(70);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("wrapLines", () => {
  const measure = (s: string) => s.length * 10;
  it("breaks at spaces to fit the width", () => {
    expect(wrapLines(measure, "one two three four", 90, 5)).toEqual(["one two", "three", "four"]);
  });
  it("ends the last line with an ellipsis when there is too much text", () => {
    const lines = wrapLines(measure, "alpha beta gamma delta epsilon zeta", 100, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("…")).toBe(true);
    for (const l of lines) expect(measure(l)).toBeLessThanOrEqual(100);
  });
  it("splits a single word that is wider than the card", () => {
    const lines = wrapLines(measure, "Internationalisation", 80, 4);
    expect(lines.join("")).toBe("Internationalisation");
    for (const l of lines) expect(measure(l)).toBeLessThanOrEqual(80);
  });
  it("returns nothing for empty text", () => {
    expect(wrapLines(measure, "   ", 100, 2)).toEqual([]);
  });
});

describe("drawCard", () => {
  // A canvas stand-in that records what is written, so the drawing code runs without a browser.
  const fake = () => {
    const texts: string[] = [];
    const calls: string[] = [];
    const ctx = new Proxy(
      { fillText: (t: string) => void texts.push(t), measureText: (s: string) => ({ width: s.length * 20 }), createLinearGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
      {
        get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => void calls.push(`${k}${a.length}`)),
        set: () => true,
      },
    ) as unknown as CanvasRenderingContext2D;
    return { ctx, texts, calls };
  };
  const text = { eyebrow: "My career readiness", headline: "Ready for Junior Data Analyst", detail: "6 of 11 requirements already shown on my CV", progress: "Up from 18%", cta: "How ready are you?" };
  const model = { percent: 55, shown: 6, total: 11, role: "Junior Data Analyst", previousPercent: 18 };

  it("writes the score, role, progress and call to action, and the site address", () => {
    const { ctx, texts } = fake();
    drawCard(ctx, model, text);
    expect(texts).toEqual(expect.arrayContaining(["carreadi", "MY CAREER READINESS", "55%", "Ready for Junior Data Analyst", "Up from 18%", "How ready are you?", "carreadi.naijabukana.com"]));
  });
  it("leaves out the progress pill with no earlier check, and draws no arc at 0%", () => {
    const { ctx, texts, calls } = fake();
    drawCard(ctx, { ...model, percent: 0, previousPercent: null }, { ...text, progress: undefined });
    expect(texts).not.toContain("Up from 18%");
    expect(texts).toContain("0%");
    expect(calls.filter((c) => c.startsWith("arc"))).toHaveLength(1); // only the faint track
  });
  it("never puts the résumé, a company or a name on the card", () => {
    const { ctx, texts } = fake();
    drawCard(ctx, model, text, "rtl");
    expect(texts.join(" ")).not.toMatch(/resume|résumé|@/i);
  });
});
