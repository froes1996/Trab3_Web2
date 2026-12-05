import { DomainError } from '../errors/DomainError.js';
import { Contact } from './Contact.js';

export type NotificationStatus = 'PENDING' | 'SENT' | 'FAILED';

export interface NotificationProps {
  id: number;
  contactId: number;
  channel: string;
  subject: string | null;
  message: string;
  status: NotificationStatus;
  attempts: number;
  lastError: string | null;
  providerId: string | null;
  createdAt: Date;
  sentAt: Date | null;
  contact?: Contact;
}

export class Notification {
  private constructor(private props: NotificationProps) {}

  static create(params: {
    contactId: number;
    channel: string;
    subject?: string | null;
    message: string;
    validationError: string | null;
    now: Date;
  }): Notification {
    return new Notification({
      id: 0,
      contactId: params.contactId,
      channel: params.channel,
      subject: params.subject ?? null,
      message: params.message,
      status: params.validationError ? 'FAILED' : 'PENDING',
      attempts: 0,
      lastError: params.validationError,
      providerId: null,
      createdAt: params.now,
      sentAt: null,
    });
  }

  static rehydrate(props: NotificationProps): Notification {
    return new Notification(props);
  }

  assertCanRetry(): void {
    if (this.props.status === 'SENT') {
      throw new DomainError('notificação já foi enviada', 'CONFLICT');
    }
    if (this.props.attempts >= 3) {
      throw new DomainError('número máximo de tentativas (3) atingido', 'CONFLICT');
    }
  }

  markAsSent(providerId: string, now: Date): void {
    this.props.status = 'SENT';
    this.props.attempts += 1;
    this.props.providerId = providerId;
    this.props.sentAt = now;
    this.props.lastError = null;
  }

  markAsFailed(errorMessage: string): void {
    this.props.status = 'FAILED';
    this.props.attempts += 1;
    this.props.lastError = errorMessage;
  }

  get isReadyToSend(): boolean {
    return this.props.status === 'PENDING' && this.props.lastError === null;
  }

  get id(): number { return this.props.id; }
  get contactId(): number { return this.props.contactId; }
  get channel(): string { return this.props.channel; }
  get subject(): string | null { return this.props.subject; }
  get message(): string { return this.props.message; }
  get status(): NotificationStatus { return this.props.status; }
  get attempts(): number { return this.props.attempts; }
  get lastError(): string | null { return this.props.lastError; }
  get providerId(): string | null { return this.props.providerId; }
  get createdAt(): Date { return this.props.createdAt; }
  get sentAt(): Date | null { return this.props.sentAt; }
  get contact(): Contact | undefined { return this.props.contact; }
}