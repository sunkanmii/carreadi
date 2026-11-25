"use client";
import Link from "next/link";
import { track } from "@/lib/client/analytics";
import type { LockedMatch } from "@/lib/recommend";
import { useText } from "@/lib/useText";

/**
 * The matches a free visitor can't open yet, listed by title, company and place so it's clear how
 * many real jobs fit. Why each one fits and the skills it wants come with a pass.
 */
export default function LockedMatches({ matches, liveJobs }: { matches: LockedMatch[]; liveJobs?: number }) {
  const tr = useText();
  if (!matches.length) return null;
  return (
    <section aria-labelledby="locked-matches" className="rounded-2xl border border-accent/30 bg-accent-soft/40 p-4">
      <h2 id="locked-matches" className="text-sm font-semibold">
        {tr("{count, plural, one {# more job matches your CV} other {# more jobs match your CV}}", { count: matches.length })}
      </h2>
      <p className="mt-1 text-xs text-muted">{tr("A pass shows why each one fits, the skills it asks for that you have and don't, and a check against your CV.")}</p>
      <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
        {matches.map((m) => (
          <li key={m.id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
            <span aria-hidden="true" className="mt-0.5 text-xs">🔒</span>
            <span className="min-w-0">
              <span dir="auto" className="block font-medium">{m.title}</span>
              <span dir="auto" className="block text-xs break-words text-muted">{m.company} · {m.location}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Link href="/plans" className="btn" onClick={() => track("locked_matches_cta", { count: matches.length })}>
          {tr("Unlock all {count} matches", { count: matches.length })}
        </Link>
        {!!liveJobs && <Link href="/jobs" className="text-sm underline">{tr("Browse all {count} live jobs", { count: liveJobs })}</Link>}
      </div>
    </section>
  );
}
