import { Contact } from '../entities/Contact.js';

export interface ChannelRule {
  readonly channel: string;
  validateDelivery(contact: Contact, message: string, subject: string | null): string | null;
}

export class ChannelRuleRegistry {
  private readonly rules = new Map<string, ChannelRule>();

  constructor() {
    this.register({
      channel: 'fake',
      validateDelivery: () => null,
    });

    this.register({
      channel: 'sms',
      validateDelivery: (contact, message) => {
        if (!contact.phone) return 'contato não possui telefone';
        if (message.length > 160) return 'mensagem de SMS não pode passar de 160 caracteres';
        return null;
      },
    });

    this.register({
      channel: 'email',
      validateDelivery: (contact, _message, subject) => {
        if (!contact.email) return 'contato não possui email';
        if (!subject) return 'email exige subject';
        return null;
      },
    });
  }

  register(rule: ChannelRule): void {
    this.rules.set(rule.channel, rule);
  }

  isSupported(channel: string): boolean {
    return this.rules.has(channel);
  }

  getSupportedChannels(): string[] {
    return Array.from(this.rules.keys());
  }

  validateForContact(contact: Contact, channel: string, message: string, subject: string | null): string | null {
    if (contact.hasOptedOut(channel)) {
      return `contato optou por não receber ${channel}`;
    }
    const rule = this.rules.get(channel);
    if (!rule) {
      return `canal desconhecido: ${channel}`;
    }
    return rule.validateDelivery(contact, message, subject);
  }
}