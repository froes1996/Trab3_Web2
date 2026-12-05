import 'dotenv/config';
import { createContainer } from './main/container.js';

const PORT = process.env.PORT ? Number(process.env.PORT) : 3007;
const PERSISTENCE_MODE = (process.env.PERSISTENCE_MODE as 'prisma' | 'memory') ?? 'prisma';
const SMS_FAILURE_RATE = process.env.SMS_FAILURE_RATE ? Number(process.env.SMS_FAILURE_RATE) : 0.2;

const smtp =
  process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    ? {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 587),
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      }
    : undefined;

const { app } = createContainer({
  persistence: PERSISTENCE_MODE,
  databaseUrl: process.env.DATABASE_URL,
  smsFailureRate: SMS_FAILURE_RATE,
  smtp,
});

app.listen(PORT, () => {
  console.log(`Aula 07 - notificações (${PERSISTENCE_MODE}) rodando em http://localhost:${PORT}`);
});