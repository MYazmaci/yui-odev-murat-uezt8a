import { CustomerValidationService } from './customer-validation.service';
import { CsvRecord } from '../interfaces/csv-record.interface';

describe('CustomerValidationService', () => {
  let service: CustomerValidationService;

  /** Her test öncesinde doğrulama servisini oluşturur. */
  beforeEach(() => {
    service = new CustomerValidationService();
  });

  /** Testler için geçerli bir müşteri kaydı oluşturur. */
  function createRecord(overrides: Record<number, string> = {}): CsvRecord {
    const fields = [
      'CUST-001',
      'Test',
      'Customer',
      '10000000146',
      'test@example.com',
      '05000000001',
      '1990-01-15',
      '2026-12-04T10:00:00Z',
    ];

    for (const [index, value] of Object.entries(overrides)) {
      fields[Number(index)] = value;
    }

    return {
      rowNumber: 2,
      fields,
    };
  }

  /** Geçerli müşteri kaydının kabul edildiğini doğrular. */
  it('should accept a valid customer', () => {
    const result = service.validate(createRecord());

    expect(result).toMatchObject({
      valid: true,
      rowNumber: 2,
      customer: {
        customerId: 'CUST-001',
        nationalId: '10000000146',
        birthDate: '1990-01-15',
        createdDate: new Date('2026-12-04T10:00:00Z'),
      },
    });
  });

  /** E-posta ve telefon normalizasyonunu doğrular. */
  it('should normalize customer data', () => {
    const result = service.validate(
      createRecord({
        4: ' TEST@EXAMPLE.COM ',
        5: '+90 (500) 000-00-01',
      }),
    );

    expect(result).toMatchObject({
      valid: true,
      customer: {
        email: 'test@example.com',
        phone: '+905000000001',
      },
    });
  });

  /** Eksik kolon sayısına sahip kayıtları reddeder. */
  it('should reject invalid column count', () => {
    const result = service.validate({
      rowNumber: 5,
      fields: ['CUST-001', 'Test'],
    });

    expect(result).toEqual({
      valid: false,
      rowNumber: 5,
      errors: ['Invalid column count'],
    });
  });

  /** Farklı alanlardaki doğrulama hatalarını kontrol eder. */
  it.each([
    [0, '', 'Customer ID is required'],
    [1, '', 'First Name is required'],
    [2, '', 'Last Name is required'],
    [0, 'A'.repeat(101), 'Customer ID exceeds maximum length'],
    [3, '12345678901', 'Invalid National ID'],
    [4, 'invalid-email', 'Invalid Email'],
    [5, 'invalid-phone', 'Invalid Phone'],
    [6, '1990-02-30', 'Invalid Birth Date'],
    [6, '2999-01-01', 'Invalid Birth Date'],
    [7, 'invalid-date', 'Invalid Created Date'],
    [7, '2026-12-04T10:00:00', 'Invalid Created Date'],
    [1, 'Test\0Name', 'Invalid characters in record'],
  ])('should reject invalid field %s', (index, value, expectedError) => {
    const result = service.validate(
      createRecord({
        [Number(index)]: String(value),
      }),
    );

    expect(result.valid).toBe(false);

    if (!result.valid) {
      expect(result.errors).toContain(expectedError);
    }
  });

  /** Birden fazla doğrulama hatasının birlikte döndüğünü doğrular. */
  it('should accumulate validation errors', () => {
    const result = service.validate(
      createRecord({
        3: '123',
        4: 'invalid-email',
        5: 'invalid-phone',
      }),
    );

    expect(result).toEqual({
      valid: false,
      rowNumber: 2,
      errors: ['Invalid National ID', 'Invalid Email', 'Invalid Phone'],
    });
  });

  /** Sadece tarih içeren oluşturulma alanını UTC olarak dönüştürür. */
  it('should accept date-only creation date', () => {
    const result = service.validate(
      createRecord({
        7: '2026-12-04',
      }),
    );

    expect(result).toMatchObject({
      valid: true,
      customer: {
        createdDate: new Date('2026-12-04T00:00:00.000Z'),
      },
    });
  });

  /** Zaman dilimi içeren tarih-saat değerlerini doğrular. */
  it('should accept timezone offsets', () => {
    const result = service.validate(
      createRecord({
        7: '2026-12-04T13:00:00+03:00',
      }),
    );

    expect(result).toMatchObject({
      valid: true,
      customer: {
        createdDate: new Date('2026-12-04T10:00:00.000Z'),
      },
    });
  });
});
