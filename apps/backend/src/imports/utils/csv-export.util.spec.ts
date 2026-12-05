import { escapeCsvField, createCsvRow } from './csv-export.util';

describe('CSV Export Utility', () => {
  /** Normal metinlerin doğru biçimlendirildiğini doğrular. */
  it('should escape plain text', () => {
    expect(escapeCsvField('Invalid email')).toBe('"Invalid email"');
  });

  /** Boş değerlerin güvenli şekilde dönüştürüldüğünü doğrular. */
  it('should handle null and undefined values', () => {
    expect(escapeCsvField(null)).toBe('""');
    expect(escapeCsvField(undefined)).toBe('""');
    expect(escapeCsvField('')).toBe('""');
    expect(escapeCsvField(0)).toBe('"0"');
  });

  /** Virgül ve çift tırnak içeren alanları doğrular. */
  it('should escape commas and double quotes', () => {
    expect(escapeCsvField('Invalid email, "phone"')).toBe(
      '"Invalid email, ""phone"""',
    );
  });

  /** Satır sonu içeren metinlerin korunduğunu doğrular. */
  it('should preserve multiline values', () => {
    expect(escapeCsvField('First line\nSecond line')).toBe(
      '"First line\nSecond line"',
    );
  });

  /** Elektronik tablo formüllerine karşı korumayı doğrular. */
  it('should prevent spreadsheet formula injection', () => {
    const values = ['=1+1', '+123', '-123', '@SUM(A1:A2)', '  =1+1'];

    for (const value of values) {
      expect(escapeCsvField(value)).toBe(`"'${value}"`);
    }
  });

  /** Tehlikeli kontrol karakterlerinin işlendiğini doğrular. */
  it('should handle leading control characters', () => {
    const values = ['\tformula', '\rformula', '\nformula'];

    for (const value of values) {
      expect(escapeCsvField(value)).toBe(`"'${value}"`);
    }
  });

  /** Tam bir CSV satırının oluşturulduğunu doğrular. */
  it('should create a complete CSV row', () => {
    const result = createCsvRow([2, 'validation', 'Invalid email']);

    expect(result).toBe('"2","validation","Invalid email"\r\n');
  });
});
