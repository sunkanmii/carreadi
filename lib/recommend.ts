import { careerById, jobSkills } from "./careers";
import type { Job, JobSummary } from "./types";
import { summarize } from "./jobs";

export type Tier = "apply" | "review" | "future";

export interface Recommendation {
  job: JobSummary;
  tier: Tier;
  matched: string[];
  missing: string[];
  /** How many tracked skills the posting lists in total (matched + missing, before trimming). */
  listed: number;
  reasons: string[];
}

/** A match a free visitor can see exists, without why it fits or the skills it wants. */
export interface LockedMatch {
  id: string;
  title: string;
  company: string;
  location: string;
  tier: Tier;
}

export interface Profile {
  skills: string[];
  careerPath?: string;
  location?: string;
  remote?: "any" | "remote" | "hybrid" | "onsite";
}

const HARD_REQUIREMENTS: [RegExp, string][] = [
  [/\([A-Z][a-z]+[- ][Ss]peaking\)|\b[Ff]luen(t|cy) in [A-Z][a-z]+/, "a specific language"],
  [/\bsecurity clearance\b|\b(TS\/SCI|top secret)\b/i, "a security clearance"],
  [/\b(must|required to) (be )?(legally )?authori[sz]ed to work\b|\bno (visa )?sponsorship\b|\bunable to sponsor\b/i, "existing work authorization"],
  [/\bmust (reside|live|be based) in\b/i, "living in a specific place"],
];

/** Hard eligibility conditions we can detect verbatim. These are never auto-cleared. */
export function hardRequirements(text: string): string[] {
  return HARD_REQUIREMENTS.filter(([re]) => re.test(text)).map(([, label]) => label);
}

// A job's skills, worked out once per Worker instance for jobs cached before skills were stored
// with them. Keyed by the job object, so it is dropped with the jobs cache.
const skillMemo = new WeakMap<Job, string[]>();
function skillsOf(job: Job): string[] {
  if (job.skills) return job.skills;
  let s = skillMemo.get(job);
  if (!s) skillMemo.set(job, (s = jobSkills(job)));
  return s;
}

/**
 * Transparent, rule-based ranking. Inputs are the skills the AI verified in the résumé;
 * every classification lists the exact criteria that produced it. No hiring probabilities.
 *
 * Runs on every request over a few thousand jobs within a tight CPU budget, so the per-job pass only
 * compares stored skill lists. Reading descriptions (hard requirements) and building summaries
 * happens only for the few jobs that make the final list.
 */
export function recommend(jobs: Job[], p: Profile, limit = 12): Recommendation[] {
  const career = careerById(p.careerPath);
  const userSkills = new Set(p.skills.map((s) => s.toLowerCase()));
  const loc = p.location?.trim().toLowerCase();
  const ranked: { job: Job; wanted: string[]; matched: string[]; coverage: number; locOk: boolean; remoteOk: boolean; score: number }[] = [];

  for (const job of jobs) {
    if (career && !career.titles.test(job.title)) continue;
    const wanted = skillsOf(job);
    const matched = wanted.filter((s) => userSkills.has(s.toLowerCase()));
    if (!matched.length && !career) continue;
    const coverage = wanted.length ? matched.length / wanted.length : 0;
    const locOk = !loc || job.location.toLowerCase().includes(loc) || job.remoteWorldwide;
    const remoteOk = !p.remote || p.remote === "any" || job.remote === p.remote;
    // Matched count outweighs coverage: a posting that lists 1 skill you have (100%) shouldn't beat one listing 4 of 10.
    ranked.push({ job, wanted, matched, coverage, locOk, remoteOk, score: matched.length * 2 + coverage * 5 + (locOk ? 3 : 0) + (remoteOk ? 1 : 0) });
  }

  return ranked
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ job, wanted, matched, coverage, locOk, remoteOk }) => {
      const missing = wanted.filter((s) => !userSkills.has(s.toLowerCase()));
      const reasons: string[] = [];
      if (wanted.length === 1) reasons.push(matched.length ? "You have the 1 skill it lists" : "You don't have the 1 skill it lists");
      else if (wanted.length) reasons.push(`You have ${matched.length} of the ${wanted.length} skills it lists`);
      else reasons.push("Posting lists few skills we can check — read it directly");
      if (loc) reasons.push(locOk ? `Location fits (${job.location})` : `Location may not fit: ${job.location}`);
      if (job.remote === "remote" && !job.remoteWorldwide) reasons.push(`Remote, limited to: ${job.location}`);
      if (!remoteOk)
        reasons.push(job.remote === "unknown" ? "Work style not stated in the posting" : `Work style is ${job.remote}, you prefer ${p.remote}`);

      const hard = hardRequirements(`${job.title}\n${job.description}`);
      if (hard.length) reasons.push(`Requires ${hard.join(" and ")} — check you qualify`);

      let tier: Tier;
      if (locOk && remoteOk && !hard.length && coverage >= 0.5 && matched.length >= 3) tier = "apply";
      else if (locOk && coverage >= 0.25) tier = "review";
      else tier = "future";

      return { job: summarize(job), tier, matched, missing: missing.slice(0, 6), listed: wanted.length, reasons };
    });
}
