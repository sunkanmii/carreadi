import { env } from "cloudflare:workers";

interface AlertEnv {
  OWNER_EMAIL?: string;
  RESEND_API_KEY?: string;
  /** Sender, e.g. "Carreadi <no-reply@carreadi.naijabukana.com>". */
  EMAIL_FROM?: string;
}
const cfg = () => (env as unknown as AlertEnv | undefined) ?? {};

/**
 * Emails the owner (OWNER_EMAIL) a plain-text note, through the same Resend account the sign-in
 * emails use. Does nothing when either setting is missing. Never throws and gives up after 3 seconds,
 * so an alert can't slow down or break the request that raised it. Returns whether it was sent.
 */
export async function emailOwner(subject: string, text: string): Promise<boolean> {
  const { OWNER_EMAIL, RESEND_API_KEY, EMAIL_FROM } = cfg();
  if (!OWNER_EMAIL || !RESEND_API_KEY) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: EMAIL_FROM || "Carreadi <no-reply@carreadi.naijabukana.com>", to: [OWNER_EMAIL], subject, text }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) console.error("alert_email_failed", res.status);
    return res.ok;
  } catch {
    return false;
  }
}
