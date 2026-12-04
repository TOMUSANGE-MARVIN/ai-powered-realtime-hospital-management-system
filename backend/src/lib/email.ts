import nodemailer from "nodemailer";

// Works with any SMTP provider (hosting mailbox, Resend, Brevo, Gmail app
// password, ...). Configured with SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS
// and SMTP_FROM.
const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
const port = Number(SMTP_PORT) || 587;

const transport = SMTP_HOST
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    })
  : null;

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Emails a password reset link. Never throws: the request that triggers it
 * must answer the same way whether or not the account exists.
 */
export async function sendPasswordResetEmail(
  to: string,
  name: string,
  link: string,
) {
  if (!transport) {
    // The link grants access to the account, so it only goes to the log on a
    // developer's machine.
    if (process.env.NODE_ENV === "production") {
      console.error("Password reset email not sent: SMTP_HOST is not set.");
    } else {
      console.log(`[dev] Password reset link for ${to}: ${link}`);
    }
    return;
  }

  try {
    await transport.sendMail({
      from: SMTP_FROM || SMTP_USER,
      to,
      subject: "Reset your Ask Musawo password",
      text: `Hello ${name},

We received a request to reset your Ask Musawo password. Open this link to choose a new one:

${link}

The link works once and expires in 1 hour. If you didn't ask for this, ignore this email and your password stays the same.`,
      html: `<p>Hello ${escapeHtml(name)},</p>
<p>We received a request to reset your Ask Musawo password.</p>
<p><a href="${escapeHtml(link)}">Choose a new password</a></p>
<p>The link works once and expires in 1 hour. If you didn't ask for this, ignore this email and your password stays the same.</p>`,
    });
  } catch (error) {
    console.error("Password reset email failed to send:", error);
  }
}
