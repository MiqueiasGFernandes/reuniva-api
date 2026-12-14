import { CreateSessionUseCase } from '../../../src/module/identity/application/use-cases/create-session.use-case';
import { InvalidCredentialsError } from '../../../src/module/identity/domain/exceptions/invalid-credentials.error';

it('throws the domain error for invalid credentials after verifying even when the account is missing', async () => {
  const accounts = { findByEmail: jest.fn().mockResolvedValue(null) };
  const passwords = { verify: jest.fn().mockResolvedValue(false) };
  const accessTokenPort = { generate: jest.fn() };
  const useCase = new CreateSessionUseCase({} as never, accessTokenPort, accounts as never, passwords, { log: jest.fn() } as never);

  await expect(useCase.execute('missing@example.com', 'password')).rejects.toBeInstanceOf(InvalidCredentialsError);
  expect(passwords.verify).toHaveBeenCalledWith('password', undefined);
  expect(accessTokenPort.generate).not.toHaveBeenCalled();
});
