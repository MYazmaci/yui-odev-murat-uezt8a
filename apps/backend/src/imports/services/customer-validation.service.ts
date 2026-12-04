import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { CsvRecord } from '../interfaces/csv-record.interface';
import { CustomerValidationResult } from '../interfaces/customer-validation-result.interface';

import { isValidNationalId } from '../validators/national-id.validator';
import { CSV_REQUIRED_HEADERS } from '../constants/csv.constants';

@Injectable()
export class CustomerValidationService {
  private readonly emailSchema = z.email();

  private readonly dateSchema = z.iso.date();

  private readonly dateTimeSchema = z.iso.datetime({
    offset: true,
  });

  /** CSV kaydının müşteri alanlarını doğrular ve dönüştürür. */
  validate(record: CsvRecord): CustomerValidationResult {
    const { rowNumber, fields } = record;

    const errors: string[] = [];

    // CSV kolon sayısını kontrol eder.
    if (fields.length !== CSV_REQUIRED_HEADERS.length) {
      return {
        valid: false,
        rowNumber,
        errors: ['Invalid column count'],
      };
    }

    const [
      customerId,
      firstName,
      lastName,
      nationalId,
      rawEmail,
      rawPhone,
      birthDate,
      rawCreatedDate,
    ] = fields.map((field) => field.trim());

    // Veritabanına uygun olmayan karakterleri kontrol eder.
    if (fields.some((field) => field.includes('\0'))) {
      return {
        valid: false,
        rowNumber,
        errors: ['Invalid characters in record'],
      };
    }

    // E-posta ve telefon alanlarını normalize eder.
    const email = rawEmail.toLowerCase();

    const phone = rawPhone.replace(/[\s()-]/g, '');

    this.validateRequiredField(customerId, 'Customer ID', 100, errors);

    this.validateRequiredField(firstName, 'First Name', 100, errors);

    this.validateRequiredField(lastName, 'Last Name', 100, errors);

    if (!isValidNationalId(nationalId)) {
      errors.push('Invalid National ID');
    }

    if (email.length > 254 || !this.emailSchema.safeParse(email).success) {
      errors.push('Invalid Email');
    }

    if (!/^\+?\d{7,15}$/.test(phone)) {
      errors.push('Invalid Phone');
    }

    if (!this.isValidBirthDate(birthDate)) {
      errors.push('Invalid Birth Date');
    }

    const createdDate = this.parseCreatedDate(rawCreatedDate);

    if (!createdDate) {
      errors.push('Invalid Created Date');
    }

    // Hatalı müşteri kaydını nedenleriyle birlikte döndürür.
    if (errors.length > 0 || !createdDate) {
      return {
        valid: false,
        rowNumber,
        errors,
      };
    }

    // Doğrulanmış müşteri nesnesini oluşturur.
    return {
      valid: true,
      rowNumber,
      customer: {
        customerId,
        firstName,
        lastName,
        nationalId,
        email,
        phone,
        birthDate,
        createdDate,
      },
    };
  }

  /** Zorunlu metin alanlarının uzunluk sınırlarını kontrol eder. */
  private validateRequiredField(
    value: string,
    fieldName: string,
    maxLength: number,
    errors: string[],
  ): void {
    if (!value) {
      errors.push(`${fieldName} is required`);
      return;
    }

    if (value.length > maxLength) {
      errors.push(`${fieldName} exceeds maximum length`);
    }
  }

  /** Doğum tarihinin geçerli ve gelecekte olmayan bir tarih olduğunu kontrol eder. */
  private isValidBirthDate(value: string): boolean {
    if (!this.dateSchema.safeParse(value).success || value.startsWith('0000')) {
      return false;
    }

    const today = new Date().toISOString().slice(0, 10);

    return value <= today;
  }

  /** Oluşturulma tarihini doğrular ve Date nesnesine dönüştürür. */
  private parseCreatedDate(value: string): Date | null {
    const isDate = this.dateSchema.safeParse(value).success;

    const isDateTime = this.dateTimeSchema.safeParse(value).success;

    if ((!isDate && !isDateTime) || value.startsWith('0000')) {
      return null;
    }

    const date = new Date(isDate ? `${value}T00:00:00.000Z` : value);

    if (
      Number.isNaN(date.getTime()) ||
      date.getUTCFullYear() < 1 ||
      date.getUTCFullYear() > 9999
    ) {
      return null;
    }

    return date;
  }
}
