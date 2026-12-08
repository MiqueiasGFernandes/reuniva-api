export type AccountState = 'active' | 'closed';

export type CreateAccount = {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: number;
};

export class AccountEntity {
  private constructor(
    readonly id: string,
    readonly email: string,
    readonly passwordHash: string,
    readonly state: AccountState,
    readonly createdAt: number,
    readonly updatedAt: number,
  ) {}

  static restore(data: CreateAccount & { state: AccountState; updatedAt: number }): AccountEntity {
    return new AccountEntity(data.id, data.email, data.passwordHash, data.state, data.createdAt, data.updatedAt);
  }

  static create(data: CreateAccount): AccountEntity {
    return new AccountEntity(
      data.id,
      data.email.trim().toLowerCase(),
      data.passwordHash,
      'active',
      data.createdAt,
      data.createdAt,
    );
  }

  isActive(): boolean {
    return this.state === 'active';
  }

  close(at: number): AccountEntity {
    if (!this.isActive()) return this;
    return new AccountEntity(this.id, this.email, this.passwordHash, 'closed', this.createdAt, at);
  }
}
