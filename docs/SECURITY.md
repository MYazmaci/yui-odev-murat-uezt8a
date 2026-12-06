# YUI DataFlow — Security

[English](SECURITY.md) | [Türkçe](SECURITY.tr.md)

## Implemented controls

- Helmet HTTP security headers and restricted development CORS configuration.
- Per-request identifiers, structured request logging and centralized error responses that sanitize unexpected server errors.
- Application-local HTTP rate limiting (120 requests per 60 seconds by default; upload endpoint 20 per 60 seconds).
- Multipart file extension, size and filename checks, exact required CSV headers, UTF-8 validation, bounded record size and row-count limit.
- Field-level validation and normalization, parameterized SQL, database uniqueness and foreign-key constraints, and transaction-level integrity.
- UUID-based internal storage names; storage identifiers are excluded from normal import responses.
- CSV formula injection mitigation and CSV escaping for error reports. Error reports do not include raw rejected customer data.
- Swagger is disabled by default in production bootstrap unless `SWAGGER_ENABLED=true`. The loopback-only assessment release opts in by default (`YUI_RELEASE_SWAGGER_ENABLED=false` disables it). UI submission methods are disabled; documentation routes are not protected merely by controller guards.

These controls mitigate specific risks; they are not a substitute for authentication, authorization or a security assessment.

## Dependency audit — December 5, 2026

The dependency audit was repeated after removing the unused backend development dependency `@nestjs/mau` and its associated deployment script.

| Severity | Before cleanup | After cleanup |
| --- | ---: | ---: |
| Critical | 0 | 0 |
| High | 2 | 0 |
| Moderate | 20 | 19 |
| Low | 3 | 1 |
| Total | 25 | 20 |

`npm audit --omit=dev` reported zero known vulnerabilities both before and after the cleanup. The uninstall removed 42 packages. The previously reported high-severity findings involved `tmp` and `undici` through the MAU development dependency chain. The remaining reported findings involve `glob` and `minimatch` through Jest and NestJS CLI development tooling.

No forced audit repair was applied because the suggested `ts-jest` change was marked as breaking. Compatible development dependency updates remain follow-up work. After cleanup, both application builds succeeded and 204 checks passed (91 backend unit, 56 HTTP E2E, 50 frontend and 7 database integrity). The three runtime integration checks passed at an earlier milestone and were not repeated in this regression pass.

The npm audit result covers the dependency graph and advisories known to the registry at scan time. It does not attest to application logic, Node.js built-in libraries, operating-system packages, container images, deployment configuration or unknown vulnerabilities. Production images should exclude unnecessary development dependencies; build and CI environments still require protection.

## Limitations and deployment requirements

This application is intended for a local assessment/demo environment. It does not implement authentication, role-based authorization, tenant isolation, storage quotas, automated file retention or distributed rate limiting. CORS is not access control. Do not expose the service or its reports to untrusted users or the public internet as-is.

Use only synthetic customer data for demonstrations and benchmarks. Treat uploaded files and database records as sensitive in any real deployment. Configure secure environment-specific credentials, network restrictions, TLS, access controls, least-privilege filesystem permissions, retention/deletion policies, backups and monitoring before accepting real customer data. Do not commit `.env`, uploaded customer files, credentials or generated benchmark outputs.

Additional recommendations: isolate build environments, run dependency and container scans in CI, validate recovery procedures, test denial-of-service scenarios, implement resource quotas and introduce additional worker failure fencing and operational reconciliation.
