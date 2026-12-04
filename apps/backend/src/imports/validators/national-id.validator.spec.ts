import { isValidNationalId } from './national-id.validator';

describe('National ID Validator', () => {
  /** Algoritmik olarak geçerli test numaralarını doğrular. */
  it.each(['10000000146', '10000000214'])(
    'should accept valid checksum: %s',
    (value) => {
      expect(isValidNationalId(value)).toBe(true);
    },
  );

  /** Geçersiz kimlik numaralarının reddedildiğini doğrular. */
  it.each([
    '',
    '1234567890',
    '100000001460',
    '00000000000',
    '10000000145',
    '10000000156',
    'ABCDEFGHIJK',
  ])('should reject invalid ID: %s', (value) => {
    expect(isValidNationalId(value)).toBe(false);
  });
});
