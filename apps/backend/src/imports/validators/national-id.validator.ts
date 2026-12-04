/** T.C. kimlik numarasının biçimini ve kontrol hanelerini doğrular. */
export function isValidNationalId(nationalId: string): boolean {
  // İlk hane sıfır olamaz ve toplam 11 rakam bulunmalıdır.
  if (!/^[1-9]\d{10}$/.test(nationalId)) {
    return false;
  }

  const digits = nationalId.split('').map(Number);

  let oddSum = 0;
  let evenSum = 0;

  // İlk dokuz hanenin tek ve çift konumlarını toplar.
  for (let index = 0; index < 9; index++) {
    if (index % 2 === 0) {
      oddSum += digits[index];
    } else {
      evenSum += digits[index];
    }
  }

  // Onuncu kontrol hanesini hesaplar.
  const tenthDigit = (((oddSum * 7 - evenSum) % 10) + 10) % 10;

  if (digits[9] !== tenthDigit) {
    return false;
  }

  // İlk on haneden son kontrol hanesini hesaplar.
  const eleventhDigit =
    digits.slice(0, 10).reduce((sum, digit) => sum + digit, 0) % 10;

  return digits[10] === eleventhDigit;
}
