import { BadRequestException, HttpException, HttpStatus } from '@nestjs/common';
import { GlobalExceptionFilter } from '../../src/presentation/filters/global-exception.filter';
import { RegistrationError } from '../../src/module/organizations/domain/exceptions/registration-error';

describe('global exception filter', () => {
  const response = {};
  const reply = jest.fn();
  const host = {
    switchToHttp: () => ({ getResponse: () => response }),
  };

  beforeEach(() => reply.mockClear());

  it('maps registration errors and malformed requests', () => {
    const filter = new GlobalExceptionFilter({ reply } as never);
    filter.catch(new RegistrationError('REGISTRATION_NOT_FOUND'), host as never);
    expect(reply).toHaveBeenCalledWith(response, {
      code: 'REGISTRATION_NOT_FOUND',
      message: 'Registration unavailable',
    }, HttpStatus.NOT_FOUND);
    filter.catch(new BadRequestException(), host as never);
    expect(reply).toHaveBeenCalledWith(response, {
      code: 'VALIDATION_ERROR',
      message: 'Invalid request',
      fields: [],
    }, HttpStatus.BAD_REQUEST);
  });

  it('preserves HTTP exceptions and hides unexpected errors', () => {
    const filter = new GlobalExceptionFilter({ reply } as never);
    const payload = { code: 'VALIDATION_ERROR', fields: ['name'] };
    filter.catch(new HttpException(payload, HttpStatus.BAD_REQUEST), host as never);
    expect(reply).toHaveBeenCalledWith(response, payload, HttpStatus.BAD_REQUEST);
    filter.catch(new Error('sensitive'), host as never);
    expect(reply).toHaveBeenCalledWith(response, {
      code: 'INTERNAL_ERROR',
      message: 'Registration unavailable',
    }, HttpStatus.INTERNAL_SERVER_ERROR);
  });
});
