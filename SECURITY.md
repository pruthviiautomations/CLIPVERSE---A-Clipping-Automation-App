# Security Policy

The CLIPVERSE team takes security vulnerabilities seriously. We appreciate your efforts to responsibly disclose any issues you find.

---

## Supported Versions

Only the latest release and the current `main` branch receive security patches.

| Version / Branch | Supported          |
| ---------------- | ------------------ |
| `main`           | :white_check_mark: |
| < 0.1.0          | :x:                |

---

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

If you believe you have discovered a vulnerability in CLIPVERSE:

1. **Email the Maintainers**: Send details to `myphotosbackup227@gmail.com` with the subject line `[SECURITY] CLIPVERSE Vulnerability Report`.
2. **Include Details**:
   - Description of the vulnerability and its potential impact.
   - Step-by-step reproduction instructions or a minimal proof of concept (PoC).
   - Affected components, services, or endpoints.
   - Proposed remediations or patches (if available).
3. **Acknowledgment**: Maintainers will acknowledge receipt of your report within 48 hours.
4. **Resolution**: We will provide a timeline for triage and remediation. Once resolved, a security release will be published and your responsible disclosure will be credited (if desired).

---

## Security Best Practices for Contributors

- **Zero Hardcoded Secrets**: Never commit API keys, service role keys, webhook secrets, database credentials, or private certificates.
- **Environment Isolation**: Always use `.env` files locally and secure secret managers in production environments.
- **Client vs. Server Separation**: Never bundle server-side keys (e.g., Supabase service keys, AI model provider secrets, cloud storage master credentials) into client-facing bundles.
- **Input Sanitization**: Validate all inputs at API gateways and service layers using strict schema validators (e.g., Zod).
- **Dependency Auditing**: Routinely audit dependencies using `pnpm audit`.
