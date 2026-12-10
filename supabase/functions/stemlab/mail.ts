/**
 * Sends the password reset email with the Resend HTTP API.
 * No SMTP server is needed.
 */

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export interface Mail {
  send(message: MailMessage): Promise<boolean>;
}

export class ResendMail implements Mail {
  #key: string;
  #from: string;

  constructor(key: string, from: string) {
    this.#key = key;
    this.#from = from;
  }

  async send(message: MailMessage): Promise<boolean> {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.#key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: this.#from,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });
      if (!response.ok) {
        console.error("Resend error", response.status, (await response.text()).slice(0, 300));
        return false;
      }
      return true;
    } catch (error) {
      console.error("Resend request failed", error);
      return false;
    }
  }
}

/** Used when RESEND_API_KEY is missing. The API still answers, but no email leaves. */
export class MissingMail implements Mail {
  async send(message: MailMessage): Promise<boolean> {
    console.warn(`RESEND_API_KEY is not set. Reset email for ${message.to} was not sent.`);
    return false;
  }
}
