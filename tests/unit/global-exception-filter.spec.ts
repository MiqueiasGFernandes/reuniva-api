import { BadRequestException, HttpException, HttpStatus } from '@nestjs/common';
import { GlobalExceptionFilter } from '../../src/presentation/filters/global-exception.filter';
import { RegistrationError } from '../../src/module/organizations/domain/exceptions/registration-error';
import { InvalidCredentialsError } from '../../src/module/identity/domain/exceptions/invalid-credentials.error';

describe('global exception filter', () => {
  const response = {};
  const reply = jest.fn();
  const setHeader = jest.fn();
  const host = {
    switchToHttp: () => ({ getResponse: () => response, getRequest: () => ({ url: '/api/v1/test' }) }),
  };

  beforeEach(() => reply.mockClear());

  it('maps registration errors and malformed requests', () => {
    const filter = new GlobalExceptionFilter({ reply, setHeader } as never);
    filter.catch(new RegistrationError('REGISTRATION_NOT_FOUND'), host as never);
    expect(reply).toHaveBeenCalledWith(response, {
      type: 'urn:reuniva:problems:registration-not-found',
      title: 'Not Found',
      status: HttpStatus.NOT_FOUND,
      detail: 'Registration unavailable',
      instance: '/api/v1/test',
      code: 'REGISTRATION_NOT_FOUND',
    }, HttpStatus.NOT_FOUND);
    filter.catch(new BadRequestException(), host as never);
    expect(reply).toHaveBeenCalledWith(response, {
      type: 'urn:reuniva:problems:validation-error',
      title: 'Invalid request',
      status: HttpStatus.BAD_REQUEST,
      detail: 'Invalid request',
      instance: '/api/v1/test',
      code: 'VALIDATION_ERROR',
      fields: [],
    }, HttpStatus.BAD_REQUEST);
    expect(setHeader).toHaveBeenCalledWith(response, 'Content-Type', 'application/problem+json');
  });

  it('maps invalid credentials from the identity controller', () => {
    const filter = new GlobalExceptionFilter({ reply, setHeader } as never);
    filter.catch(new InvalidCredentialsError(), host as never);
    expect(reply).toHaveBeenCalledWith(response, {
      type: 'urn:reuniva:problems:unauthorized',
      title: 'Unauthorized',
      status: HttpStatus.UNAUTHORIZED,
      detail: 'Invalid credentials',
      instance: '/api/v1/test',
      code: 'UNAUTHORIZED',
    }, HttpStatus.UNAUTHORIZED);
  });

  it('preserves HTTP exceptions and hides unexpected errors', () => {
    const filter = new GlobalExceptionFilter({ reply, setHeader } as never);
    const payload = { code: 'VALIDATION_ERROR', fields: ['name'] };
    filter.catch(new HttpException(payload, HttpStatus.BAD_REQUEST), host as never);
    expect(reply).toHaveBeenCalledWith(response, {
      type: 'urn:reuniva:problems:validation-error',
      title: 'Bad Request',
      status: HttpStatus.BAD_REQUEST,
      detail: 'Bad Request',
      instance: '/api/v1/test',
      code: 'VALIDATION_ERROR',
      fields: ['name'],
    }, HttpStatus.BAD_REQUEST);
    filter.catch(new Error('sensitive'), host as never);
    expect(reply).toHaveBeenLastCalledWith(response, {
      type: 'urn:reuniva:problems:internal-error',
      title: 'Internal Server Error',
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      detail: 'Registration unavailable',
      instance: '/api/v1/test',
      code: 'INTERNAL_ERROR',
    }, HttpStatus.INTERNAL_SERVER_ERROR);
  });
});
