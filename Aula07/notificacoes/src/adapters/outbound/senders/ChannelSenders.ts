import nodemailer, { Transporter } from 'nodemailer';
import crypto from 'node:crypto';
import { FakeInboxStore } from '../../../application/ports/outbound/FakeInboxStore.js';
import { NotificationSender, SendPayload } from '../../../application/ports/outbound/NotificationSender.js';
import { Clock } from '../../../application/ports/outbound/Clock.js';

export class FakeSenderAdapter implements NotificationSender {
  constructor(
    private readonly inbox: FakeInboxStore,
    private readonly clock: Clock
  ) {}

  supports(channel: string): boolean {
    return channel === 'fake';
  }

  async send(payload: SendPayload): Promise<{ providerId: string }> {
    const providerId = 'fake-' + crypto.randomUUID();
    this.inbox.add({
      id: providerId,
      contactId: payload.contact.id,
      subject: payload.subject,
      message: payload.message,
      receivedAt: this.clock.now(),
    });
    return { providerId };
  }
}

export class SmsSenderAdapter implements NotificationSender {
  constructor(
    private readonly failureRate: number,
    private readonly randomFn: () => number = Math.random,
    private readonly delayMs: number = 150
  ) {}

  supports(channel: string): boolean {
    return channel === 'sms';
  }

  async send(payload: SendPayload): Promise<{ providerId: string }> {
    if (this.delayMs > 0) await new Promise((r) => setTimeout(r, this.delayMs));
    if (this.randomFn() < this.failureRate) {
      throw new Error('operadora de SMS indisponível');
    }
    const providerId = 'sms-' + crypto.randomUUID().slice(0, 8);
    console.log(`[SMS] para ${payload.contact.phone}: ${payload.message}`);
    return { providerId };
  }
}

export class ConsoleEmailSenderAdapter implements NotificationSender {
  constructor(private readonly delayMs: number = 300) {}

  supports(channel: string): boolean {
    return channel === 'email';
  }

  async send(payload: SendPayload): Promise<{ providerId: string }> {
    if (this.delayMs > 0) await new Promise((r) => setTimeout(r, this.delayMs));
    const providerId = `<${crypto.randomUUID()}@notificacoes.local>`;
    console.log(
      `[EMAIL] From: no-reply@notificacoes.local\n        To: ${payload.contact.name} <${payload.contact.email}>\n        Subject: ${payload.subject}\n\n        ${payload.message}`
    );
    return { providerId };
  }
}

export class NodemailerEmailSenderAdapter implements NotificationSender {
 private readonly transporter: Transporter;

  constructor(smtpConfig: { host: string; port: number; user: string; pass: string }) {
    this.transporter = nodemailer.createTransport({
      host: smtpConfig.host,
      port: smtpConfig.port,
      auth: { user: smtpConfig.user, pass: smtpConfig.pass },
    });
  }

  supports(channel: string): boolean {
    return channel === 'email';
  }

  async send(payload: SendPayload): Promise<{ providerId: string }> {
    const info = await this.transporter.sendMail({
      from: '"Notificações" <no-reply@notificacoes.local>',
      to: payload.contact.email!,
      subject: payload.subject ?? '(Sem assunto)',
      text: payload.message,
    });
    return { providerId: info.messageId };
  }
}

export class WhatsAppSenderAdapter implements NotificationSender {
  supports(channel: string): boolean {
    return channel === 'whatsapp';
  }

  async send(payload: SendPayload): Promise<{ providerId: string }> {
    const providerId = 'wa-' + crypto.randomUUID().slice(0, 8);
    console.log(`[WHATSAPP] para ${payload.contact.phone}: ${payload.message}`);
    return { providerId };
  }
}

export class CompositeChannelRouter implements NotificationSender {
  constructor(private readonly adapters: NotificationSender[]) {}

  supports(channel: string): boolean {
    return this.adapters.some((a) => a.supports(channel));
  }

  async send(payload: SendPayload): Promise<{ providerId: string }> {
    const adapter = this.adapters.find((a) => a.supports(payload.channel));
    if (!adapter) {
      throw new Error(`nenhum adaptador encontrado para o canal ${payload.channel}`);
    }
    return adapter.send(payload);
  }
}