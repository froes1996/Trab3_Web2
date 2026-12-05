export type DomainErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UNPROCESSABLE_ENTITY'
  | 'RATE_LIMIT_EXCEEDED'
  | 'PROVIDER_FAILURE';

export class DomainError extends Error {
  constructor(
    message: string,
    public readonly code: DomainErrorCode
  ) {
    super(message);
    this.name = 'DomainError';
  }
}