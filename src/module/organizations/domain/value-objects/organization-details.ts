export const organizationDetailFields = ['name', 'municipality', 'stateCode', 'email', 'phone'] as const;

type OrganizationDetailField = typeof organizationDetailFields[number];
type OrganizationDetailValues = Record<OrganizationDetailField, string>;

const states = new Set('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '));

export enum OrganizationDetailsResult {
  Valid = 'valid',
  Invalid = 'invalid',
}

export class OrganizationDetails {
  private constructor(
    readonly name: string,
    readonly municipality: string,
    readonly stateCode: string,
    readonly email: string,
    readonly phone: string,
  ) {
    Object.freeze(this);
  }

  static create(input: OrganizationDetailValues) {
    const details = new OrganizationDetails(
      normalize(input.name),
      normalize(input.municipality),
      normalize(input.stateCode),
      normalize(input.email),
      normalize(input.phone),
    );
    const fields = organizationDetailFields.filter(field => !details[field]);
    if (details.stateCode && !states.has(details.stateCode)) fields.push('stateCode');
    if (details.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) fields.push('email');
    if (fields.length) return { kind: OrganizationDetailsResult.Invalid, fields } as const;
    return { kind: OrganizationDetailsResult.Valid, details } as const;
  }

  static restore(input: OrganizationDetailValues): OrganizationDetails {
    return new OrganizationDetails(input.name, input.municipality, input.stateCode, input.email, input.phone);
  }
}

function normalize(value: string): string {
  return value.includes('\u0000') ? '' : value.trim();
}
