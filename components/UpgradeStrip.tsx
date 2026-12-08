"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "@/lib/client/analytics";
import { clientLocale } from "@/lib/client/locale";
import { visitorPricing, type Pricing } from "@/lib/client/pass";
import { FREE_MATCHES, PASSES, PASS_MATCHES, formatPrice, priceOf } from "@/lib/plans";
import { useText } from "@/lib/useText";

/**
 * Sits at the top of a free preview, where the visitor has just seen their score: says what a pass adds
 * and what the cheapest one costs, with one button to the passes. Links only; checkout lives on /plans.
 */
export default function UpgradeStrip({ locked, from }: { locked: number; from: "results" | "limit" }) {
  const tr = useText();
  const [pricing, setPricing] = useState<Pricing | null>(null);
  useEffect(() => {
    void visitorPricing().then(setPricing);
  }, []);
  const day = PASSES.day;
  const price = pricing ? formatPrice(priceOf("day", pricing.currency), pricing.currency, clientLocale()) : "";
  return (
    <section aria-labelledby="upgrade-strip" className="mt-6 rounded-2xl border border-accent/30 bg-white p-4">
      <h2 id="upgrade-strip" className="text-sm font-semibold">
        {locked > 0 ? tr("{count, plural, one {# gap is still locked.} other {# gaps are still locked.}} Unlock the full report.", { count: locked }) : tr("Unlock the full report.")}
      </h2>
      <ul className="mt-2 space-y-1 text-sm text-muted">
        <li>✓ {tr("Every gap, with steps, deliverables and resources")}</li>
        <li>✓ {tr("Your full roadmap, saved and editable")}</li>
        <li>✓ {tr("Your top {count} job matches in full, not just {free}", { count: PASS_MATCHES, free: FREE_MATCHES })}</li>
        <li>✓ {tr("{count} full analyses, so you can fix your CV and re-check", { count: day.analyses })}</li>
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Link href="/plans" className="btn w-full sm:w-auto" onClick={() => track("upgrade_cta", { from })}>
          {price ? tr("Unlock from {price}", { price }) : tr("See passes")}
        </Link>
        <span className="text-xs text-muted">{tr("One-time payment. No subscription.")}</span>
      </div>
    </section>
  );
}
