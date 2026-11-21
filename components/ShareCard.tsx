"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { track } from "@/lib/client/analytics";
import { CARD_LINK, canShareFiles, cardModel, renderCard, shareCard, type CardText } from "@/lib/client/scoreCard";
import { currentEntry, type Saved } from "@/lib/client/store";
import { direction } from "@/lib/i18n";
import { useText } from "@/lib/useText";

/**
 * "Share my score": makes a picture of the readiness percentage that can be posted to WhatsApp,
 * Instagram, LinkedIn and so on. Free for everyone, since every share is an introduction to Carreadi.
 * The card holds only the percentage and the job title (optional), never CV text or a company.
 */
export default function ShareCard({ data }: { data: Saved }) {
  const tr = useText();
  const locale = useLocale();
  const dir = direction(locale);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [withRole, setWithRole] = useState(true);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState("");
  const [previous, setPrevious] = useState<ReturnType<typeof currentEntry>>();

  const model = useMemo(() => (data.analysis ? cardModel(data.analysis, previous?.previous) : null), [data.analysis, previous]);

  const text = useMemo<CardText | null>(() => {
    if (!model) return null;
    return {
      eyebrow: tr("My career readiness"),
      headline: withRole && model.role ? tr("Ready for {role}", { role: model.role }) : tr("Ready for my next job"),
      detail: tr("{shown} of {total} requirements already shown on my CV", { shown: model.shown, total: model.total }),
      progress: model.previousPercent !== null && model.percent > model.previousPercent ? tr("Up from {percent}%", { percent: model.previousPercent }) : undefined,
      cta: tr("How ready are you?"),
    };
  }, [model, withRole, tr]);

  const caption = model
    ? `${withRole && model.role ? tr("I'm {percent}% ready for {role}.", { percent: model.percent, role: model.role }) : tr("I'm {percent}% ready for my next job.", { percent: model.percent })} ${tr("Check how ready you are:")} ${CARD_LINK}`
    : "";

  // Draw the picture whenever the dialog is open and something it shows changes.
  useEffect(() => {
    if (!open || !model || !text) return;
    let gone = false;
    setFailed(false);
    void renderCard(model, text, dir).then((b) => {
      if (gone) return;
      if (!b) return setFailed(true);
      setBlob(b);
      setUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(b);
      });
    });
    return () => {
      gone = true;
    };
  }, [open, model, text, dir]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const onClose = () => {
      setOpen(false);
      opener.current?.focus();
    };
    d.addEventListener("close", onClose);
    return () => d.removeEventListener("close", onClose);
  }, []);

  if (!model) return null;

  function show() {
    setPrevious(currentEntry());
    setNote("");
    setOpen(true);
    dialog.current?.showModal();
  }
  const say = (m: string) => {
    setNote(m);
    setTimeout(() => setNote(""), 3500);
  };
  const stat = (method: string) => track("score_card_shared", { method, percent: model.percent, role_shown: withRole });

  async function share() {
    if (!blob) return;
    const r = await shareCard(blob, caption);
    if (r === "shared") (stat("share_sheet"), say(tr("Shared ✓")));
    else if (r === "unsupported") say(tr("This browser can't share pictures. Use Download instead."));
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(caption);
      stat("copy_caption");
      say(tr("Caption copied ✓"));
    } catch {
      say(tr("This browser blocked copying. Select the caption and copy it."));
    }
  }

  return (
    <>
      <button ref={opener} type="button" className="btn-ghost" aria-haspopup="dialog" aria-expanded={open} onClick={show}>
        {tr("Share my score")}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="share-title"
        className="card m-auto max-h-[92dvh] w-[min(94vw,26rem)] overflow-y-auto p-5 text-ink backdrop:bg-black/40"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="share-title" className="text-base font-semibold">{tr("Share your score")}</h2>
          <button type="button" className="text-sm text-muted underline" onClick={() => dialog.current?.close()}>{tr("Close")}</button>
        </div>

        <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-paper">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} width={1080} height={1350} alt={tr("Your score card: {percent}% ready", { percent: model.percent })} className="block h-auto w-full" />
          ) : (
            <p className="grid aspect-[4/5] place-items-center text-sm text-muted">{failed ? tr("Couldn't make the picture on this device.") : tr("Making your card…")}</p>
          )}
        </div>

        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={withRole} onChange={(e) => setWithRole(e.target.checked)} />
          <span>
            {tr("Show the job title on the card")}
            <span className="block text-xs text-muted">{tr("Only the percentage and the title are shown. Never your CV or the company.")}</span>
          </span>
        </label>

        <div className="mt-3 grid gap-2">
          {blob && canShareFiles(blob) && <button type="button" className="btn w-full" onClick={share}>{tr("Share…")}</button>}
          {url && (
            <a className={blob && canShareFiles(blob) ? "btn-ghost w-full" : "btn w-full"} href={url} download="carreadi-score.png" onClick={() => stat("download")}>
              {tr("Download picture")}
            </a>
          )}
          <button type="button" className="btn-ghost w-full" onClick={copy}>{tr("Copy caption")}</button>
        </div>
        <p dir="auto" className="mt-3 rounded-xl bg-paper p-3 text-xs text-muted select-all">{caption}</p>
        <p role="status" className="mt-2 min-h-4 text-xs text-accent">{note}</p>
      </dialog>
    </>
  );
}
