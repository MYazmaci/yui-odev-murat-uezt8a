BEGIN;

DO $$
DECLARE
    job1 UUID;
    job2 UUID;
    customer_pk BIGINT;
    violated_constraint TEXT;
BEGIN

    -- Create test import jobs
    INSERT INTO import_jobs (
        file_name,
        storage_key,
        file_size
    )
    VALUES (
        'integrity-test-1.csv',
        gen_random_uuid()::text || '.csv',
        1024
    )
    RETURNING id INTO job1;

    INSERT INTO import_jobs (
        file_name,
        storage_key,
        file_size
    )
    VALUES (
        'integrity-test-2.csv',
        gen_random_uuid()::text || '.csv',
        2048
    )
    RETURNING id INTO job2;

    -- TEST 1: Valid customer insertion
    INSERT INTO customers (
        import_job_id,
        source_row_number,
        customer_id,
        first_name,
        last_name,
        national_id,
        email,
        phone,
        birth_date,
        created_date
    )
    VALUES (
        job1,
        2,
        'TEST-CUSTOMER-001',
        'Test',
        'Customer',
        '90000000000',
        'test@example.com',
        '05000000000',
        '1990-01-01',
        NOW()
    )
    RETURNING id INTO customer_pk;

    RAISE NOTICE 'PASS: Valid customer insertion';

    -- TEST 2: Duplicate Customer ID
    BEGIN
        INSERT INTO customers (
            import_job_id,
            source_row_number,
            customer_id,
            first_name,
            last_name,
            national_id,
            email,
            phone,
            birth_date,
            created_date
        )
        VALUES (
            job2,
            2,
            'TEST-CUSTOMER-001',
            'Test',
            'Duplicate',
            '90000000001',
            'duplicate@example.com',
            '05000000001',
            '1990-01-01',
            NOW()
        );

        RAISE EXCEPTION 'FAIL: Duplicate Customer ID accepted';

    EXCEPTION WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS
            violated_constraint = CONSTRAINT_NAME;

        IF violated_constraint <> 'uq_customers_customer_id' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'PASS: Duplicate Customer ID rejected';
    END;

    -- TEST 3: Duplicate National ID
    BEGIN
        INSERT INTO customers (
            import_job_id,
            source_row_number,
            customer_id,
            first_name,
            last_name,
            national_id,
            email,
            phone,
            birth_date,
            created_date
        )
        VALUES (
            job2,
            2,
            'TEST-CUSTOMER-002',
            'Test',
            'Duplicate',
            '90000000000',
            'duplicate2@example.com',
            '05000000002',
            '1990-01-01',
            NOW()
        );

        RAISE EXCEPTION 'FAIL: Duplicate National ID accepted';

    EXCEPTION WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS
            violated_constraint = CONSTRAINT_NAME;

        IF violated_constraint <> 'uq_customers_national_id' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'PASS: Duplicate National ID rejected';
    END;

    -- TEST 4: Invalid Foreign Key
    BEGIN
        UPDATE customers
        SET import_job_id = gen_random_uuid()
        WHERE id = customer_pk;

        RAISE EXCEPTION 'FAIL: Invalid Foreign Key accepted';

    EXCEPTION WHEN foreign_key_violation THEN
        RAISE NOTICE 'PASS: Invalid Foreign Key rejected';
    END;

    -- TEST 5: Invalid row counters
    BEGIN
        UPDATE import_jobs
        SET processed_rows = 100,
            success_rows = 50,
            error_rows = 20,
            duplicate_rows = 10
        WHERE id = job1;

        RAISE EXCEPTION 'FAIL: Invalid row counters accepted';

    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS
            violated_constraint = CONSTRAINT_NAME;

        IF violated_constraint <> 'chk_import_jobs_row_counts' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'PASS: Invalid row counters rejected';
    END;

    -- TEST 6: Processed rows exceed total rows
    BEGIN
        UPDATE import_jobs
        SET total_rows = 10,
            processed_rows = 20,
            success_rows = 20
        WHERE id = job1;

        RAISE EXCEPTION 'FAIL: Total rows constraint violated';

    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS
            violated_constraint = CONSTRAINT_NAME;

        IF violated_constraint <> 'chk_import_jobs_total_rows' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'PASS: Total rows constraint enforced';
    END;

    -- TEST 7: Valid row counters
    UPDATE import_jobs
    SET total_rows = 1,
        processed_rows = 1,
        success_rows = 1,
        error_rows = 0,
        duplicate_rows = 0
    WHERE id = job1;

    RAISE NOTICE 'PASS: Valid row counters accepted';

    RAISE NOTICE 'ALL 7 DATABASE INTEGRITY TESTS PASSED';

END $$;

ROLLBACK;