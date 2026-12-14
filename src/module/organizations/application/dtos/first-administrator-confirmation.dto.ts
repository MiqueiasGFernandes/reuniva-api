import { Equals } from 'class-validator';

export class FirstAdministratorConfirmationDto {
  @Equals(true)
  confirm!: true;
}
