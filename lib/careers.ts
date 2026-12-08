export interface CareerPath {
  id: string;
  label: string;
  /** Title keywords used to match postings to this path. */
  titles: RegExp;
}

// Order matters for guessCareerPath: within one line, the first path whose titles match wins,
// so narrow paths (mobile, full stack, data engineering, AI/ML, cloud) come before the broad ones.
export const CAREER_PATHS: CareerPath[] = [
  { id: "software", label: "Software engineering", titles: /\b(software|full[- ]?stack|engineer|developer)\b/i },
  { id: "mobile", label: "Mobile development", titles: /\b(mobile|ios|android|react native|flutter|kotlin|swift(ui)? developer)\b/i },
  { id: "fullstack", label: "Full stack engineering", titles: /\bfull[- ]?stack\b/i },
  { id: "frontend", label: "Frontend engineering", titles: /\b(front[- ]?end|ui engineer|web engineer|react)\b/i },
  { id: "backend", label: "Backend engineering", titles: /\b(back[- ]?end|api|platform|server|distributed)\b/i },
  { id: "qa", label: "QA / Test engineering", titles: /\b(qa|quality assurance|quality engineer|test (engineer|analyst|automation)|automation tester|software tester|(?<!pen(etration)? )tester|sdet)\b/i },
  // Before data analytics, so "SOC Analyst" is security work.
  { id: "security", label: "Security", titles: /\b(security|cyber\w*|appsec|detection|trust|penetration|pen ?tester|soc analyst|ethical hacker|threat)\b/i },
  { id: "ai-ml", label: "AI / ML engineering", titles: /\b(machine learning engineer|ml engineer|mlops|ai engineer|ai\/ml|llm|applied scientist|computer vision|nlp engineer)/i },
  { id: "data-science", label: "Data science / ML", titles: /\b(data scien|machine learning|\bml\b|ai engineer|research (engineer|scientist))/i },
  { id: "data-engineering", label: "Data engineering", titles: /\b(data engineer|analytics engineer|etl developer|data platform|big data)/i },
  { id: "data-analytics", label: "Data analytics", titles: /\b(analyst|analytics|business intelligence|\bbi\b)/i },
  { id: "cloud", label: "Cloud engineering", titles: /\b(cloud (engineer|architect|developer|administrator|consultant|specialist)|(aws|azure|gcp) (engineer|architect|developer))\b/i },
  { id: "devops", label: "DevOps / SRE / Infra", titles: /\b(devops|sre|site reliability|infrastructure|cloud)\b/i },
  { id: "product", label: "Product management", titles: /\b(product manager|product lead|\bpm\b|program manager)/i },
  { id: "design", label: "Design / UX", titles: /\b(designer|design|ux|ui|user research)/i },
  // \bwriter never matches "Underwriter".
  { id: "devrel", label: "Technical writing / DevRel", titles: /\b(writer|documentation|developer (relations|advocate|experience|education)|devrel)/i },
  { id: "solutions", label: "Solutions / Sales engineering", titles: /\b(solutions?|sales engineer|forward deployed|customer engineer)/i },
  { id: "support", label: "Customer success / Support", titles: /\b(customer success|support|account manager|onboarding)/i },
  { id: "marketing", label: "Marketing", titles: /\b(marketing|growth|content|brand|community|copywriter|editor|social media)/i },
  // Non-tech paths. Many employers on our boards hire for these too, and the aggregators carry plenty.
  { id: "sales", label: "Sales / Business development", titles: /\b(sales|account executive|business development|bdr|sdr|partnerships?)\b/i },
  { id: "finance", label: "Finance / Accounting", titles: /\b(accountant|accounting|finance|financial|audit|tax|payroll|treasury|actuar|controller|bookkeep|credit)/i },
  { id: "hr", label: "HR / Recruiting / People", titles: /\b(recruit|talent|human resources|\bhr\b|people (ops|operations|partner)|hrbp)/i },
  { id: "healthcare", label: "Healthcare / Medical", titles: /\b(nurse|nursing|physician|doctor|medical|clinical|clinician|pharmac|therapist|health coach|care coordinator|practice provider|dentist|midwife)/i },
  { id: "education", label: "Education / Training", titles: /\b(teacher|tutor|instructor|lecturer|curriculum|education|educator|learning (designer|experience)|trainer|facilitator)/i },
  { id: "legal", label: "Legal / Compliance", titles: /\b(legal|counsel|lawyer|attorney|paralegal|compliance|regulatory)/i },
  { id: "admin", label: "Admin / Office support", titles: /\b(administrative|admin assistant|executive assistant|office (manager|assistant)|receptionist|secretary|data entry|virtual assistant)/i },
  { id: "logistics", label: "Logistics / Supply chain", titles: /\b(logistics|supply chain|procurement|purchasing|warehouse|inventory|fleet|dispatch|fulfil?ment)/i },
  { id: "project", label: "Project management", titles: /\b(project manager|project coordinator|scrum master|delivery manager|pmo)\b/i },
  { id: "operations", label: "Operations", titles: /\b(operations|ops\b|business operations|chief of staff)/i },
];

/**
 * The tech paths "Which tech path fits me?" can suggest, with a short note on what each one does
 * so the AI picks by the work, not just the title. Every id is a CAREER_PATHS id, so a suggestion
 * filters live jobs with the same title rules as the career path dropdown.
 */
export const TECH_PATHS: Record<string, string> = {
  frontend: "builds the parts of websites and web apps people see and click (HTML, CSS, JavaScript, React)",
  backend: "builds servers, APIs and databases behind apps",
  fullstack: "builds both the web front end and the server side of a product",
  mobile: "builds iPhone and Android apps (Swift, Kotlin, React Native, Flutter)",
  devops: "automates building, shipping and running software (CI/CD, Docker, Kubernetes, monitoring)",
  cloud: "designs and runs systems on AWS, Azure or Google Cloud",
  security: "protects systems and data (cyber security, SOC, penetration testing, security engineering)",
  qa: "tests software by hand and with automated tests to catch bugs before users do",
  "data-analytics": "turns data into answers and dashboards (Excel, SQL, Power BI, Tableau)",
  "data-engineering": "builds the pipelines and warehouses that move and store data (SQL, Python, ETL, Spark, dbt)",
  "data-science": "finds patterns and predicts outcomes with statistics and models",
  "ai-ml": "builds and ships machine learning and AI features, including LLM apps",
  design: "designs how products look and work (UX research, UI design, Figma, prototyping)",
  product: "decides what a product team builds and why, and leads it to launch",
  devrel: "explains technology through docs, tutorials, talks and community (technical writing, developer relations)",
  software: "general software engineering when no narrower path fits",
};

export function careerById(id: string | null | undefined) {
  return CAREER_PATHS.find((c) => c.id === id) ?? null;
}

/**
 * Best-guess career path from the résumé's headline (first lines) and file name.
 * Specific paths are tried before the catch-all "software", so "Backend Software Engineer"
 * becomes backend. Returns "" when nothing matches; the user can always change it.
 */
export function guessCareerPath(resumeText: string, fileName = ""): string {
  const lines = [
    fileName.replace(/\.[a-z]+$/i, "").replace(/[-_]+/g, " "),
    // Headlines are short; long lines are experience sentences ("Wrote documentation…") and mislead.
    // Section headings ("Education: BSc…") are skipped, or every résumé would look like a teacher's.
    ...resumeText
      .split("\n")
      .map((l) => l.trim())
      .slice(0, 6)
      .filter((l) => l && l.length <= 80 && !SECTION_HEADING.test(l))
      .slice(0, 3),
  ];
  const ordered = [...CAREER_PATHS.filter((c) => c.id !== "software"), ...CAREER_PATHS.filter((c) => c.id === "software")];
  // Earliest line wins: the file name and headline say more than anything below them.
  for (const line of lines) {
    const hit = ordered.find((c) => c.titles.test(line));
    if (hit) return hit.id;
  }
  return "";
}

const SECTION_HEADING = /^(education|experience|work experience|skills|summary|profile|contact|certifications?|projects|references)\b/i;

/**
 * Skills we look for in job text. Matching against this fixed list keeps job
 * recommendations transparent: every match can be shown to the user.
 */
export const SKILL_LEXICON = [
  "JavaScript", "TypeScript", "Python", "Java", "Go", "Rust", "Ruby", "C++", "C#", "Kotlin", "Swift", "Scala", "PHP", "Elixir",
  "SQL", "PostgreSQL", "MySQL", "SQLite", "MongoDB", "Redis", "Elasticsearch", "Kafka", "GraphQL", "REST", "gRPC", "OpenAPI",
  "React", "Next.js", "Vue", "Angular", "Svelte", "Node.js", "HTML", "CSS", "Tailwind", "React Native", "iOS", "Android",
  "AWS", "GCP", "Azure", "Cloudflare", "Docker", "Kubernetes", "Terraform", "Linux", "CI/CD", "Git", "Observability",
  "Machine Learning", "Deep Learning", "PyTorch", "TensorFlow", "LLM", "NLP", "Computer Vision", "Statistics", "A/B testing",
  "Pandas", "Spark", "Airflow", "dbt", "Snowflake", "BigQuery", "Tableau", "Looker", "Excel", "ETL", "Data modeling",
  "Distributed systems", "Microservices", "System design", "Security", "OAuth", "Cryptography", "Networking",
  "Figma", "Prototyping", "User research", "Design systems", "Accessibility",
  "Technical writing", "Documentation", "API documentation", "Docs-as-code", "Markdown", "Tutorials", "Style guide",
  "Content strategy", "Editing", "Information architecture", "Developer experience", "SDK", "API design", "Open source",
  "Product strategy", "Roadmapping", "Stakeholder management", "Project management", "Agile", "Analytics",
  "SEO", "Content marketing", "Copywriting", "CRM", "Salesforce", "HubSpot", "Customer success", "Sales",
  "Communication", "Leadership", "Mentoring",
  // Non-tech skills
  "Accounting", "Bookkeeping", "Financial modeling", "Financial reporting", "Budgeting", "Forecasting", "Auditing", "IFRS", "GAAP",
  "QuickBooks", "Payroll", "Tax compliance", "Credit analysis", "Risk management",
  "Recruiting", "Talent acquisition", "Employee relations", "Performance management", "HRIS",
  "Lead generation", "Cold calling", "Account management", "Business development", "Negotiation", "Customer service", "Zendesk",
  "Patient care", "Nursing", "Electronic health records", "Clinical documentation", "Pharmacology",
  "Curriculum development", "Lesson planning", "Classroom management", "Instructional design",
  "Contract drafting", "Legal research", "Regulatory compliance", "KYC", "AML",
  "Microsoft Office", "Google Workspace", "Scheduling", "Data entry", "Event planning",
  "Supply chain", "Procurement", "Logistics", "Inventory management", "Vendor management",
  "Social media", "Public speaking", "Graphic design", "Canva", "Adobe Photoshop", "Video editing", "Translation",
];

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}

// Words that are also common English need stricter, case-sensitive patterns.
const OVERRIDES: Record<string, RegExp> = {
  Go: /\bGolang\b|\bGo(?=\s*(,|\/|\)|or\b|and\b))|[(,/]\s*Go\b/,
  REST: /\bREST(ful)?\b/,
  Rust: /\bRust\b/,
  Swift: /\bSwift\b/,
  Spark: /\bSpark\b/,
  Excel: /\bExcel\b/,
  Looker: /\bLooker\b/,
  Security: /\bsecurity (engineering|review|best practices)|\bappsec\b|\binfosec\b/i,
  Sales: /\bsales (cycle|process|experience|engineering)\b|\bB2B sales\b/i,
  Analytics: /\banalytics\b/i,
  Communication: /\bcommunication skills\b/i,
  Leadership: /\b(technical )?leadership\b/i,
  KYC: /\bKYC\b/,
  AML: /\bAML\b/,
  IFRS: /\bIFRS\b/,
  GAAP: /\bGAAP\b/,
  HRIS: /\bHRIS\b/,
};

const SKILL_RES = new Map(
  SKILL_LEXICON.map((s) => [s, OVERRIDES[s] ?? new RegExp(`(^|[^a-z0-9+#])${escapeRe(s)}(?![a-z0-9+#])`, "i")]),
);

// A quick check before the exact patterns. A skill's pattern can only match a text that contains the
// skill's words as whole words ("Data modeling" needs both "data" and "modeling"; "C++" needs "c";
// "Next.js" needs "next" and "js"). One pass over the text finds which of those words are present,
// and only skills whose words are all there are tested with their exact pattern. Same results as
// testing every pattern, at a small fraction of the cost: this runs over thousands of job descriptions.
type Need = { all: string[] } | { any: string[] } | null;
const OVERRIDE_WORDS: Record<string, string[]> = {
  Go: ["golang", "go"], REST: ["rest", "restful"], Rust: ["rust"], Swift: ["swift"], Spark: ["spark"], Excel: ["excel"],
  Looker: ["looker"], Security: ["security", "appsec", "infosec"], Sales: ["sales"], Analytics: ["analytics"],
  Communication: ["communication"], Leadership: ["leadership"], KYC: ["kyc"], AML: ["aml"], IFRS: ["ifrs"], GAAP: ["gaap"], HRIS: ["hris"],
};
const wordsOf = (s: string) => s.toLowerCase().match(/[a-z0-9]+/g) ?? [];
function needFor(s: string): Need {
  if (OVERRIDE_WORDS[s]) return { any: OVERRIDE_WORDS[s] };
  if (OVERRIDES[s]) return null; // an override without listed words is always tested in full
  const all = wordsOf(s);
  return all.length ? { all } : null;
}
const SKILL_NEEDS = new Map(SKILL_LEXICON.map((s) => [s, needFor(s)]));
const LEXICON_WORDS = new Set([...SKILL_NEEDS.values()].flatMap((n) => (n ? ("all" in n ? n.all : n.any) : [])));
const LONGEST_WORD = Math.max(...[...LEXICON_WORDS].map((w) => w.length));

/** Which of `wanted` appear in the text as whole words (runs of a–z and 0–9, any case). One pass, no regular expressions. */
export function wordsPresent(text: string, wanted: Set<string> = LEXICON_WORDS, longest = LONGEST_WORD): Set<string> {
  const found = new Set<string>();
  const lower = text.toLowerCase();
  let start = -1;
  for (let i = 0; i <= lower.length; i++) {
    const c = i < lower.length ? lower.charCodeAt(i) : 32;
    if ((c >= 97 && c <= 122) || (c >= 48 && c <= 57)) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      if (i - start <= longest) {
        const w = lower.slice(start, i);
        if (wanted.has(w)) found.add(w);
      }
      start = -1;
    }
  }
  return found;
}

export function skillsIn(text: string, candidates: Iterable<string> = SKILL_LEXICON): string[] {
  const list = [...candidates];
  const needs = list.map((s) => (SKILL_NEEDS.has(s) ? SKILL_NEEDS.get(s)! : needFor(s)));
  const custom = list.some((s) => !SKILL_NEEDS.has(s));
  const wanted = custom ? new Set(needs.flatMap((n) => (n ? ("all" in n ? n.all : n.any) : []))) : LEXICON_WORDS;
  const present = wordsPresent(text, wanted, custom ? Math.max(0, ...[...wanted].map((w) => w.length)) : LONGEST_WORD);
  const found: string[] = [];
  list.forEach((s, i) => {
    const n = needs[i];
    if (n && ("all" in n ? !n.all.every((w) => present.has(w)) : !n.any.some((w) => present.has(w)))) return;
    const re = SKILL_RES.get(s) ?? new RegExp(`(^|[^a-z0-9+#])${escapeRe(s)}(?![a-z0-9+#])`, "i");
    if (re.test(text)) found.push(s);
  });
  return found;
}

/** The skills a job asks for: from what was stored with it, or worked out from its text. */
export const jobSkills = (job: { title: string; description: string; skills?: string[] }) => job.skills ?? skillsIn(`${job.title}\n${job.description}`);
