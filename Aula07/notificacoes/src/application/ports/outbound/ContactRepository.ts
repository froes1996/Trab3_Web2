import { Contact } from '../../../domain/entities/Contact.js';

export interface ContactRepository {
  create(contact: Contact): Promise<Contact>;
  findAll(): Promise<Contact[]>;
  findById(id: number): Promise<Contact | null>;
}