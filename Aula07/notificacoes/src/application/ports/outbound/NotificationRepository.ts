import { Notification } from '../../../domain/entities/Notification.js';

export interface NotificationFilter {
  status?: string;
  channel?: string;
  contactId?: number;
}

export interface NotificationRepository {
  create(notification: Notification): Promise<Notification>;
  update(notification: Notification): Promise<Notification>;
  findById(id: number): Promise<Notification | null>;
  findAll(filter?: NotificationFilter): Promise<Notification[]>;
  countRecentByContact(contactId: number, since: Date): Promise<number>;
}