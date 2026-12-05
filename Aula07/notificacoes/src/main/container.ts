import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from '@prisma/client';
import { createHttpApp } from '../adapters/inbound/http/createHttpApp.js';
import {
  InMemoryContactRepository,
  InMemoryFakeInboxStore,
  InMemoryNotificationRepository,
} from '../adapters/outbound/persistence/memory/InMemoryRepositories.js';
import {
  PrismaContactRepository,
  PrismaNotificationRepository,
} from '../adapters/outbound/persistence/prisma/PrismaRepositories.js';
import {
  CompositeChannelRouter,
  ConsoleEmailSenderAdapter,
  FakeSenderAdapter,
  NodemailerEmailSenderAdapter,
  SmsSenderAdapter,
  WhatsAppSenderAdapter,
} from '../adapters/outbound/senders/ChannelSenders.js';
import { Clock } from '../application/ports/outbound/Clock.js';
import { ContactUseCases } from '../application/use-cases/ContactUseCases.js';
import { NotificationUseCases } from '../application/use-cases/NotificationUseCases.js';
import { ChannelRuleRegistry } from '../domain/services/ChannelRuleRegistry.js';

export interface AppConfig {
  persistence: 'prisma' | 'memory';
  databaseUrl?: string;
  smsFailureRate: number;
  smsRandomFn?: () => number;
  smsDelayMs?: number;
  emailDelayMs?: number;
  smtp?: { host: string; port: number; user: string; pass: string };
  clock?: Clock;
}

export function createContainer(config: AppConfig) {
  const clock: Clock = config.clock ?? { now: () => new Date() };
  const fakeInbox = new InMemoryFakeInboxStore();

  const channelRegistry = new ChannelRuleRegistry();
  channelRegistry.register({
    channel: 'whatsapp',
    validateDelivery: (contact) => (!contact.phone ? 'contato não possui telefone' : null),
  });

  let contactRepo;
  let notificationRepo;

  if (config.persistence === 'memory') {
    contactRepo = new InMemoryContactRepository();
    notificationRepo = new InMemoryNotificationRepository(contactRepo);
  } else {
    if (!config.databaseUrl) throw new Error('DATABASE_URL não definida');
    const prisma = new PrismaClient({
      adapter: new PrismaBetterSqlite3({ url: config.databaseUrl }),
    });
    contactRepo = new PrismaContactRepository(prisma);
    notificationRepo = new PrismaNotificationRepository(prisma);
  }

  const emailAdapter = config.smtp
    ? new NodemailerEmailSenderAdapter(config.smtp)
    : new ConsoleEmailSenderAdapter(config.emailDelayMs ?? 300);

  const sender = new CompositeChannelRouter([
    new FakeSenderAdapter(fakeInbox, clock),
    new SmsSenderAdapter(config.smsFailureRate, config.smsRandomFn, config.smsDelayMs ?? 150),
    emailAdapter,
    new WhatsAppSenderAdapter(),
  ]);

  const contactUseCases = new ContactUseCases(contactRepo, channelRegistry, clock);
  const notificationUseCases = new NotificationUseCases(
    contactRepo,
    notificationRepo,
    sender,
    channelRegistry,
    fakeInbox,
    clock
  );

  const app = createHttpApp(contactUseCases, notificationUseCases);

  return {
    app,
    contactUseCases,
    notificationUseCases,
  };
}