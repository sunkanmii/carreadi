import { describe, expect, it } from "vitest";
import { z } from "zod";
import { clip, fitToSchema, loosen } from "@/lib/analysis/fit";

describe("clip", () => {
  it("leaves short text alone", () => {
    expect(clip("Short and fine.", 50)).toBe("Short and fine.");
  });
  it("ends at a full sentence when one fits, never mid-word", () => {
    const text = "A strong candidate shows hands-on work. They also publish a clear write-up of the result for employers to read.";
    expect(clip(text, 80)).toBe("A strong candidate shows hands-on work.");
  });
  it("cuts at a word with an ellipsis when there is no sentence end", () => {
    const out = clip("which are essential skills for a Site Reliability Engineer at Supabase working on infrastructure", 60);
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(60);
    expect(out).not.toMatch(/Supa…|Supab…/);
  });
  it("does not add an ellipsis to a link", () => {
    expect(clip("https://react.dev/learn/thinking-in-react", 20)).toBe("https://react.dev/le");
  });
});

describe("loosen and fitToSchema", () => {
  const schema = z.object({ why: z.string().max(100), steps: z.array(z.string().max(50)), evidence: z.string().max(30), n: z.number() });
  const js = z.toJSONSchema(schema, { target: "draft-7" });

  it("widens every character limit sent to the model", () => {
    const wide = loosen(js) as unknown as { properties: { why: { maxLength: number }; steps: { items: { maxLength: number } } } };
    expect(wide.properties.why.maxLength).toBe(200);
    expect(wide.properties.steps.items.maxLength).toBe(100);
    expect((js as unknown as { properties: { why: { maxLength: number } } }).properties.why.maxLength).toBe(100); // original untouched
  });
  it("shortens over-long answers so they pass the real schema", () => {
    const long = "This is the first sentence about the role. " + "More detail follows here and keeps going and going. ".repeat(4);
    const fixed = fitToSchema({ why: long, steps: [long], evidence: "ok", n: 3 }, js);
    expect(schema.safeParse(fixed).success).toBe(true);
    expect((fixed as { why: string }).why).toBe("This is the first sentence about the role. More detail follows here and keeps going and going.");
  });
  it("cuts quotes from the résumé hard, so they stay an exact piece of the original", () => {
    const quote = "Built a ticket routing dashboard in React and TypeScript";
    const fixed = fitToSchema({ why: "x", steps: [], evidence: quote, n: 1 }, js, ["evidence"]) as { evidence: string };
    expect(fixed.evidence).toBe(quote.slice(0, 30));
    expect(quote.startsWith(fixed.evidence)).toBe(true);
  });
});
