import { PrismaClient } from '@prisma/client';
import { ContactRepository } from '../../../../application/ports/outbound/ContactRepository.js';
import { NotificationFilter, NotificationRepository } from '../../../../application/ports/outbound/NotificationRepository.js';
import { Contact } from '../../../../domain/entities/Contact.js';
import { Notification, NotificationStatus } from '../../../../domain/entities/Notification.js';

export class PrismaContactRepository implements ContactRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(contact: Contact): Promise<Contact> {
    const row = await this.prisma.contact.create({
      data: {
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        optOut: contact.optOut.join(','),
      },
    });
    return this.toDomain(row);
  }

  async findAll(): Promise<Contact[]> {
    const rows = await this.prisma.contact.findMany({ orderBy: { id: 'asc' } });
    return rows.map((r) => this.toDomain(r));
  }

  async findById(id: number): Promise<Contact | null> {
    const row = await this.prisma.contact.findUnique({ where: { id } });
    return row ? this.toDomain(row) : null;
  }

  private toDomain(row: any): Contact {
    return Contact.rehydrate({
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      optOut: row.optOut ? row.optOut.split(',') : [],
      createdAt: row.createdAt,
    });
  }
}

export class PrismaNotificationRepository implements NotificationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(n: Notification): Promise<Notification> {
    const row = await this.prisma.notification.create({
      data: {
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
      },
    });
    return this.toDomain(row);
  }

  async update(n: Notification): Promise<Notification> {
    const row = await this.prisma.notification.update({
      where: { id: n.id },
      data: {
        status: n.status,
        attempts: n.attempts,
        lastError: n.lastError,
        providerId: n.providerId,
        sentAt: n.sentAt,
      },
      include: { contact: true },
    });
    return this.toDomain(row);
  }

  async findById(id: number): Promise<Notification | null> {
    const row = await this.prisma.notification.findUnique({
      where: { id },
      include: { contact: true },
    });
    return row ? this.toDomain(row) : null;
  }

  async findAll(filter?: NotificationFilter): Promise<Notification[]> {
    const where: any = {};
    if (filter?.status) where.status = filter.status.toUpperCase();
    if (filter?.channel) where.channel = filter.channel;
    if (filter?.contactId) where.contactId = filter.contactId;

    const rows = await this.prisma.notification.findMany({
      where,
      orderBy: { id: 'desc' },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async countRecentByContact(contactId: number, since: Date): Promise<number> {
    return this.prisma.notification.count({
      where: { contactId, createdAt: { gte: since } },
    });
  }

  private toDomain(row: any): Notification {
    return Notification.rehydrate({
      id: row.id,
      contactId: row.contactId,
      channel: row.channel,
      subject: row.subject,
      message: row.message,
      status: row.status as NotificationStatus,
      attempts: row.attempts,
      lastError: row.lastError,
      providerId: row.providerId,
      createdAt: row.createdAt,
      sentAt: row.sentAt,
      contact: row.contact
        ? Contact.rehydrate({
            id: row.contact.id,
            name: row.contact.name,
            email: row.contact.email,
            phone: row.contact.phone,
            optOut: row.contact.optOut ? row.contact.optOut.split(',') : [],
            createdAt: row.contact.createdAt,
          })
        : undefined,
    });
  }
}