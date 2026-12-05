import { DomainError } from '../errors/DomainError.js';

export interface ContactProps {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  optOut: string[];
  createdAt: Date;
}

export class Contact {
  private constructor(private readonly props: ContactProps) {}

  static create(params: {
    id?: number;
    name: string;
    email?: string | null;
    phone?: string | null;
    optOut?: string[];
    allowedChannels: string[];
    now: Date;
  }): Contact {
    if (!params.name || typeof params.name !== 'string' || params.name.trim().length < 2) {
      throw new DomainError('name é obrigatório (mínimo 2 caracteres)', 'VALIDATION_ERROR');
    }

    const email = params.email ?? null;
    const phone = params.phone ?? null;

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new DomainError('email inválido', 'VALIDATION_ERROR');
    }
    if (phone && !/^\+\d{10,15}$/.test(phone)) {
      throw new DomainError('phone deve estar no formato E.164 (ex.: +5551999998888)', 'VALIDATION_ERROR');
    }
    if (!email && !phone) {
      throw new DomainError('informe ao menos email ou phone', 'VALIDATION_ERROR');
    }

    const optOut = params.optOut ?? [];
    if (!Array.isArray(optOut) || optOut.some((c) => !params.allowedChannels.includes(c))) {
      throw new DomainError(
        `optOut deve ser uma lista com: ${params.allowedChannels.join(', ')}`,
        'VALIDATION_ERROR'
      );
    }

    return new Contact({
      id: params.id ?? 0,
      name: params.name.trim(),
      email,
      phone,
      optOut: [...new Set(optOut)],
      createdAt: params.now,
    });
  }

  static rehydrate(props: ContactProps): Contact {
    return new Contact(props);
  }

  hasOptedOut(channel: string): boolean {
    return this.props.optOut.includes(channel);
  }

  get id(): number { return this.props.id; }
  get name(): string { return this.props.name; }
  get email(): string | null { return this.props.email; }
  get phone(): string | null { return this.props.phone; }
  get optOut(): string[] { return [...this.props.optOut]; }
  get createdAt(): Date { return this.props.createdAt; }
}