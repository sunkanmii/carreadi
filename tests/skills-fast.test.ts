import { describe, expect, it } from "vitest";
import { skillsIn, wordsPresent } from "@/lib/careers";
import { recommend } from "@/lib/recommend";
import type { Job } from "@/lib/types";

describe("skillsIn quick check", () => {
  it("still finds skills written with symbols, dots and several words", () => {
    const found = skillsIn("We use C++, C#, Next.js and Node.js. Data modeling, CI/CD, A/B testing and machine learning. #KYC checks.");
    expect(found).toEqual(expect.arrayContaining(["C++", "C#", "Next.js", "Node.js", "Data modeling", "CI/CD", "A/B testing", "Machine Learning", "KYC"]));
  });
  it("needs every word of a multi-word skill, as whole words", () => {
    expect(skillsIn("Strong data skills and 3D modeling")).not.toContain("Data modeling");
    expect(skillsIn("javascripting is not a word we want")).not.toContain("JavaScript");
  });
  it("keeps the strict rules for words that are also plain English", () => {
    expect(skillsIn("Let's go build it, we rest on Fridays")).toEqual([]);
    expect(skillsIn("Experience with Golang")).toContain("Go");
  });
  it("works with a custom list of skills", () => {
    expect(skillsIn("Experience with Kubernetes and Rust", ["Kubernetes", "Haskell"])).toEqual(["Kubernetes"]);
  });
  it("finds whole words in one pass, ignoring case", () => {
    expect([...wordsPresent("SQL, sql; MySQL", new Set(["sql", "mysql", "go"]), 5)].sort()).toEqual(["mysql", "sql"]);
  });
});

describe("recommend with stored skills", () => {
  const job = (id: string, title: string, skills: string[] | undefined, description = ""): Job => ({
    id, provider: "greenhouse", company: "Acme", title, description, location: "Remote", remote: "remote", remoteWorldwide: true,
    employmentType: null, salary: null, sourceUrl: "https://example.com", applyUrl: "https://example.com", publishedAt: null, lastChecked: "2026-11-25", skills,
  });

  it("uses the skills stored with a job instead of reading its description again", () => {
    const [r] = recommend([job("a", "Data Analyst", ["SQL", "Python"], "nothing useful here")], { skills: ["SQL"] });
    expect(r.matched).toEqual(["SQL"]);
    expect(r.missing).toEqual(["Python"]);
  });
  it("works out skills for jobs cached before skills were stored", () => {
    const [r] = recommend([job("b", "Data Analyst", undefined, "You know SQL and Python")], { skills: ["Python"] });
    expect(r.matched).toEqual(["Python"]);
  });
  it("checks hard requirements and builds summaries only for the jobs it returns", () => {
    const jobs = Array.from({ length: 50 }, (_, i) => job(`j${i}`, "Engineer", ["SQL"], i === 0 ? "We are unable to sponsor visas" : "x"));
    const recs = recommend(jobs, { skills: ["SQL"] }, 5);
    expect(recs).toHaveLength(5);
    expect(recs[0].job).not.toHaveProperty("skills");
    expect(recs[0].job).not.toHaveProperty("description");
    expect(recs.find((r) => r.job.id === "j0")?.reasons.join(" ")).toMatch(/work authorization/);
  });
});
