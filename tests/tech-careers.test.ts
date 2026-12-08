import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEMAND_SOURCES, NINETY_DAY_PLAN, SCAM_SAFETY, TECH_CAREERS } from "@/lib/techCareers";
import { messageKey } from "@/lib/i18n";
import en from "@/messages/en.json";

describe("tech careers content", () => {
  it("has the 10 careers, each with Learn / Build / Show and a unique anchor id", () => {
    expect(TECH_CAREERS).toHaveLength(10);
    expect(new Set(TECH_CAREERS.map((c) => c.id)).size).toBe(10);
    for (const c of TECH_CAREERS) for (const field of [c.title, c.learn, c.build, c.show]) expect(field.trim().length).toBeGreaterThan(10);
  });

  it("links only to https resources and labels paid or partly paid ones", () => {
    for (const r of TECH_CAREERS.flatMap((c) => c.resources)) {
      if (r.url) expect(new URL(r.url).protocol).toBe("https:");
      if (r.cost === "paid") expect(r.note).toBeTruthy();
    }
  });

  it("states no salary or growth numbers beyond the source file", () => {
    const text = JSON.stringify([TECH_CAREERS.map((c) => [c.learn, c.build, c.show, c.note, c.warning]), NINETY_DAY_PLAN]);
    expect(text).not.toMatch(/[$£€]\s?\d|\d\s?%|salary|per year/i);
  });

  it("includes the scam-safety rules, the 90-day plan and demand sources", () => {
    expect(SCAM_SAFETY.join(" ")).toMatch(/Never pay/);
    expect(SCAM_SAFETY.join(" ")).toMatch(/official careers page/);
    expect(NINETY_DAY_PLAN).toHaveLength(3);
    expect(DEMAND_SOURCES.map((s) => s.name).join(" ")).toMatch(/Future of Jobs Report 2027/);
  });
});

describe("/careers page", () => {
  const page = readFileSync("app/careers/page.tsx", "utf8");
  it("sends each career to the upload page without inventing a role parameter", () => {
    expect(page).toContain('href="/"');
    expect(page).not.toMatch(/\/\?(role|path|career)/);
  });
  it("has every UI string in the English catalog", () => {
    const strings = [...page.matchAll(/\btr\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`) as string);
    expect(strings.length).toBeGreaterThan(10);
    for (const s of strings) expect((en.ui as Record<string, string>)[messageKey(s)], s).toBe(s);
  });
});
