import { Contact } from '../../domain/entities/Contact.js';
import { DomainError } from '../../domain/errors/DomainError.js';
import { ChannelRuleRegistry } from '../../domain/services/ChannelRuleRegistry.js';
import { CreateContactInput } from '../ports/inbound/NotificationUseCases.js';
import { ContactRepository } from '../ports/outbound/ContactRepository.js';
import { Clock } from '../ports/outbound/Clock.js';

export class ContactUseCases {
  constructor(
    private readonly contactRepo: ContactRepository,
    private readonly channelRegistry: ChannelRuleRegistry,
    private readonly clock: Clock
  ) {}

  async createContact(input: CreateContactInput): Promise<Contact> {
    const contact = Contact.create({
      name: input.name,
      email: input.email,
      phone: input.phone,
      optOut: input.optOut,
      allowedChannels: this.channelRegistry.getSupportedChannels(),
      now: this.clock.now(),
    });
    return this.contactRepo.create(contact);
  }

  async listContacts(): Promise<Contact[]> {
    return this.contactRepo.findAll();
  }

  async getContactById(id: number): Promise<Contact> {
    const contact = await this.contactRepo.findById(id);
    if (!contact) throw new DomainError('contato não encontrado', 'NOT_FOUND');
    return contact;
  }
}