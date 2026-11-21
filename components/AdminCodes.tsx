"use client";
import { useCallback, useEffect, useState } from "react";
import { clientLocale } from "@/lib/client/locale";
import { codeProblem, type DiscountCode } from "@/lib/codes";
import { PASSES, type PassId } from "@/lib/plans";
import { useText } from "@/lib/useText";

/** A timestamp as the "YYYY-MM-DDTHH:mm" local time a datetime-local input wants. */
function localInput(ms: number) {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
}

type Stat = import("@/lib/server/codes").CodeStat;
interface Stats {
  codes: Record<string, Stat>;
  all: Stat;
}

/** "₦2,000.00" from minor units; falls back to the plain code if the currency is unknown. */
function money(minor: number, currency: string) {
  try {
    return new Intl.NumberFormat(clientLocale(), { style: "currency", currency }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`;
  }
}
const revenueText = (r: Record<string, number>) => Object.entries(r).map(([c, n]) => money(n, c)).join(" + ");

/** Admin: make discount codes, see how often each was used, and switch them off. */
export default function AdminCodes({ token }: { token: string }) {
  const tr = useText();
  const [codes, setCodes] = useState<DiscountCode[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [made, setMade] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const [form, setForm] = useState({ percent: "100", count: "1", code: "", plan: "", maxUses: "1", unlimited: false, endsAt: localInput(Date.now() + 7 * 864e5), note: "" });
  const set = (k: "percent" | "count" | "code" | "plan" | "maxUses" | "endsAt" | "note") => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  // Editing an existing code: which one, and its new limit, end date and note.
  const [editing, setEditing] = useState("");
  const [edit, setEdit] = useState({ maxUses: "", unlimited: false, endsAt: "", note: "" });

  const call = useCallback(
    async (method: "GET" | "POST", body?: unknown) => {
      const res = await fetch("/api/admin/codes", {
        method,
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string; codes?: unknown[]; stats?: Stats };
      if (!res.ok) throw new Error(j.error || "Failed");
      return j;
    },
    [token],
  );
  const refresh = useCallback(async () => {
    try {
      const j = await call("GET");
      setCodes((j.codes ?? []) as DiscountCode[]);
      setStats(j.stats ?? null);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    }
  }, [call]);
  useEffect(() => void refresh(), [refresh]);

  const many = Number(form.count) > 1;
  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const r = await call("POST", {
        action: "create",
        percent: Number(form.percent),
        count: Number(form.count),
        code: many ? undefined : form.code.trim() || undefined,
        plan: form.plan || null,
        maxUses: form.unlimited || !form.maxUses ? null : Number(form.maxUses),
        expiresAt: form.endsAt ? new Date(form.endsAt).getTime() : null,
        note: form.note,
      });
      setMade((r.codes ?? []) as string[]);
      setForm((f) => ({ ...f, code: "" }));
      await refresh();
    } catch (err) {
      setMade([]);
      setMsg(err instanceof Error ? err.message : "Failed");
    }
    setBusy(false);
  }

  function startEdit(c: DiscountCode) {
    setEditing(c.code);
    setMsg("");
    setEdit({
      maxUses: c.max_uses == null ? "" : String(c.max_uses),
      unlimited: c.max_uses == null,
      // An end date already in the past is replaced with a week from now, so saving never leaves a dead code dead by accident.
      endsAt: c.expires_at == null ? "" : localInput(c.expires_at > Date.now() ? c.expires_at : Date.now() + 7 * 864e5),
      note: c.note,
    });
  }
  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await call("POST", {
        action: "update",
        code: editing,
        maxUses: edit.unlimited || !edit.maxUses ? null : Number(edit.maxUses),
        expiresAt: edit.endsAt ? new Date(edit.endsAt).getTime() : null,
        note: edit.note,
      });
      setEditing("");
      setMsg("");
      await refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed");
    }
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 1500);
    } catch {}
  }
  const link = (code: string) => `${window.location.origin}/plans?code=${code}`;
  const state = (c: DiscountCode) => {
    const p = codeProblem(c);
    return p === "used_up" ? tr("Used up") : p === "ended" ? (c.active ? tr("Expired") : tr("Switched off")) : tr("Live");
  };

  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold">{tr("Discount codes")}</h2>
      <form onSubmit={create} className="card grid gap-3 p-4 text-sm sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="dc-percent">{tr("Discount (%)")}</label>
          <input id="dc-percent" type="number" min={1} max={100} required className="field" value={form.percent} onChange={set("percent")} />
          <p className="mt-1 text-xs text-muted">{tr("100 makes the pass free, with no payment page.")}</p>
        </div>
        <div>
          <label className="label" htmlFor="dc-plan">{tr("Works for")}</label>
          <select id="dc-plan" className="field" value={form.plan} onChange={set("plan")}>
            <option value="">{tr("Any pass")}</option>
            {(["day", "week"] as PassId[]).map((id) => <option key={id} value={id}>{tr(PASSES[id].name)}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="dc-count">{tr("How many codes")}</label>
          <input id="dc-count" type="number" min={1} max={200} required className="field" value={form.count} onChange={set("count")} />
        </div>
        <div>
          <label className="label" htmlFor="dc-uses">{tr("Uses per code")}</label>
          <input id="dc-uses" type="number" min={1} max={100000} className="field disabled:opacity-40" value={form.unlimited ? "" : form.maxUses} onChange={set("maxUses")} disabled={form.unlimited} placeholder={form.unlimited ? tr("No limit") : ""} />
          <label className="mt-1.5 flex items-center gap-2 text-xs">
            <input type="checkbox" checked={form.unlimited} onChange={(e) => setForm((f) => ({ ...f, unlimited: e.target.checked }))} />
            {tr("No limit on uses (anyone with the code can use it)")}
          </label>
          {!form.unlimited && <p className="mt-1 text-xs text-muted">{tr("1 means only the first person to use it gets the discount.")}</p>}
        </div>
        <div>
          <label className="label" htmlFor="dc-ends">{tr("Stops working on")}</label>
          <input id="dc-ends" type="datetime-local" min={localInput(Date.now())} max={localInput(Date.now() + 366 * 864e5)} className="field" value={form.endsAt} onChange={set("endsAt")} />
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
            {[1, 3, 7, 30].map((d) => (
              <button key={d} type="button" onClick={() => setForm((f) => ({ ...f, endsAt: localInput(Date.now() + d * 864e5) }))}
                className="rounded-full border border-line bg-white px-2.5 py-1 hover:border-ink/40 hover:bg-paper">
                {d === 1 ? tr("+1 day") : tr("+{count} days", { count: d })}
              </button>
            ))}
            <button type="button" onClick={() => setForm((f) => ({ ...f, endsAt: "" }))}
              className={`rounded-full border px-2.5 py-1 hover:border-ink/40 hover:bg-paper ${form.endsAt ? "border-line bg-white" : "border-accent bg-accent-soft text-accent"}`}>
              {tr("Never")}
            </button>
          </div>
          <p className="mt-1 text-xs text-muted">
            {form.endsAt ? tr("Ends {date}", { date: new Date(form.endsAt).toLocaleString(clientLocale(), { dateStyle: "medium", timeStyle: "short" }) }) : tr("No end date.")}
          </p>
        </div>
        <div>
          <label className="label" htmlFor="dc-code">{tr("Your own code (optional)")}</label>
          <input dir="ltr" id="dc-code" maxLength={24} autoComplete="off" className="field uppercase" value={many ? "" : form.code} onChange={set("code")} disabled={many} placeholder={many ? tr("Random codes") : "CAREERDAY"} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="dc-note">{tr("Note for you (optional)")}</label>
          <input dir="auto" id="dc-note" maxLength={100} className="field" value={form.note} onChange={set("note")} />
        </div>
        {form.unlimited && Number(form.percent) >= 100 && (
          <p role="note" className="rounded-xl bg-warn-soft px-4 py-3 text-xs text-warn sm:col-span-2">
            {form.endsAt
              ? tr("A free code with no limit lets anyone take free passes until it ends. Watch its usage below, and switch it off if it spreads further than you want.")
              : tr("A free code with no limit and no end date gives away free passes forever. Set an end date, or limit the uses.")}
          </p>
        )}
        <div className="sm:col-span-2">
          <button className="btn" disabled={busy}>{many ? tr("Make {count} codes", { count: Number(form.count) }) : tr("Make code")}</button>
          {msg && <p role="alert" className="mt-2 text-sm text-bad">{tr(msg)}</p>}
        </div>
      </form>

      {made.length > 0 && (
        <div className="mt-3 rounded-2xl bg-accent-soft p-4 text-sm">
          <p className="font-medium text-accent">{tr("Created. Copy them now to hand out:")}</p>
          <pre dir="ltr" className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap font-mono text-xs select-all">{made.join("\n")}</pre>
          <button className="btn-ghost mt-2" onClick={() => copy(made.join("\n"), "made")}>{copied === "made" ? tr("Copied ✓") : tr("Copy all")}</button>
        </div>
      )}

      {stats && stats.all.started > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {[
            [tr("Last 24 hours"), stats.all.last24h],
            [tr("Last 7 days"), stats.all.last7d],
            [tr("All time"), stats.all.started],
            [tr("Paid"), stats.all.paid],
            [tr("Free passes"), stats.all.free],
            [tr("Never paid"), stats.all.abandoned + stats.all.open],
          ].map(([label, n]) => (
            <div key={label} className="card p-3">
              <p className="text-xs text-muted">{label}</p>
              <p className="text-lg font-semibold">{n}</p>
            </div>
          ))}
          <div className="card p-3 sm:col-span-2">
            <p className="text-xs text-muted">{tr("Money taken with codes")}</p>
            <p className="text-lg font-semibold">{revenueText(stats.all.revenue) || "—"}</p>
          </div>
        </div>
      )}

      <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white text-sm">
        {codes.map((c) => (
          <li key={c.code} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <span className={codeProblem(c) ? "text-muted" : ""}>
              <code dir="ltr" className="font-semibold select-all">{c.code}</code>{" "}
              <span className="text-xs">
                · {c.percent >= 100 ? tr("Free") : tr("-{percent}%", { percent: c.percent })} · {c.plan ? tr(PASSES[c.plan].name) : tr("Any pass")} ·{" "}
                {c.max_uses == null ? tr("Used {used}", { used: c.used }) : tr("Used {used} of {max}", { used: c.used, max: c.max_uses })}
                {c.expires_at ? " · " + tr("until {date}", { date: new Date(c.expires_at).toLocaleString(clientLocale(), { dateStyle: "medium", timeStyle: "short" }) }) : ""} · {state(c)}
                {c.note ? ` · ${c.note}` : ""}
              </span>
              {stats?.codes[c.code] && (
                <span className="mt-0.5 block text-xs text-muted">
                  {tr("Started {started} · Paid {paid} · Free {free} · Never paid {never} · Last 24h {day}", {
                    started: stats.codes[c.code].started,
                    paid: stats.codes[c.code].paid,
                    free: stats.codes[c.code].free,
                    never: stats.codes[c.code].abandoned + stats.codes[c.code].open,
                    day: stats.codes[c.code].last24h,
                  })}
                  {stats.codes[c.code].lastAt ? " · " + tr("last used {date}", { date: new Date(stats.codes[c.code].lastAt!).toLocaleString(clientLocale(), { dateStyle: "medium", timeStyle: "short" }) }) : ""}
                  {Object.keys(stats.codes[c.code].revenue).length ? ` · ${revenueText(stats.codes[c.code].revenue)}` : ""}
                </span>
              )}
            </span>
            <span className="flex gap-3 text-xs">
              <button className="underline" onClick={() => copy(link(c.code), c.code)}>{copied === c.code ? tr("Copied ✓") : tr("Copy link")}</button>
              <button className="underline" onClick={() => (editing === c.code ? setEditing("") : startEdit(c))} aria-expanded={editing === c.code}>{tr("Edit")}</button>
              <button
                className={`underline ${c.active ? "text-bad" : ""}`}
                onClick={() => call("POST", { action: "set_active", code: c.code, active: !c.active }).then(refresh, (e) => setMsg(String(e.message)))}
              >
                {c.active ? tr("Switch off") : tr("Switch on")}
              </button>
            </span>
            {editing === c.code && (
              <form onSubmit={saveEdit} className="grid basis-full gap-3 rounded-xl bg-paper p-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="ec-uses">{tr("Uses per code")}</label>
                  <input id="ec-uses" type="number" min={1} max={100000} className="field disabled:opacity-40" value={edit.unlimited ? "" : edit.maxUses} disabled={edit.unlimited} placeholder={edit.unlimited ? tr("No limit") : ""} onChange={(e) => setEdit((x) => ({ ...x, maxUses: e.target.value }))} />
                  <label className="mt-1.5 flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={edit.unlimited} onChange={(e) => setEdit((x) => ({ ...x, unlimited: e.target.checked }))} />
                    {tr("No limit on uses (anyone with the code can use it)")}
                  </label>
                  <p className="mt-1 text-xs text-muted">{tr("Already used {used} times.", { used: c.used })}</p>
                </div>
                <div>
                  <label className="label" htmlFor="ec-ends">{tr("Stops working on")}</label>
                  <input id="ec-ends" type="datetime-local" min={localInput(Date.now())} max={localInput(Date.now() + 366 * 864e5)} className="field" value={edit.endsAt} onChange={(e) => setEdit((x) => ({ ...x, endsAt: e.target.value }))} />
                  <button type="button" className="mt-1.5 text-xs underline" onClick={() => setEdit((x) => ({ ...x, endsAt: "" }))}>{tr("Never")}</button>
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="ec-note">{tr("Note for you (optional)")}</label>
                  <input dir="auto" id="ec-note" maxLength={100} className="field" value={edit.note} onChange={(e) => setEdit((x) => ({ ...x, note: e.target.value }))} />
                </div>
                {c.percent >= 100 && edit.unlimited && !edit.endsAt && (
                  <p role="note" className="rounded-xl bg-warn-soft px-4 py-3 text-xs text-warn sm:col-span-2">{tr("A free code with no limit and no end date gives away free passes forever. Set an end date, or limit the uses.")}</p>
                )}
                {msg && <p role="alert" className="text-sm text-bad sm:col-span-2">{tr(msg)}</p>}
                <div className="flex gap-2 sm:col-span-2">
                  <button className="btn">{tr("Save changes")}</button>
                  <button type="button" className="btn-ghost" onClick={() => setEditing("")}>{tr("Cancel")}</button>
                </div>
              </form>
            )}
          </li>
        ))}
        {!codes.length && <li className="px-4 py-2.5 text-muted">{tr("No codes yet.")}</li>}
      </ul>
    </section>
  );
}
