import express, { NextFunction, Request, Response } from 'express';
import { ContactUseCases } from '../../../application/use-cases/ContactUseCases.js';
import { NotificationUseCases } from '../../../application/use-cases/NotificationUseCases.js';
import { Contact } from '../../../domain/entities/Contact.js';
import { Notification } from '../../../domain/entities/Notification.js';
import { DomainError } from '../../../domain/errors/DomainError.js';

function serializeContact(c: Contact) {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    optOut: c.optOut,
    createdAt: c.createdAt,
  };
}

function serializeNotification(n: Notification, includeContact = false) {
  const base: any = {
    id: n.id,
    channel: n.channel,
    subject: n.subject,
    message: n.message,
    status: n.status,
    attempts: n.attempts,
    lastError: n.lastError,
    providerId: n.providerId,
    createdAt: n.createdAt,
    sentAt: n.sentAt,
    contactId: n.contactId,
  };
  if (includeContact && n.contact) {
    base.contact = {
      id: n.contact.id,
      name: n.contact.name,
      email: n.contact.email,
      phone: n.contact.phone,
      optOut: n.contact.optOut.join(','),
      createdAt: n.contact.createdAt,
    };
  }
  return base;
}

export function createHttpApp(
  contactUseCases: ContactUseCases,
  notificationUseCases: NotificationUseCases
) {
  const app = express();
  app.use(express.json());

  app.post('/contacts', async (req, res, next) => {
    try {
      const contact = await contactUseCases.createContact(req.body ?? {});
      res.status(201).json(serializeContact(contact));
    } catch (err) {
      next(err);
    }
  });

  app.get('/contacts', async (_req, res, next) => {
    try {
      const contacts = await contactUseCases.listContacts();
      res.json(contacts.map(serializeContact));
    } catch (err) {
      next(err);
    }
  });

  app.get('/contacts/:id', async (req, res, next) => {
    try {
      const contact = await contactUseCases.getContactById(Number(req.params.id));
      res.json(serializeContact(contact));
    } catch (err) {
      next(err);
    }
  });

  app.post('/notifications', async (req, res, next) => {
    try {
      const { contactId, channels, subject, message } = req.body ?? {};
      if (!contactId || !Array.isArray(channels) || channels.length === 0 || !message) {
        return res
          .status(400)
          .json({ error: 'contactId, channels (lista) e message são obrigatórios' });
      }

      const results = await notificationUseCases.sendNotifications({
        contactId: Number(contactId),
        channels,
        subject,
        message,
      });
      res.status(201).json(results.map((n) => serializeNotification(n, false)));
    } catch (err) {
      next(err);
    }
  });

  app.get('/notifications', async (req, res, next) => {
    try {
      const list = await notificationUseCases.listNotifications({
        status: req.query.status ? String(req.query.status) : undefined,
        channel: req.query.channel ? String(req.query.channel) : undefined,
        contactId: req.query.contactId ? Number(req.query.contactId) : undefined,
      });
      res.json(list.map((n) => serializeNotification(n, false)));
    } catch (err) {
      next(err);
    }
  });

  app.get('/notifications/:id', async (req, res, next) => {
    try {
      const n = await notificationUseCases.getNotificationById(Number(req.params.id));
      res.json(serializeNotification(n, true));
    } catch (err) {
      next(err);
    }
  });

  app.post('/notifications/:id/retry', async (req, res, next) => {
    try {
      const updated = await notificationUseCases.retryNotification(Number(req.params.id));
      res.json(serializeNotification(updated, true));
    } catch (err) {
      next(err);
    }
  });

  app.get('/fake-inbox/:contactId', (req, res) => {
    res.json(notificationUseCases.getFakeInbox(Number(req.params.contactId)));
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof DomainError) {
      if (err.code === 'PROVIDER_FAILURE' && (err as any).payload) {
        return res.status(502).json(serializeNotification((err as any).payload, true));
      }
      const statusMap: Record<DomainError['code'], number> = {
        VALIDATION_ERROR: 400,
        NOT_FOUND: 404,
        CONFLICT: 409,
        UNPROCESSABLE_ENTITY: 422,
        RATE_LIMIT_EXCEEDED: 429,
        PROVIDER_FAILURE: 502,
      };
      return res.status(statusMap[err.code]).json({ error: err.message });
    }

    console.error('[INTERNAL_ERROR]', err);
    return res.status(500).json({ error: 'erro interno no servidor' });
  });

  return app;
}