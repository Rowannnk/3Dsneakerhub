import "server-only";
import { createTransport } from "nodemailer";

// Without settings, mail goes to the fake mailbox in Docker. Online there is no fake one, so mail is off.
const url = process.env.SMTP_URL || (process.env.VERCEL ? null : "smtp://127.0.0.1:5439");
export const canMail = url !== null;

export async function sendMail(to: string, subject: string, text: string) {
  if (!url) throw new Error("SMTP_URL isn't set.");
  const account = decodeURIComponent(new URL(url).username) || "sneakerx@localhost";
  await createTransport(url).sendMail({ from: `SneakerX <${account}>`, to, subject, text });
}
