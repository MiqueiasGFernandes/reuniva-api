import { uuidPattern } from '../constants/uuid-pattern';

enum JavaScriptType {
  String = 'string',
}

export class RegistrationIdempotencyKey {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static create(input: string | null): RegistrationIdempotencyKey | null {
    if (input === null || typeof input !== JavaScriptType.String || !uuidPattern.test(input)) return null;
    return new RegistrationIdempotencyKey(input.toLowerCase());
  }
}
