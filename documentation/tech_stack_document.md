# Tech Stack Document

This document explains the technology choices for our document management and OCR processing application. We use simple language to show how each part contributes to a smooth, reliable system.

## 1. Frontend Technologies

We’ve chosen modern tools to build a clean, accessible, and responsive admin interface.

- Next.js 15 (App Router)
  - Provides server-side rendering and file-based routing
  - Simplifies API routes for handling uploads and status checks
- React (with TypeScript)
  - Enables building reusable UI components with type safety
  - Improves developer experience with autocompletion and error checking
- Shadcn UI (built on Radix UI)
  - A library of pre-built, accessible UI components
  - Speeds up development of forms, tables, buttons, and dialogs
- CSS Modules / Tailwind CSS (optional styling tools)
  - Allow scoped, maintainable styles or utility-first CSS for rapid design

How these enhance UX:
- Fast load times with server-side rendering
- Consistent design and accessibility out of the box
- TypeScript catching errors early, so users see fewer bugs

## 2. Backend Technologies

Our backend supports secure data handling, task management, and persistent storage.

- Node.js with TypeScript
  - Runs both API routes (in `web` service) and the OCR worker
  - Ensures consistency with the frontend through shared types
- Better Auth
  - Handles user sign-up, sign-in, and session management
  - Protects dashboard and API endpoints with role-based access
- Drizzle ORM + PostgreSQL
  - Drizzle provides a type-safe layer over PostgreSQL
  - We store document metadata, processing statuses, and extracted text
- Redis + BullMQ
  - Redis serves as an in-memory message broker
  - BullMQ manages a queue of OCR jobs, decoupling upload from processing
- Tesseract.js (in the worker service)
  - Executes OCR on PDF files to extract text

How these work together:
1. Admin uploads a document via Next.js API.
2. API stores file, records metadata, and enqueues a job in Redis.
3. Worker service picks up jobs, runs OCR, updates the database, and writes output files.
4. Dashboard polls or fetches status to show results.

## 3. Infrastructure and Deployment

We use containerization and version control to ensure consistent, reproducible environments.

- Docker & Docker Compose
  - Defines four services: `web`, `db`, `cache`, and `worker`
  - Shares `input_folder` and `output_folder` volumes between services
- GitHub Codespaces with Devcontainer
  - A `.devcontainer.json` config that launches the same multi-container setup in the cloud IDE
  - Zero-setup onboarding for new developers
- Version Control: Git & GitHub
  - Keeps track of changes and enables code reviews
  - Triggers CI/CD workflows (e.g., GitHub Actions) to build and test on every push
- CI/CD (e.g., GitHub Actions)
  - Automatically builds Docker images and runs tests
  - Deploys containers to staging/production when code is merged

Benefits:
- Reliable, identical dev/staging/production environments
- Easy scalability by adding more worker containers
- Automated checks reduce integration issues

## 4. Third-Party Integrations

We integrate services that enhance functionality without reinventing the wheel.

- Better Auth
  - Secure, off-the-shelf authentication with email/password or OAuth
- Tesseract.js
  - Open-source OCR engine, runs locally in the worker container
- Optional Cloud OCR Services (future)
  - AWS Textract, Google Vision API, or Azure Form Recognizer for higher accuracy
- Redis (hosted or managed)
  - Reliable queue management and fast in-memory operations

Enhancements:
- Faster development by leveraging proven libraries
- Flexibility to switch to cloud OCR when needed

## 5. Security and Performance Considerations

We’ve built in measures to keep data safe and the app responsive.

Security:
- Authentication & Authorization
  - Better Auth enforces secure sessions and role checks
  - API routes validate user permissions before proceeding
- Environment Variables
  - Secrets (database URLs, API keys) stored in `.env` files or secret managers
- Secure File Serving
  - Files in `output_folder` served through authenticated API endpoints, not public URLs
- Database Best Practices
  - Parameterized queries via Drizzle ORM to prevent SQL injection

Performance:
- Asynchronous Job Queue
  - Offloads CPU-heavy OCR work to a separate service
  - Keeps the `web` service responsive for users
- Shared Volumes
  - Input/output folders on Docker volumes act like a network drive, avoiding redundant file transfers
- Horizontal Scaling
  - Add more worker containers to handle high OCR loads
- Caching (optional)
  - Use Redis or in-memory caches for frequently accessed metadata

## 6. Conclusion and Overall Tech Stack Summary

Our stack combines modern, reliable technologies to meet the project’s goals:

- **Frontend**: Next.js 15, React, TypeScript, Shadcn UI for a fast, accessible admin dashboard
- **Backend**: Node.js, Better Auth, Drizzle ORM, PostgreSQL for secure data and user management
- **Asynchronous Processing**: Redis + BullMQ + Tesseract.js in a dedicated worker service
- **Infrastructure**: Docker Compose, GitHub Codespaces, CI/CD pipelines for consistency and automation

Unique aspects:
- A clear separation between user interactions (`web` service) and heavy OCR workloads (`worker` service)
- Full end-to-end type safety with TypeScript
- Container-based volumes that simulate shared storage without extra dependencies

This combination ensures a maintainable, scalable, and user-friendly application for uploading, processing, and managing OCR-extracted documents.