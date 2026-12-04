// Doğrulama aşamasından geçen müşteri verisini temsil eder.
export interface ValidatedCustomer {
  customerId: string;
  firstName: string;
  lastName: string;
  nationalId: string;
  email: string;
  phone: string;
  birthDate: string;
  createdDate: Date;
}
