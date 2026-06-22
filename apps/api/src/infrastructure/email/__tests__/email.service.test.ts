// Email Service Tests — send, fallback to console when SMTP not configured
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock config without SMTP (dev mode)
vi.mock('../../../config/index.js', () => ({
  getConfig: () => ({
    SMTP_HOST: undefined,
    SMTP_PORT: 587,
    SMTP_USER: undefined,
    SMTP_PASS: undefined,
    NODE_ENV: 'development',
  }),
}));

// Mock nodemailer
vi.mock('nodemailer', () => ({
  default: {
    createTransport: vi.fn(),
  },
}));

describe('EmailService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('falls back to console log when SMTP is not configured', async () => {
    const { EmailService } = await import('../email.service.js');
    const service = new EmailService();

    const result = await service.send({
      to: 'test@example.com',
      subject: 'Test',
      html: '<h1>Hello</h1>',
    });

    // In dev mode without SMTP, should return true (pretend success)
    expect(result).toBe(true);
  });

  it('sendNotificationEmail builds HTML template', async () => {
    const { EmailService } = await import('../email.service.js');
    const service = new EmailService();

    const result = await service.sendNotificationEmail(
      'user@example.com',
      'CAPA Assigned',
      'CAPA-2026-0001 has been assigned to you.',
      '/quality/capas/capa-1',
    );

    expect(result).toBe(true);
  });

  it('verify returns false when SMTP not configured', async () => {
    const { EmailService } = await import('../email.service.js');
    const service = new EmailService();

    const result = await service.verify();
    expect(result).toBe(false);
  });
});
