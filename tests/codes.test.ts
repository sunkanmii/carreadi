import { describe, expect, it, vi } from "vitest";
import { codeProblem, normalizeCode, randomCode } from "@/lib/codes";
import { priceOf, PROMO } from "@/lib/plans";

// A real SQL database behind the D1 interface, so the code-counting statements are tested for real.
vi.mock("cloudflare:workers", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const sql = new DatabaseSync(":memory:");
  const statement = (text: string, args: unknown[] = []) => ({
    bind: (...a: unknown[]) => statement(text, a),
    first: async () => sql.prepare(text).get(...(args as never[])) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...(args as never[])) }),
    run: async () => (/RETURNING/i.test(text) ? void sql.prepare(text).all(...(args as never[])) : sql.prepare(text).run(...(args as never[]))),
  });
  const DB = {
    prepare: (text: string) => statement(text),
    batch: async (list: { all(): Promise<unknown> }[]) => Promise.all(list.map((s) => s.all())),
    exec: async (text: string) => sql.exec(text),
  };
  return { env: { DB } };
});

const afterPromo = PROMO ? Date.parse(PROMO.endsAt) + 1 : Date.now();
const local = () => new Request("http://localhost:5173/api/checkout");

describe("discount code rules", () => {
  it("tidies what was typed and refuses things that can't be codes", () => {
    expect(normalizeCode(" career day-70 ")).toBe("CAREERDAY-70");
    expect(normalizeCode("abc")).toBeNull();
    expect(normalizeCode("-ABCD")).toBeNull();
    expect(normalizeCode("x'; DROP TABLE orders;--")).toBeNull();
    expect(normalizeCode(123)).toBeNull();
  });
  it("makes random codes without look-alike characters", () => {
    const codes = new Set(Array.from({ length: 200 }, () => randomCode()));
    expect(codes.size).toBe(200);
    for (const c of codes) expect(c).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(normalizeCode(randomCode("CD26"))).toMatch(/^CD26-[A-HJ-NP-Z2-9]{8}$/);
  });
  it("knows when a code is ended, used up or for another pass", () => {
    const c = { active: 1, expires_at: null, max_uses: 2, used: 1, plan: "day" as const };
    expect(codeProblem(null)).toBe("unknown");
    expect(codeProblem(c, "day")).toBeNull();
    expect(codeProblem(c, "week")).toBe("plan");
    expect(codeProblem({ ...c, used: 2 })).toBe("used_up");
    expect(codeProblem({ ...c, active: 0 })).toBe("ended");
    expect(codeProblem({ ...c, expires_at: 1000 }, "day", 1000)).toBe("ended");
  });
  it("prices a code like a promo: whole naira and cents, free at 100%", () => {
    expect(priceOf("week", "NGN", afterPromo, 70)).toBe(150_000);
    expect(priceOf("day", "USD", afterPromo, 70)).toBe(60);
    expect(priceOf("week", "NGN", afterPromo, 100)).toBe(0);
    expect(priceOf("week", "NGN", afterPromo)).toBe(500_000);
    if (PROMO && PROMO.percent > 20) expect(priceOf("day", "NGN", Date.parse(PROMO.startsAt), 20)).toBe(priceOf("day", "NGN", Date.parse(PROMO.startsAt)));
  });
});

describe("redeeming codes", () => {
  const setup = async () => {
    const payments = await import("@/lib/server/payments");
    const codes = await import("@/lib/server/codes");
    return { ...payments, ...codes, d: await payments.paymentDb() };
  };
  const make = { count: 1, plan: null, maxUses: 1 as number | null, expiresAt: null as number | null, note: "" };

  it("a 100% code starts a pass at once, with no payment page, and only as often as allowed", async () => {
    const { d, createCodes, createCheckout, findCode, passStatus, consumePass } = await setup();
    expect(await createCodes(d, { ...make, percent: 100, code: "freeday" })).toEqual(["FREEDAY"]);
    expect(await createCodes(d, { ...make, percent: 100, code: "FREEDAY" })).toBeNull(); // already exists

    const r = await createCheckout(local(), "week", "NGN", undefined, "FREEDAY");
    if ("error" in r) throw Error(r.error);
    expect(r.url).toBeNull();
    const s = await passStatus(r.token);
    expect(s).toMatchObject({ active: true, plan: "week", analysesLeft: 20 });
    expect(s.expiresAt! - Date.now()).toBeGreaterThan(6.9 * 864e5);
    expect(await consumePass(r.token)).toBe(19);

    expect(await createCheckout(local(), "week", "NGN", undefined, "FREEDAY")).toMatchObject({ status: 400, error: expect.stringContaining("used up") });
    expect((await findCode(d, "FREEDAY"))!.used).toBe(1);
  });

  it("a shared code stops exactly at its limit, even when redeemed at the same moment", async () => {
    const { d, createCodes, createCheckout, findCode } = await setup();
    await createCodes(d, { ...make, percent: 100, code: "ROOM-OF-3", maxUses: 3 });
    const results = await Promise.all(Array.from({ length: 8 }, () => createCheckout(local(), "day", "USD", undefined, "ROOM-OF-3")));
    expect(results.filter((r) => "token" in r)).toHaveLength(3);
    expect((await findCode(d, "ROOM-OF-3"))!.used).toBe(3);
  });

  it("refuses unknown, switched-off, expired and wrong-pass codes without starting an order", async () => {
    const { d, createCodes, createCheckout, setCodeActive } = await setup();
    await createCodes(d, { ...make, percent: 100, code: "DAYONLY", plan: "day" });
    await createCodes(d, { ...make, percent: 100, code: "OLDCODE", expiresAt: Date.now() - 1 });
    await createCodes(d, { ...make, percent: 100, code: "OFFCODE" });
    await setCodeActive(d, "OFFCODE", false);
    for (const [code, plan] of [["NOSUCHCODE", "day"], ["DAYONLY", "week"], ["OLDCODE", "day"], ["OFFCODE", "day"]] as const)
      expect(await createCheckout(local(), plan, "USD", undefined, code), code).toMatchObject({ status: 400 });
    const { n } = (await d.prepare("SELECT COUNT(*) AS n FROM orders WHERE code IN ('DAYONLY', 'OLDCODE', 'OFFCODE')").first<{ n: number }>())!;
    expect(n).toBe(0);
  });

  it("a part-discount still needs a real payment, and keeps its use when checkout can't open", async () => {
    const { d, createCodes, createCheckout, findCode } = await setup();
    await createCodes(d, { ...make, percent: 70, code: "SEVENTY" });
    // No Bachs keys in tests: nothing is free, so nothing is granted.
    expect(await createCheckout(local(), "week", "NGN", undefined, "SEVENTY")).toMatchObject({ status: 503 });
    expect((await findCode(d, "SEVENTY"))!.used).toBe(0);
  });

  const order = (d: D1Database, code: string, o: { status?: string; mode?: string; amount?: number; at?: number } = {}) =>
    d
      .prepare(
        `INSERT INTO orders (reference, plan, currency, amount, status, mode, created_at, token_hash, analyses_limit, code)
         VALUES (?, 'day', 'NGN', ?, ?, ?, ?, 'x', 5, ?)`,
      )
      .bind(`carreadi-${crypto.randomUUID()}`, o.amount ?? 0, o.status ?? "paid", o.mode ?? "code", o.at ?? Date.now(), code)
      .run();

  it("reports what each code did: paid, free, never paid, money taken", async () => {
    const { d, codeStats } = await setup();
    const now = Date.now();
    await order(d, "STATSCODE", { status: "paid", mode: "code" }); // free pass
    await order(d, "STATSCODE", { status: "paid", mode: "live", amount: 150_000 });
    await order(d, "STATSCODE", { status: "paid", mode: "live", amount: 50_000 });
    await order(d, "STATSCODE", { status: "failed", mode: "live", amount: 150_000 });
    await order(d, "STATSCODE", { status: "pending", mode: "live", amount: 150_000, at: now - 3 * 864e5 });
    await order(d, "STATSCODE", { status: "reversed", mode: "live", amount: 150_000 });
    const { codes, all } = await codeStats(d, now);
    expect(codes.STATSCODE).toMatchObject({ started: 6, paid: 2, free: 1, abandoned: 1, open: 1, refunded: 1, last24h: 5, last7d: 6, revenue: { NGN: 200_000 } });
    expect(codes.STATSCODE.lastAt).toBeGreaterThan(codes.STATSCODE.firstAt!);
    expect(all.started).toBeGreaterThanOrEqual(6);
    expect(all.revenue.NGN).toBeGreaterThanOrEqual(200_000);
  });

  it("decides which uses are worth an email", async () => {
    const { alertReason } = await setup();
    const c = { code: "ABCD", percent: 100, used: 1, max_uses: null as number | null };
    expect(alertReason(c, 1, 1)).toContain("Free code ABCD");
    expect(alertReason({ ...c, used: 2 }, 2, 2)).toBeNull();
    expect(alertReason({ ...c, used: 10 }, 3, 3)).toContain("used 10 times");
    expect(alertReason({ ...c, percent: 70, used: 1 }, 1, 1)).toBeNull(); // paid codes: no milestone email
    expect(alertReason({ ...c, percent: 70, used: 4, max_uses: 4 }, 1, 1)).toContain("used up");
    expect(alertReason({ ...c, used: 5 }, 10, 10)).toContain("10 times in 10 minutes");
    expect(alertReason({ ...c, used: 1 }, 1, 20)).toContain("20 discount-code checkouts");
    // A batch of single-use codes never emails one by one.
    expect(alertReason({ ...c, max_uses: 1, used: 1 }, 1, 5)).toBeNull();
  });

  it("emails on a burst and on a free-code milestone, and survives a broken mailer", async () => {
    const { d, createCodes, notifyCodeUse } = await setup();
    await createCodes(d, { ...make, percent: 70, code: "BURSTY", maxUses: 100 });
    for (let i = 0; i < 10; i++) await order(d, "BURSTY", { status: "pending", mode: "live", amount: 1 });
    const send = vi.fn(async (_subject: string, _text: string) => true);
    await notifyCodeUse(d, "BURSTY", send);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![1]).toContain("10 times in 10 minutes");

    await createCodes(d, { ...make, percent: 100, code: "FREEMANY", maxUses: 100 });
    await d.prepare("UPDATE discount_codes SET used = 1 WHERE code = 'FREEMANY'").run();
    const send2 = vi.fn(async (_subject: string, _text: string) => true);
    await notifyCodeUse(d, "FREEMANY", send2);
    expect(send2.mock.calls[0]![1]).toContain("Free code FREEMANY");

    await expect(notifyCodeUse(d, "FREEMANY", async () => { throw Error("resend down"); })).resolves.toBeUndefined();
  });

  it("can have its limit lifted or changed after it was made, without touching the discount or past uses", async () => {
    const { d, createCodes, createCheckout, findCode, updateCode } = await setup();
    await createCodes(d, { ...make, percent: 100, code: "ONEPERSON", maxUses: 1 });
    expect("token" in (await createCheckout(local(), "day", "USD", undefined, "ONEPERSON"))).toBe(true);
    expect(await createCheckout(local(), "day", "USD", undefined, "ONEPERSON")).toMatchObject({ status: 400, error: expect.stringContaining("used up") });

    // No limit: anyone with the code can use it, again and again.
    expect(await updateCode(d, "ONEPERSON", { maxUses: null, expiresAt: null, note: "open to all" })).toBe(true);
    const row = (await findCode(d, "ONEPERSON"))!;
    expect(row).toMatchObject({ max_uses: null, expires_at: null, note: "open to all", percent: 100, used: 1 });
    for (let i = 0; i < 3; i++) expect("token" in (await createCheckout(local(), "day", "USD", undefined, "ONEPERSON"))).toBe(true);
    expect((await findCode(d, "ONEPERSON"))!.used).toBe(4);

    // A limit again: already above it, so it is used up straight away.
    await updateCode(d, "ONEPERSON", { maxUses: 4, expiresAt: null, note: "" });
    expect(await createCheckout(local(), "day", "USD", undefined, "ONEPERSON")).toMatchObject({ status: 400 });
  });

  it("can have its end date changed, and says so when the code doesn't exist", async () => {
    const { d, createCodes, createCheckout, updateCode } = await setup();
    await createCodes(d, { ...make, percent: 100, code: "ENDEDONE", maxUses: null, expiresAt: Date.now() - 1000 });
    expect(await createCheckout(local(), "day", "USD", undefined, "ENDEDONE")).toMatchObject({ status: 400, error: expect.stringContaining("ended") });
    expect(await updateCode(d, "ENDEDONE", { maxUses: null, expiresAt: Date.now() + 864e5, note: "" })).toBe(true);
    expect("token" in (await createCheckout(local(), "day", "USD", undefined, "ENDEDONE"))).toBe(true);
    expect(await updateCode(d, "NOSUCHCODE", { maxUses: null, expiresAt: null, note: "" })).toBe(false);
  });

  it("makes batches of single-use codes", async () => {
    const { d, createCodes, listCodes } = await setup();
    const batch = await createCodes(d, { ...make, percent: 70, count: 25, prefix: "cd26", note: "Career day" });
    expect(new Set(batch).size).toBe(25);
    expect(batch![0]).toMatch(/^CD26-/);
    expect((await listCodes(d)).filter((c) => c.note === "Career day" && c.percent === 70 && c.max_uses === 1)).toHaveLength(25);
  });
});
