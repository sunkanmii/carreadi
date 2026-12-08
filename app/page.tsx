
import { useText } from "@/lib/useText";
import Analyzer from "@/components/Analyzer";
import CheckedCounter from "@/components/CheckedCounter";
import WelcomeBack from "@/components/WelcomeBack";

export default function Home() {
  const tr = useText();
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-10 sm:py-16">
      <div className="w-full max-w-xl text-center">
        <p className="mb-3 inline-block rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent">{tr("Your AI career partner")}</p>
        <h1 className="text-[2rem] leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl">{tr("Your next job isn’t a guessing game.")}</h1>
        <p className="mx-auto mt-4 max-w-md text-[15px] text-muted text-pretty">{tr("Upload your CV. See what employers want, what you already have, what you’re missing, and exactly what to do next.")}</p>
        <ul className="mx-auto mt-5 max-w-md space-y-1.5 text-start text-sm text-ink">
          <li>✓ {tr("Every strength is checked against a quote from your CV, not guessed.")}</li>
          <li>✓ {tr("Matched to live jobs from employers’ own career pages, including in Nigeria.")}</li>
          <li>✓ {tr("Day passes priced in naira or dollars. One-time payment, no subscription, and we don’t keep your CV.")}</li>
        </ul>
        <CheckedCounter />
      </div>
      <WelcomeBack />
      <Analyzer />
    </div>
  );
}
