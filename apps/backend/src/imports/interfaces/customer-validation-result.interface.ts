import { ValidatedCustomer } from './validated-customer.interface';

// Müşteri doğrulamasının başarılı veya hatalı sonucunu temsil eder.
export type CustomerValidationResult =
  | {
      valid: true;
      rowNumber: number;
      customer: ValidatedCustomer;
    }
  | {
      valid: false;
      rowNumber: number;
      errors: string[];
    };
