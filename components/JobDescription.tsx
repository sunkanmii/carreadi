"use client";
import { useState } from "react";
import { api } from "@/lib/client/http";
import { PROVIDER_NAMES, type Job } from "@/lib/types";
import { safeHref } from "@/lib/url";
import { useText } from "@/lib/useText";

/**
 * "Read the full job description": the whole posting, not a summary, so people can see exactly what
 * the check was based on. Pass `id` for a listed job (loaded when opened) or `text` for a pasted or
 * linked job. Use `key={id}` where the job can change, so a new job starts closed.
 */
export default function JobDescription({ id, text }: { id?: string; text?: string }) {
  const tr = useText();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState<string | null>(text ?? null);
  const [job, setJob] = useState<Job | null>(null);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    setOpen(!open);
    if (open || body !== null || !id) return;
    try {
      const { job } = await api<{ job: Job }>(`/api/jobs/${encodeURIComponent(id)}`);
      setJob(job);
      setBody(job.description?.trim() || tr("No description provided."));
    } catch {
      setFailed(true);
    }
  }

  if (!id && !text?.trim()) return null;
  const panel = `jd-${id ?? "text"}`.replace(/[^A-Za-z0-9_-]/g, "_");
  return (
    <div className="mt-3">
      <button type="button" className="text-sm text-muted underline underline-offset-2 hover:text-ink" aria-expanded={open} aria-controls={panel} onClick={toggle}>
        {open ? tr("Hide the job description") : tr("Read the full job description")}
      </button>
      {open && (
        <div id={panel} dir="auto" className="mt-2 max-h-96 overflow-y-auto rounded-xl bg-paper p-3 text-sm leading-relaxed whitespace-pre-line">
          {failed ? tr("Couldn't load this posting.") : (body ?? tr("Loading…"))}
          {job && (
            <p className="mt-3 text-xs text-muted">
              {tr("Source: ")}{PROVIDER_NAMES[job.provider]} ·{" "}
              <a href={safeHref(job.sourceUrl)} target="_blank" rel="noopener noreferrer" className="underline">{tr("original posting ↗")}</a>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
