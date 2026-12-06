 import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { Contact } from '../src/domain/entities/Contact.js';
import { Notification } from '../src/domain/entities/Notification.js';
import { DomainError } from '../src/domain/errors/DomainError.js';
import { createContainer } from '../src/main/container.js';
describe('Camada 1: Domínio Isolado', () => {
  it('deve exigir ao menos email ou phone ao criar contato', () => {
    expect(() =>
      Contact.create({
        name: 'João Silva',
        allowedChannels: ['fake', 'sms', 'email'],
        now: new Date(),
      })
    ).toThrow(DomainError);
  });

  it('deve bloquear retry quando notificação já atingiu 3 tentativas', () => {
    const n = Notification.rehydrate({
      id: 1,
      contactId: 1,
      channel: 'sms',
      subject: null,
      message: 'Teste',
      status: 'FAILED',
      attempts: 3,
      lastError: 'erro',
      providerId: null,
      createdAt: new Date(),
      sentAt: null,
    });
    expect(() => n.assertCanRetry()).toThrow('número máximo de tentativas (3) atingido');
  });
});

describe('Camada 2 & 3: Casos de Uso e API Caixa-Preta (Determinísticos)', () => {
  it('deve criar contato, enviar notificações, respeitar optOut e rate limit de 5/min', async () => {
    const currentTime = new Date('2026-12-05T18:00:00Z');
    const { app } = createContainer({
      persistence: 'memory',
      smsFailureRate: 0,
      smsDelayMs: 0,
      emailDelayMs: 0,
      clock: { now: () => currentTime },
    });

    const contactRes = await request(app).post('/contacts').send({
      name: 'Maria Souza',
      email: 'maria@teste.com',
      phone: '+5553999991111',
      optOut: ['sms'],
    });
    expect(contactRes.status).toBe(201);
    const contactId = contactRes.body.id;

    const sendRes = await request(app).post('/notifications').send({
      contactId,
      channels: ['fake', 'sms', 'email'],
      subject: 'Bem-vinda',
      message: 'Olá Maria!',
    });
    expect(sendRes.status).toBe(201);
    expect(sendRes.body).toHaveLength(3);
    expect(sendRes.body.find((n: any) => n.channel === 'fake').status).toBe('SENT');
    expect(sendRes.body.find((n: any) => n.channel === 'sms').status).toBe('FAILED');
    expect(sendRes.body.find((n: any) => n.channel === 'email').status).toBe('SENT');

    const inboxRes = await request(app).get(`/fake-inbox/${contactId}`);
    expect(inboxRes.status).toBe(200);
    expect(inboxRes.body).toHaveLength(1);

    const rateRes = await request(app).post('/notifications').send({
      contactId,
      channels: ['fake', 'email', 'whatsapp'],
      subject: 'Excesso',
      message: 'Teste limite',
    });
    expect(rateRes.status).toBe(429);
  });

  it('deve permitir retry de SMS que falhou na operadora e retornar 502 se falhar de novo', async () => {
    let shouldFail = true;
    const { app } = createContainer({
      persistence: 'memory',
      smsFailureRate: 0.5,
      smsRandomFn: () => (shouldFail ? 0.1 : 0.9),
      smsDelayMs: 0,
      emailDelayMs: 0,
    });

    const c = await request(app).post('/contacts').send({ name: 'Carlos', phone: '+5553988887777' });
    const first = await request(app).post('/notifications').send({
      contactId: c.body.id,
      channels: ['sms'],
      message: 'Código 1234',
    });
    const notifId = first.body[0].id;
    expect(first.body[0].status).toBe('FAILED');
    expect(first.body[0].attempts).toBe(1);

    const retry1 = await request(app).post(`/notifications/${notifId}/retry`);
    expect(retry1.status).toBe(502);
    expect(retry1.body.attempts).toBe(2);

    shouldFail = false;
    const retry2 = await request(app).post(`/notifications/${notifId}/retry`);
    expect(retry2.status).toBe(200);
    expect(retry2.body.status).toBe('SENT');
    expect(retry2.body.attempts).toBe(3);
  });
});