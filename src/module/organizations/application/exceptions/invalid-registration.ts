export class InvalidRegistration extends Error {
  constructor(readonly fields: string[]) {
    super('Invalid registration data');
  }
}
