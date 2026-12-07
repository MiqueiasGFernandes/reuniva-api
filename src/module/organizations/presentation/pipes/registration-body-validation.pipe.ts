import { HttpException, HttpStatus, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

function validationFields(errors: ValidationError[]): string[] {
  return errors.flatMap(error =>
    error.constraints?.isObject ? [error.property]
      : error.children?.length ? validationFields(error.children) : [error.property],
  );
}

export const registrationBodyValidation = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  exceptionFactory: errors => new HttpException({
    code: 'VALIDATION_ERROR',
    message: 'Invalid registration data',
    fields: validationFields(errors),
  }, HttpStatus.BAD_REQUEST),
});
