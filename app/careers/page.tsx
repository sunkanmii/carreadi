import type { Metadata } from "next";
import Link from "next/link";
import { getText } from "@/i18n/server";
import { useText } from "@/lib/useText";
import { DEMAND_SOURCES, NINETY_DAY_PLAN, SCAM_SAFETY, TECH_CAREERS, type ResourceCost } from "@/lib/techCareers";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getText();
  const title = t("Tech careers for 2027: beginner roadmaps — Carreadi");
  const description = t("Ten tech careers with a simple Learn, Build, Show path for beginners, plus a 90-day plan. Demand figures are projections, not guarantees.");
  return {
    title,
    description,
    alternates: { canonical: "/careers" },
    openGraph: { type: "website", url: "/careers", siteName: "Carreadi", title, description, images: [{ url: "/og.png", width: 1200, height: 630, alt: "Carreadi: your next job isn't a guessing game." }] },
    twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
  };
}

export default function Page() {
  const tr = useText();
  const costLabel: Record<ResourceCost, string> = { free: tr("Free"), mixed: tr("Free tier + paid"), paid: tr("Paid") };
  return (
    <div className="mx-auto w-full max-w-2xl py-10">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{tr("10 tech careers for 2027: beginner roadmaps")}</h1>
      <p className="mt-3 text-[15px] text-muted text-pretty">{tr("Pick ONE path, finish one project, then decide if it fits you. Each roadmap has three steps: Learn, Build, Show.")}</p>
      <p className="mt-3 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn" role="note">{tr("Demand is based on projections (World Economic Forum Future of Jobs Report 2027 and US BLS), not guarantees.")}</p>
      <p className="mt-3 text-[15px] text-ink text-pretty"><b>{tr("First step for all 10:")}</b> {tr("learn to use AI tools well (ChatGPT, Claude, Copilot-style tools). The WEF names AI literacy as the fastest-growing skill.")}</p>

      <nav aria-label={tr("Careers on this page")} className="mt-6">
        <ul className="flex flex-wrap gap-2">
          {TECH_CAREERS.map((c) => (
            <li key={c.id}><a href={`#${c.id}`} className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-3.5 text-sm text-ink hover:border-accent">{c.title}</a></li>
          ))}
        </ul>
      </nav>

      <div className="mt-8 space-y-5">
        {TECH_CAREERS.map((c, i) => (
          <section key={c.id} id={c.id} aria-labelledby={`${c.id}-h`} className="card scroll-mt-4 p-5">
            <p className="text-xs font-medium text-accent">{tr("Career {value0} of {value1}", { value0: i + 1, value1: TECH_CAREERS.length })}</p>
            <h2 id={`${c.id}-h`} className="mt-1 text-xl font-semibold tracking-tight text-balance">{c.title}</h2>
            <dl className="mt-4 space-y-3 text-[15px]">
              <Step label={tr("Learn")} text={c.learn} />
              <Step label={tr("Build")} text={c.build} />
              <Step label={tr("Show")} text={c.show} />
            </dl>
            {c.note && <p className="mt-3 text-sm text-muted"><b>{tr("Note:")}</b> {c.note}</p>}
            {c.warning && <p className="mt-3 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn"><b>{tr("Warning:")}</b> {c.warning}</p>}
            {c.resources.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-medium">{tr("Where to start")}</h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {c.resources.map((r) => (
                    <li key={r.name}>
                      {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-accent">{r.name}</a> : r.name}
                      <span className="ms-2 rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent">{costLabel[r.cost]}</span>
                      {r.note && <span className="block text-muted">{r.note}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Link href="/" className="btn mt-5 w-full sm:w-auto">{tr("Check my CV for this path")}</Link>
          </section>
        ))}
      </div>

      <section aria-labelledby="plan-h" className="mt-10">
        <h2 id="plan-h" className="text-xl font-semibold tracking-tight">{tr("A simple 90-day plan for any path")}</h2>
        <ol className="mt-3 space-y-2 text-[15px]">
          {NINETY_DAY_PLAN.map((p) => <li key={p.days}><b>{p.days}:</b> {p.text}</li>)}
        </ol>
      </section>

      <section aria-labelledby="scam-h" className="mt-10 rounded-2xl border border-warn/40 bg-warn-soft p-5">
        <h2 id="scam-h" className="text-lg font-semibold tracking-tight text-warn">{tr("Stay safe when job hunting")}</h2>
        <ul className="mt-3 list-disc space-y-1.5 ps-5 text-[15px] text-ink">
          {SCAM_SAFETY.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </section>

      <section aria-labelledby="src-h" className="mt-10 text-sm text-muted">
        <h2 id="src-h" className="font-medium text-ink">{tr("Sources for demand figures")}</h2>
        <ul className="mt-2 list-disc space-y-1 ps-5">
          {DEMAND_SOURCES.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{s.name}</a></li>)}
        </ul>
        <p className="mt-3">{tr("This is general guidance, not a promise of employment. Resource availability and pricing change: check each site before relying on it.")}</p>
      </section>
    </div>
  );
}

function Step({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-wide text-accent uppercase">{label}</dt>
      <dd className="mt-0.5 text-pretty">{text}</dd>
    </div>
  );
}
