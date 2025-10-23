# Project Requirements Document (PRD)

## 1. Project Overview

This project, codeguide-doc-ocr-devcontainer, is a multi-service web application that lets administrators securely upload documents (PDFs), queues them for OCR (Optical Character Recognition) processing, and retrieves extracted text—all while keeping the user interface responsive. It builds on a Next.js 15 starter template with user authentication, database integration, and a modern UI component library, extending them into a decoupled architecture that offloads heavy OCR work to a background worker.

We’re building this to solve the problem of synchronous, slow document processing in a single-server app. By breaking the workflow into four Dockerized services—`web` (Next.js), `db` (PostgreSQL), `cache` (Redis), and `worker` (OCR processor using Tesseract.js)—admins can upload files, immediately get confirmation, and later view or download processed results. Success is measured by a smooth admin experience: secure login, fast queuing (<100ms), reliable processing, clear status updates, and easy result retrieval.

## 2. In-Scope vs. Out-of-Scope

### In-Scope (Version 1.0)
- User sign-up, sign-in, and session management via **Better Auth**.  
- Admin dashboard built with **Next.js App Router** and **Shadcn UI** for file uploads and job monitoring.  
- PostgreSQL schema (via Drizzle ORM) extended with a `documents` table capturing filename, user ID, status (`queued`, `processing`, `completed`, `failed`), timestamps, and extracted text.  
- File storage using shared Docker volumes: `input_folder` for raw uploads, `output_folder` for processed files.  
- Redis + **BullMQ** job queue: `web` service enqueues OCR jobs; `worker` service dequeues and processes them.  
- OCR service built in **Node.js** with **Tesseract.js**, updating job status and saving extracted text.  
- Docker Compose orchestration with a GitHub Codespaces devcontainer setup for zero-config onboarding.  
- Basic error handling in the `worker` (mark failures, retry once) and status updates in the database.  

### Out-of-Scope (Future Phases)
- Real-time push updates via WebSockets or Server-Sent Events (SSE).  
- Integration with cloud OCR services (AWS Textract, Google Vision).  
- Fine-grained role-based access beyond a single admin role.  
- Mobile app or non-web clients.  
- Production-grade CI/CD pipelines or Kubernetes deployment.  
- GPU-accelerated OCR or specialized document AI features (forms, tables).  

## 3. User Flow

An administrator lands on the landing page, clicks “Sign Up” and registers with an email and password. After verifying their account, they log in on the “Sign In” page. Once authenticated, they’re redirected to the dashboard, which shows an “Upload Document” form and a table listing existing documents and their current statuses.

The admin chooses a PDF file and clicks “Upload.” The UI immediately displays a confirmation and the new document appears in the list with status “queued.” Behind the scenes, the file is saved to the shared `input_folder`, and an OCR job is pushed to the Redis queue via a Next.js API route. The admin can refresh or click “Refresh” in the table to see status changes. When processing finishes, the status updates to “completed,” and a “Download” button appears, letting the admin retrieve the OCR’d text or processed PDF from the `output_folder`.

## 4. Core Features

- **Authentication & Authorization**: Better Auth for sign-up, sign-in, sessions, and protecting API routes.  
- **Admin Dashboard UI**: Next.js + Shadcn UI pages for uploading, listing, and downloading documents.  
- **File Upload API**: Endpoint `/api/documents/upload` that handles multipart uploads, saves files to `input_folder`, and enqueues jobs.  
- **Document Listing API**: Endpoint `/api/documents` returning document metadata and status from PostgreSQL.  
- **Download Endpoint**: Secure route `/api/documents/[id]/download` to serve processed files from `output_folder` with permission checks.  
- **PostgreSQL Schema**: Drizzle ORM migration adding a `documents` table.  
- **Job Queue**: Redis broker + BullMQ configuration in `lib/queue.ts`, shared by `web` and `worker`.  
- **Worker Service**: Dockerized Node.js process that listens to the queue, runs Tesseract.js OCR, writes results to `output_folder`, and updates the database status/text.  
- **Docker Compose Setup**: `docker-compose.yml` defining `web`, `db`, `cache`, `worker` services, and shared volumes.  

## 5. Tech Stack & Tools

- **Frontend**: Next.js 15 (App Router), React, TypeScript, Shadcn UI (Radix-based), Better Auth.  
- **Backend API**: Next.js API Routes (TypeScript), Drizzle ORM.  
- **Database**: PostgreSQL.  
- **Queue**: Redis + BullMQ.  
- **Worker**: Node.js, Tesseract.js (Tesseract OCR engine), TypeScript.  
- **Containerization**: Docker, Docker Compose, GitHub Codespaces (`.devcontainer`).  
- **Utilities**: `lib/db.ts` (database connection), `lib/queue.ts` (queue setup), `lib/auth.ts` (session utilities).  

## 6. Non-Functional Requirements

- **Performance**:  
  • API response times <200ms for auth and listing.  
  • Job enqueue time <100ms.  
  • Worker throughput ≥10 pages/sec (per container).  
- **Security**:  
  • All API routes behind HTTPS.  
  • Passwords hashed and salted.  
  • Sensitive env vars stored securely.  
- **Usability**:  
  • Responsive, accessible UI (ARIA tags, keyboard navigation).  
  • Clear status indicators and error messages.  
- **Reliability**:  
  • Automatic retry once on OCR failure.  
  • Graceful handling of queue connection errors.  
- **Maintainability**:  
  • End-to-end TypeScript typing.  
  • Modular code structure.  

## 7. Constraints & Assumptions

- Developers will use GitHub Codespaces or have Docker & Docker Compose installed locally.  
- Node.js version >=18 and Tesseract OCR CLI must run in the worker container.  
- Redis and PostgreSQL services are available via Docker networks.  
- File sizes are limited to 20 MB per upload to avoid memory issues.  
- The system runs in a trusted network—no need for multi-region redundancy in V1.  

## 8. Known Issues & Potential Pitfalls

- **OCR Accuracy**: Tesseract may misread complex layouts or low-res scans.  
  *Mitigation*: Offer retry or manual review flag; consider cloud OCR in a future iteration.  
- **Volume Mount Permissions**: Host vs. container file permissions can block reading/writing.  
  *Mitigation*: Add startup scripts to fix permissions or run containers under the same UID.  
- **Queue Backpressure**: A flood of uploads might overwhelm the worker(s).  
  *Mitigation*: Monitor queue length, scale worker instances, implement rate limiting.  
- **Database Race Conditions**: Simultaneous status updates could conflict.  
  *Mitigation*: Use transactions in Drizzle ORM and optimistic locking if needed.  

---
This PRD provides a clear, unambiguous reference for all subsequent technical documents—tech stack definition, frontend and backend designs, file structure, and IDE rules—ensuring smooth, predictable development of the asynchronous OCR workflow.