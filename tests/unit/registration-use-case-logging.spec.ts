import { CompleteOrganizationRegistrationUseCase } from '../../src/module/organizations/application/use-cases/complete-organization-registration.use-case';

describe('registration use case logging', () => {
  it('logs completion only after the transaction succeeds', async () => {
    const log = jest.fn();
    const repository = { transaction: jest.fn().mockResolvedValueOnce(true).mockRejectedValueOnce(new Error('failure')) };
    const useCase = new CompleteOrganizationRegistrationUseCase(
      repository as never, {} as never, {} as never, {} as never, {} as never, { log } as never,
    );

    await expect(useCase.execute('account', 'organization')).resolves.toBe(true);
    expect(log).toHaveBeenCalledWith({ context: CompleteOrganizationRegistrationUseCase.name, event: 'registration_completed', message: 'Cadastro da organização concluído.' });
    await expect(useCase.execute('account', 'organization')).rejects.toThrow('failure');
    expect(log).toHaveBeenCalledTimes(1);
  });
});
