import { Contact } from '../../domain/entities/Contact.js';
import { Notification } from '../../domain/entities/Notification.js';
import { DomainError } from '../../domain/errors/DomainError.js';
import { ChannelRuleRegistry } from '../../domain/services/ChannelRuleRegistry.js';
import {
  NotificationFiltersInput,
  SendNotificationsInput,
} from '../ports/inbound/NotificationUseCases.js';
import { Clock } from '../ports/outbound/Clock.js';
import { ContactRepository } from '../ports/outbound/ContactRepository.js';
import { FakeInboxMessage, FakeInboxStore } from '../ports/outbound/FakeInboxStore.js';
import { NotificationRepository } from '../ports/outbound/NotificationRepository.js';
import { NotificationSender } from '../ports/outbound/NotificationSender.js';

export class NotificationUseCases {
  constructor(
    private readonly contactRepo: ContactRepository,
    private readonly notificationRepo: NotificationRepository,
    private readonly sender: NotificationSender,
    private readonly channelRegistry: ChannelRuleRegistry,
    private readonly fakeInbox: FakeInboxStore,
    private readonly clock: Clock
  ) {}

  async sendNotifications(input: SendNotificationsInput): Promise<Notification[]> {
    for (const ch of input.channels) {
      if (!this.channelRegistry.isSupported(ch)) {
        throw new DomainError(`canal desconhecido: ${ch}`, 'VALIDATION_ERROR');
      }
    }

    const contact = await this.contactRepo.findById(input.contactId);
    if (!contact) throw new DomainError('contato não encontrado', 'NOT_FOUND');

    const oneMinuteAgo = new Date(this.clock.now().getTime() - 60 * 1000);
    const recent = await this.notificationRepo.countRecentByContact(contact.id, oneMinuteAgo);
    if (recent + input.channels.length > 5) {
      throw new DomainError('limite de 5 notificações por minuto para este contato', 'RATE_LIMIT_EXCEEDED');
    }

    const results: Notification[] = [];
    for (const channel of new Set(input.channels)) {
      const validationError = this.channelRegistry.validateForContact(
        contact,
        channel,
        input.message,
        input.subject ?? null
      );

      let notification = await this.notificationRepo.create(
        Notification.create({
          contactId: contact.id,
          channel,
          subject: input.subject ?? null,
          message: input.message,
          validationError,
          now: this.clock.now(),
        })
      );

      if (notification.isReadyToSend) {
        const { updated } = await this.dispatchAndPersist(notification, contact);
        notification = updated;
      }

      results.push(notification);
    }

    return results;
  }

  async retryNotification(id: number): Promise<Notification> {
    const notification = await this.notificationRepo.findById(id);
    if (!notification || !notification.contact) {
      throw new DomainError('notificação não encontrada', 'NOT_FOUND');
    }

    notification.assertCanRetry();

    const validationError = this.channelRegistry.validateForContact(
      notification.contact,
      notification.channel,
      notification.message,
      notification.subject
    );
    if (validationError) {
      throw new DomainError(validationError, 'UNPROCESSABLE_ENTITY');
    }

    const { updated, failed } = await this.dispatchAndPersist(notification, notification.contact);
    if (failed) {
      const err = new DomainError(updated.lastError ?? 'falha no provedor', 'PROVIDER_FAILURE');
      (err as any).payload = updated;
      throw err;
    }

    return updated;
  }

  async listNotifications(filter?: NotificationFiltersInput): Promise<Notification[]> {
    return this.notificationRepo.findAll(filter);
  }

  async getNotificationById(id: number): Promise<Notification> {
    const notification = await this.notificationRepo.findById(id);
    if (!notification) throw new DomainError('notificação não encontrada', 'NOT_FOUND');
    return notification;
  }

  getFakeInbox(contactId: number): FakeInboxMessage[] {
    return this.fakeInbox.findByContactId(contactId);
  }

  private async dispatchAndPersist(
    notification: Notification,
    contact: Contact
  ): Promise<{ updated: Notification; failed: boolean }> {
    try {
      const { providerId } = await this.sender.send({
        contact,
        channel: notification.channel,
        subject: notification.subject,
        message: notification.message,
      });
      notification.markAsSent(providerId, this.clock.now());
      const updated = await this.notificationRepo.update(notification);
      return { updated, failed: false };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'erro desconhecido no provedor';
      notification.markAsFailed(msg);
      const updated = await this.notificationRepo.update(notification);
      return { updated, failed: true };
    }
  }
}