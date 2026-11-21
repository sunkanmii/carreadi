// Model output arrives with text longer than a field allows. If the model is told a hard character
// limit (a JSON-schema maxLength), it is stopped at exactly that many characters, mid-word:
// "...a Site Reliability Engineer at Supr". So the model is given roomy limits, and anything still
// over the real limit is shortened here, at the end of a sentence, before it is checked.

type JsonSchema = {
  type?: string | string[];
  maxLength?: number;
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  [key: string]: unknown;
};

/** Shortens text to at most `max` characters, ending at a full sentence if one fits, else at a word with "…". */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  // A cut link is a broken link: no ellipsis.
  if (/^https?:\/\//i.test(text)) return text.slice(0, max);
  const head = text.slice(0, max);
  const stop = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "), /[.!?]$/.test(head) ? head.length - 1 : -1);
  if (stop >= max * 0.4) return head.slice(0, stop + 1).trim();
  const space = head.lastIndexOf(" ");
  const cut = space >= max * 0.4 ? head.slice(0, space) : head.slice(0, max - 1);
  return `${cut.trimEnd().replace(/[,;:\-–—(]+$/, "")}…`;
}

/** The schema sent to the model, with every character limit widened so the model is never cut off mid-sentence. */
export function loosen<T>(schema: T, factor = 2): T {
  const walk = (s: unknown): unknown => {
    if (Array.isArray(s)) return s.map(walk);
    if (s && typeof s === "object") {
      return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, k === "maxLength" && typeof v === "number" ? Math.ceil(v * factor) : walk(v)]));
    }
    return s;
  };
  return walk(schema) as T;
}

/**
 * Walks the model's answer next to the real schema and shortens any text over its limit.
 * Fields named in `exact` (quotes copied from the résumé) are cut hard instead, with no "…",
 * so what is left is still an exact piece of the original and can still be checked against it.
 */
export function fitToSchema(value: unknown, schemaLike: unknown, exact: string[] = [], key = ""): unknown {
  const schema = schemaLike as JsonSchema | undefined;
  if (typeof value === "string") {
    const max = schema?.maxLength;
    if (max == null) return value;
    const t = value.trim();
    return exact.includes(key) ? t.slice(0, max) : clip(t, max);
  }
  if (Array.isArray(value)) return value.map((v) => fitToSchema(v, schema?.items, exact, key));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fitToSchema(v, schema?.properties?.[k], exact, k)]));
  }
  return value;
}
