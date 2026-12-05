export interface FakeInboxMessage {
  id: string;
  contactId: number;
  subject: string | null;
  message: string;
  receivedAt: Date;
}

export interface FakeInboxStore {
  add(msg: FakeInboxMessage): void;
  findByContactId(contactId: number): FakeInboxMessage[];
}