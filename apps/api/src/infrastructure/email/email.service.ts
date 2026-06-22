// Email Service — nodemailer for transactional emails
// Falls back to console logging when SMTP is not configured (dev mode)
import nodemailer from 'nodemailer';
import { getConfig } from '../../config/index.js';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export class EmailService {
  private transporter: nodemailer.Transporter | null = null;
  private configured = false;

  constructor() {
    const config = getConfig();

    if (config.SMTP_HOST && config.SMTP_USER && config.SMTP_PASS) {
      this.transporter = nodemailer.createTransport({
        host: config.SMTP_HOST,
        port: config.SMTP_PORT,
        secure: config.SMTP_PORT === 465,
        auth: {
          user: config.SMTP_USER,
          pass: config.SMTP_PASS,
        },
      });
      this.configured = true;
    } else {
      console.warn('[EmailService] SMTP not configured — emails will be logged to console');
    }
  }

  async send(message: EmailMessage): Promise<boolean> {
    if (!this.configured || !this.transporter) {
      console.log('[EmailService] (dev mode) Would send email:', {
        to: message.to,
        subject: message.subject,
        text: message.text || message.html.substring(0, 200) + '...',
      });
      return true; // pretend success in dev
    }

    try {
      const result = await this.transporter.sendMail({
        from: `"QMS Platform" <${getConfig().SMTP_USER}>`,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });

      console.log('[EmailService] Email sent:', result.messageId);
      return true;
    } catch (err) {
      console.error('[EmailService] Failed to send email:', err);
      return false;
    }
  }

  /**
   * Send a notification email using QMS email templates.
   */
  async sendNotificationEmail(
    to: string,
    title: string,
    message: string,
    actionUrl?: string,
  ): Promise<boolean> {
    // Sanitize all user-provided content to prevent XSS in email clients
    const safeTitle = this.escapeHtml(title);
    const safeMessage = this.escapeHtml(message);
    const safeActionUrl = actionUrl ? this.sanitizeUrl(actionUrl) : null;

    const actionButton = safeActionUrl
      ? `<div style="margin: 20px 0;">
           <a href="${safeActionUrl}" style="background: #4b79cc; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; display: inline-block;">
             View Details
           </a>
         </div>`
      : '';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #4b79cc; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0;">QMS Platform</h2>
        </div>
        <div style="padding: 20px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 8px 8px;">
          <h3 style="margin-top: 0;">${safeTitle}</h3>
          <p style="color: #333; line-height: 1.6;">${safeMessage}</p>
          ${actionButton}
          <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 20px 0;" />
          <p style="color: #999; font-size: 12px;">
            This is an automated notification from the QMS Platform.
            If you believe this was sent in error, please contact your system administrator.
          </p>
        </div>
      </div>
    `;

    const text = `${title}\n\n${message}${actionUrl ? `\n\nView: ${actionUrl}` : ''}`;

    return this.send({ to, subject: title, html, text });
  }

  /**
   * Verify SMTP connection (for health checks).
   */
  async verify(): Promise<boolean> {
    if (!this.transporter) return false;

    try {
      await this.transporter.verify();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Escape HTML special characters to prevent XSS in email content.
   */
  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;');
  }

  /**
   * Sanitize URL — only allow http/https protocols to prevent javascript: URI attacks.
   */
  private sanitizeUrl(url: string): string {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return '#';
      }
      return parsed.href;
    } catch {
      return '#';
    }
  }
}

export const emailService = new EmailService();
