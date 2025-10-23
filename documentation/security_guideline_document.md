# Security Guidelines for `codeguide-doc-ocr-devcontainer`

This document outlines the mandatory security controls and best practices for the full-stack document management and OCR processing system (Next.js web service, Redis queue, OCR worker, PostgreSQL database). These guidelines adhere to Security by Design principles, ensuring a robust, maintainable, and defensible architecture.

---

## 1. Security by Design & Secure Defaults

- **Threat Modeling**: At every feature addition (file upload, job queueing, OCR processing), identify and document potential threats (injection, unauthorized access, data leakage).  
- **Secure Defaults**: All new components (API routes, worker scripts) must default to the most restrictive settings (deny all until explicitly allowed).  
- **Defense in Depth**: Combine multiple controls (authentication, input validation, encryption) so that a single failure does not compromise the system.

## 2. Authentication & Access Control

1. **Robust Authentication**  
   - Leverage Better Auth with strong password policies (minimum 12 characters, complexity, rotation reminders).  
   - Store passwords using Argon2id or bcrypt with unique per-user salts.  
2. **Session Management**  
   - Generate cryptographically secure session IDs.  
   - Enforce idle timeouts (e.g., 15 minutes) and absolute timeouts (e.g., 8 hours).  
   - Protect against session fixation by rotating session identifiers on login.  
3. **Role-Based Access Control (RBAC)**  
   - Define roles: `admin`, `uploader`, `viewer`.  
   - Enforce server-side checks on every API route (upload, list, download).  
   - Ensure the web service’s download endpoint verifies permissions before streaming files.  
4. **Multi-Factor Authentication (MFA)** (Optional for high-privilege admins)  
   - Integrate TOTP or SMS-based second factors for sensitive accounts.

## 3. Input Handling & Processing

1. **File Upload Validation**  
   - Accept only allowed MIME types (e.g., `application/pdf`, `image/png`, `image/jpeg`).  
   - Enforce file size limits (e.g., 50 MB max).  
   - Sanitize file names; reject or normalize names containing path traversal characters (`../`, `\`).  
2. **Parameter & Payload Validation**  
   - Use a validation library (e.g., Zod) to enforce schema for all JSON or form inputs.  
   - Validate job-queue payloads before enqueuing (must include a valid `filename` and `jobId`).  
3. **Prevent Injection Attacks**  
   - Use parameterized queries or Drizzle’s query builder––never concatenate strings for SQL.  
   - Strictly parse any XML/JSON in communications; disable dangerous features (e.g., XML external entities).  
4. **Template & XSS Protections**  
   - Context-aware escaping of any user-supplied text in React components.  
   - Implement a strong Content Security Policy (CSP) in HTTP headers to block unauthorized scripts.

## 4. Data Protection & Privacy

1. **Encryption in Transit & At Rest**  
   - Enforce HTTPS/TLS 1.2+ for all external and internal service communication (`web` ↔ `worker`, `web` ↔ `db`, `web` ↔ `cache`).  
   - Use `storage_engine` encryption for PostgreSQL and enable data-at-rest encryption on volumes.  
2. **Secret Management**  
   - Load credentials (DB passwords, JWT signing keys, Redis credentials) from a secure vault (e.g., AWS Secrets Manager) – never commit to Git.  
   - Rotate keys and secrets on a scheduled basis.  
3. **Logging & Information Leakage**  
   - Log only non-sensitive metadata (job IDs, file IDs, timestamps).  
   - Strip stack traces and internal errors from client API responses; send generic error messages.  
   - Mask PII fields (user email) in persistent logs.

## 5. API & Service Security

1. **HTTPS & Rate Limiting**  
   - Terminate TLS at the ingress (load balancer) with a certificate manager that renews automatically (e.g., Let's Encrypt).  
   - Implement per-IP and per-user rate limiting on file upload and login endpoints to mitigate abuse.  
2. **CORS & CSRF**  
   - Configure CORS to allow only the admin panel’s origin.  
   - Enforce CSRF tokens on all state-changing API routes (file upload, job creation).  
3. **API Versioning & Error Codes**  
   - Prefix endpoints with `/api/v1/…` to manage future changes securely.  
   - Return proper HTTP statuses (400 for bad input, 401/403 for auth errors, 500 for server failures).

## 6. Web Application Security Hygiene

- **Security Headers**:  
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`  
  - `X-Content-Type-Options: nosniff`  
  - `X-Frame-Options: DENY`  
  - `Referrer-Policy: no-referrer`  
  - Configure a strong CSP to disallow inline scripts and styles.  
- **Secure Cookies**:  
  - Set `Secure; HttpOnly; SameSite=Strict` on session cookies.  
- **Client-Side Storage**:  
  - Do not store JWTs or session tokens in `localStorage` – use cookies with proper flags.

## 7. Infrastructure & Configuration Management

- **Docker & Compose Hardening**  
  - Run containers as non-root users where possible.  
  - Use minimal base images (e.g., `node:18-alpine`) and remove build tools in final stages.  
- **Secrets Handling**  
  - Pass environment variables at runtime (e.g., via Docker Secrets or HashiCorp Vault).  
  - Ensure `.env` files are excluded from version control (`.gitignore`).  
- **Network Segmentation**  
  - Expose only necessary ports:  
    • Web (443)  
    • Redis (6379) only to internal services  
    • PostgreSQL (5432) only to the `web` service.  
- **Patch Management**  
  
  - Keep base images, Tesseract, Node.js, and all dependencies up to date with automated build pipelines.

## 8. Dependency Management & Supply Chain Security

- **Vulnerability Scanning**  
  - Integrate an SCA tool (e.g., Dependabot, Snyk) to auto-scan for CVEs in dependencies and alert on new findings.  
- **Lockfiles & Reproducibility**  
  - Commit `package-lock.json` and/or `pnpm-lock.yaml` to guarantee deterministic builds.  
- **Minimal Footprint**  
  - Only install required NPM packages in each service (web vs. worker).  
  - Review new libraries for maintainership, community trust, and license compatibility.

---

Adherence to these guidelines is mandatory. All code changes will be reviewed for compliance. If you identify any security gaps or uncertainties, escalate them immediately for design review before implementation.