export interface CreateContactInput {
  name: string;
  email?: string | null;
  phone?: string | null;
  optOut?: string[];
}

export interface SendNotificationsInput {
  contactId: number;
  channels: string[];
  subject?: string | null;
  message: string;
}

export interface NotificationFiltersInput {
  status?: string;
  channel?: string;
  contactId?: number;
}