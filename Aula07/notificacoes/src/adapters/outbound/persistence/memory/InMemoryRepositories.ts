import { ContactRepository } from '../../../../application/ports/outbound/ContactRepository.js';
import { FakeInboxMessage, FakeInboxStore } from '../../../../application/ports/outbound/FakeInboxStore.js';
import { NotificationFilter, NotificationRepository } from '../../../../application/ports/outbound/NotificationRepository.js';
import { Contact } from '../../../../domain/entities/Contact.js';
import { Notification } from '../../../../domain/entities/Notification.js';

export class InMemoryContactRepository implements ContactRepository {
  private items: Contact[] = [];
  private seq = 1;

  async create(contact: Contact): Promise<Contact> {
    const saved = Contact.rehydrate({
      id: this.seq++,
      name: contact.name,
      email: contact.email,
      phone: contact.phone,
      optOut: contact.optOut,
      createdAt: contact.createdAt,
    });
    this.items.push(saved);
    return saved;
  }

  async findAll(): Promise<Contact[]> {
    return [...this.items].sort((a, b) => a.id - b.id);
  }

  async findById(id: number): Promise<Contact | null> {
    return this.items.find((c) => c.id === id) ?? null;
  }
}

export class InMemoryNotificationRepository implements NotificationRepository {
  private items: Notification[] = [];
  private seq = 1;

  constructor(private readonly contactRepo: ContactRepository) {}

  async create(n: Notification): Promise<Notification> {
    const saved = Notification.rehydrate({
      id: this.seq++,
      contactId: n.contactId,
      channel: n.channel,
      subject: n.subject,
      message: n.message,
      status: n.status,
      attempts: n.attempts,
      lastError: n.lastError,
      providerId: n.providerId,
      createdAt: n.createdAt,
      sentAt: n.sentAt,
    });
    this.items.push(saved);
    return saved;
  }

  async update(n: Notification): Promise<Notification> {
    const contact = (await this.contactRepo.findById(n.contactId)) ?? undefined;
    const updated = Notification.rehydrate({
      id: n.id,
      contactId: n.contactId,
      channel: n.channel,
      subject: n.subject,
      message: n.message,
      status: n.status,
      attempts: n.attempts,
      lastError: n.lastError,
      providerId: n.providerId,
      createdAt: n.createdAt,
      sentAt: n.sentAt,
      contact,
    });
    const idx = this.items.findIndex((i) => i.id === n.id);
    if (idx >= 0) this.items[idx] = updated;
    return updated;
  }

  async findById(id: number): Promise<Notification | null> {
    const found = this.items.find((n) => n.id === id);
    if (!found) return null;
    const contact = (await this.contactRepo.findById(found.contactId)) ?? undefined;
    return Notification.rehydrate({
      id: found.id,
      contactId: found.contactId,
      channel: found.channel,
      subject: found.subject,
      message: found.message,
      status: found.status,
      attempts: found.attempts,
      lastError: found.lastError,
      providerId: found.providerId,
      createdAt: found.createdAt,
      sentAt: found.sentAt,
      contact,
    });
  }

  async findAll(filter?: NotificationFilter): Promise<Notification[]> {
    let list = [...this.items];
    if (filter?.status) list = list.filter((n) => n.status === filter.status!.toUpperCase());
    if (filter?.channel) list = list.filter((n) => n.channel === filter.channel);
    if (filter?.contactId) list = list.filter((n) => n.contactId === filter.contactId);
    return list.sort((a, b) => b.id - a.id);
  }

  async countRecentByContact(contactId: number, since: Date): Promise<number> {
    return this.items.filter((n) => n.contactId === contactId && n.createdAt >= since).length;
  }
}

export class InMemoryFakeInboxStore implements FakeInboxStore {
  private messages: FakeInboxMessage[] = [];

  add(msg: FakeInboxMessage): void {
    this.messages.push(msg);
  }

  findByContactId(contactId: number): FakeInboxMessage[] {
    return this.messages.filter((m) => m.contactId === contactId);
  }
}