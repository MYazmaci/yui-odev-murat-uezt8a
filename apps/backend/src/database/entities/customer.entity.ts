import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
  Check,
} from 'typeorm';

import { ImportJob } from './import-job.entity';

@Entity('customers')
@Unique('uq_customers_customer_id', ['customerId'])
@Unique('uq_customers_national_id', ['nationalId'])
@Unique('uq_customers_job_row', ['importJobId', 'sourceRowNumber'])
@Check('chk_customers_national_id', "national_id ~ '^[1-9][0-9]{10}$'")
@Check('chk_customers_source_row', 'source_row_number >= 2')
export class Customer {
  @PrimaryGeneratedColumn('increment', {
    type: 'bigint',
  })
  id!: string;

  @Column({
    name: 'import_job_id',
    type: 'uuid',
  })
  importJobId!: string;

  @ManyToOne(() => ImportJob, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'import_job_id',
  })
  importJob!: ImportJob;

  @Column({
    name: 'source_row_number',
    type: 'integer',
  })
  sourceRowNumber!: number;

  @Column({
    name: 'customer_id',
    type: 'varchar',
    length: 100,
  })
  customerId!: string;

  @Column({
    name: 'first_name',
    type: 'varchar',
    length: 100,
  })
  firstName!: string;

  @Column({
    name: 'last_name',
    type: 'varchar',
    length: 100,
  })
  lastName!: string;

  @Column({
    name: 'national_id',
    type: 'varchar',
    length: 11,
  })
  nationalId!: string;

  @Column({
    type: 'varchar',
    length: 254,
  })
  email!: string;

  @Column({
    type: 'varchar',
    length: 30,
  })
  phone!: string;

  @Column({
    name: 'birth_date',
    type: 'date',
  })
  birthDate!: string;

  @Column({
    name: 'created_date',
    type: 'timestamptz',
  })
  createdDate!: Date;

  @CreateDateColumn({
    name: 'imported_at',
    type: 'timestamptz',
  })
  importedAt!: Date;
}
