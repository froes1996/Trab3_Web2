import { Contact } from '../../../domain/entities/Contact.js';

export interface SendPayload {
  contact: Contact;
  channel: string;
  subject: string | null;
  message: string;
}

export interface NotificationSender {
  supports(channel: string): boolean;
  send(payload: SendPayload): Promise<{ providerId: string }>;
}