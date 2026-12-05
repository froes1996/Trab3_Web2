import 'dotenv/config';
import { createContainer } from '../../../main/container.js';

async function main() {
  const [, , contactIdArg, channel, message, subject] = process.argv;

  if (!contactIdArg || !channel || !message) {
    console.error('Uso: npm run cli -- <contactId> <canal> <mensagem> [assunto]');
    process.exit(1);
  }

  const container = createContainer({
    persistence: (process.env.PERSISTENCE_MODE as 'prisma' | 'memory') ?? 'prisma',
    databaseUrl: process.env.DATABASE_URL,
    smsFailureRate: 0,
  });

  if (process.env.PERSISTENCE_MODE === 'memory') {
    await container.contactUseCases.createContact({
      name: 'Contato CLI',
      email: 'cli@exemplo.com',
      phone: '+5553999998888',
    });
  }

  try {
    const result = await container.notificationUseCases.sendNotifications({
      contactId: Number(contactIdArg),
      channels: [channel],
      message,
      subject,
    });
    console.log('Resultado do envio via CLI:', JSON.stringify(result, null, 2));
  } catch (err: any) {
    console.error('Erro:', err.message);
    process.exit(1);
  }
}

main();