/**
 * Source content for the public /careers page (from tech-careers-2027-roadmap.md).
 * Demand statements are projections, not guarantees. No salary or growth figures are stored here
 * on purpose: only what the source file says.
 *
 * Links appear only for resources whose pages were reachable and confirmed real (see `cost`).
 * `cost` is what we could confirm, so the page never promises "free" where a paid tier exists:
 *   free  = the resource itself is free to use
 *   mixed = a free tier or free content exists, but some parts are paid
 *   paid  = paid
 */
export type ResourceCost = "free" | "mixed" | "paid";
export interface Resource { name: string; url?: string; cost: ResourceCost; note?: string }
export interface TechCareer {
  id: string;
  title: string;
  learn: string;
  build: string;
  show: string;
  /** Extra source lines shown as a short note (e.g. "Warning"). */
  warning?: string;
  note?: string;
  resources: Resource[];
}

export const TECH_CAREERS_AS_OF = "December 2026";

export const TECH_CAREERS: TechCareer[] = [
  {
    id: "ai-ml-engineer",
    title: "AI / Machine Learning Engineer",
    learn: "Python, then basic statistics and linear algebra. Then Kaggle Learn courses, fast.ai, and Hugging Face courses.",
    build: "A small model that solves a real problem (for example, a text classifier), then deploy it as a simple web app.",
    show: "Public GitHub repo with a README explaining the problem, data, result, and what failed.",
    resources: [
      { name: "Kaggle Learn", url: "https://www.kaggle.com/learn", cost: "free" },
      { name: "fast.ai: Practical Deep Learning", url: "https://course.fast.ai/", cost: "free" },
      { name: "Hugging Face Learn", url: "https://huggingface.co/learn", cost: "free" },
    ],
  },
  {
    id: "cybersecurity",
    title: "Cybersecurity Specialist",
    learn: "Networking basics, Linux, and how the web works. Practice on TryHackMe and OverTheWire. Read OWASP Top 10.",
    build: "Write up your lab findings (what you attacked in a practice lab, how you found it, how to fix it).",
    show: "Public write-ups. Consider an entry certificate such as CompTIA Security+ later (paid).",
    warning: "Only test systems you own or have written permission to test.",
    resources: [
      { name: "TryHackMe", url: "https://tryhackme.com/", cost: "mixed", note: "Free rooms and limited daily lab time; some learning paths need a paid plan." },
      { name: "OverTheWire wargames", url: "https://overthewire.org/wargames/", cost: "free" },
      { name: "OWASP Top 10", url: "https://owasp.org/projects/top-ten", cost: "free" },
      { name: "CompTIA Security+", url: "https://www.comptia.org/en-us/certifications/security/", cost: "paid", note: "Exam fee applies." },
    ],
  },
  {
    id: "data-engineer",
    title: "Data Engineer",
    learn: "SQL first, then Python, then cloud basics. DataTalks.Club's Data Engineering Zoomcamp is a free structured course.",
    build: "A pipeline that pulls data from a public API, cleans it, stores it in a database, and updates on a schedule.",
    show: "Repo with a diagram of the pipeline and a short write-up on reliability (what happens when it fails).",
    resources: [
      { name: "Data Engineering Zoomcamp (DataTalks.Club)", url: "https://github.com/DataTalksClub/data-engineering-zoomcamp", cost: "free" },
    ],
  },
  {
    id: "data-analyst",
    title: "Data Scientist and Analyst",
    learn: "Excel/Sheets, SQL, Python (pandas), then charts and basic statistics.",
    build: "Analyse a public dataset (Kaggle, government open data) and answer a business question.",
    show: "A dashboard or short report with a clear recommendation. Decisions matter more than fancy charts.",
    resources: [
      { name: "Kaggle Learn (pandas, SQL, data visualization)", url: "https://www.kaggle.com/learn", cost: "free" },
    ],
  },
  {
    id: "ai-solutions-architect",
    title: "AI Solutions / Agent Architect",
    learn: "Python or JavaScript, APIs, and how large language models are called. Learn tool use, retrieval, and prompt design from the official docs of the model providers.",
    build: "An agent that completes a real workflow end to end (for example, sorting and summarising your own emails), with logging and a fallback when it fails.",
    show: "A short demo video plus an architecture diagram. Pick one industry and solve one of its problems.",
    note: "This title is new and fuzzy. Look at actual job postings to see what employers ask for.",
    resources: [
      { name: "Claude API docs", url: "https://platform.claude.com/docs/en/home", cost: "free", note: "Docs are free to read; API calls are billed." },
      { name: "OpenAI API docs", url: "https://developers.openai.com/api/docs", cost: "free", note: "Docs are free to read; API calls are billed." },
    ],
  },
  {
    id: "process-automation",
    title: "Process Automation Specialist",
    learn: "No-code tools first (Zapier, Make, n8n), then basic scripting (Python or JavaScript) and APIs.",
    build: "Automate a real process for a small business or yourself (invoices, lead capture, report sending). Measure hours saved.",
    show: "Before and after case study with the time saved.",
    resources: [
      { name: "Zapier", url: "https://zapier.com/pricing", cost: "mixed", note: "Free plan with a monthly task limit; paid plans for more." },
      { name: "Make", url: "https://www.make.com/en/pricing", cost: "mixed", note: "Free plan with monthly limits; paid plans for more." },
      { name: "n8n", url: "https://n8n.io/pricing/", cost: "mixed", note: "Hosted plans are paid after a free trial. Check the pricing page for self-hosting terms." },
    ],
  },
  {
    id: "ai-product-manager",
    title: "AI Product Manager",
    learn: "Product basics (user problems, prioritising, metrics), plus how AI models work at a high level and where they fail.",
    build: "A product spec for an AI feature: the user problem, success metric, risks, and what happens when the model is wrong.",
    show: "Publish the spec. Better still, test it with 5 real users and write what you learned.",
    resources: [],
  },
  {
    id: "cloud-infrastructure",
    title: "Cloud and AI Infrastructure Engineer",
    learn: "Linux, networking, then one cloud (AWS, Azure, or Google Cloud). Use their free learning platforms (AWS Skill Builder, Microsoft Learn). Then Docker and basic Kubernetes.",
    build: "Deploy a small app in the cloud using code (infrastructure as code), with monitoring and a cost limit.",
    show: "Repo plus diagram. Consider one entry cloud certification (paid).",
    warning: "Set billing alerts before you start so a mistake doesn't cost you money.",
    resources: [
      { name: "AWS Skill Builder", url: "https://skillbuilder.aws/", cost: "mixed", note: "Many free courses; some content needs a paid subscription." },
      { name: "Microsoft Learn", url: "https://learn.microsoft.com/training/", cost: "free" },
      { name: "Docker: Get started", url: "https://docs.docker.com/get-started/", cost: "free" },
      { name: "Kubernetes basics tutorial", url: "https://kubernetes.io/docs/tutorials/kubernetes-basics/", cost: "free" },
    ],
  },
  {
    id: "ai-safety-compliance",
    title: "AI Safety, Ethics and Compliance Specialist",
    learn: "NIST AI Risk Management Framework, the EU AI Act overview, and data protection basics (including Nigeria's data protection law). Learn how bias and privacy problems appear in models.",
    build: "Audit a public AI tool or dataset against a checklist: bias tests, privacy risks, documentation gaps.",
    show: "A written audit report. Stick to documented evidence and your own test results.",
    resources: [
      { name: "NIST AI Risk Management Framework", url: "https://www.nist.gov/itl/ai-risk-management-framework", cost: "free" },
      { name: "EU AI Act explorer (independent site, not the official text)", url: "https://artificialintelligenceact.eu/", cost: "free" },
      { name: "Nigeria Data Protection Commission", url: "https://ndpc.gov.ng/", cost: "free" },
    ],
  },
  {
    id: "robotics-automation",
    title: "Robotics and Automation Engineer",
    learn: "Basic electronics, programming (Python and C/C++), and Arduino or Raspberry Pi. Then ROS (Robot Operating System) and its documentation.",
    build: "A simple robot or automated device that senses and acts (for example, a line follower). Simulators help if hardware is expensive.",
    show: "Video of it working, with a wiring diagram and code.",
    resources: [
      { name: "Arduino tutorials", url: "https://docs.arduino.cc/tutorials/", cost: "free" },
      { name: "ROS documentation", url: "https://docs.ros.org/", cost: "free" },
    ],
  },
];

export const NINETY_DAY_PLAN: { days: string; text: string }[] = [
  { days: "Days 1–30", text: "Learn the basics and finish the first course." },
  { days: "Days 31–60", text: "Build one real project. Ship something imperfect." },
  { days: "Days 61–90", text: "Write it up, post it publicly, and apply to or contact 10 specific people or roles." },
];

export const SCAM_SAFETY: string[] = [
  "Never pay a \"recruiter\" for training, background checks or software.",
  "Don't share ID or bank details before you have a verified offer.",
  "Verify jobs through the company's official careers page.",
];

export const DEMAND_SOURCES: { name: string; url: string }[] = [
  { name: "World Economic Forum, The Future of Jobs Report 2027", url: "https://www.weforum.org/publications/the-future-of-jobs-report-2027" },
  { name: "US Bureau of Labor Statistics, Employment Projections", url: "https://www.bls.gov/emp/" },
];
