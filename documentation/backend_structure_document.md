# Backend Structure Document

This document outlines the backend setup for the `codeguide-doc-ocr-devcontainer` project, a multi‐service OCR processing system built on top of a Next.js starter template. It explains the architecture, databases, APIs, hosting, infrastructure, security, and maintenance in everyday language.

## 1. Backend Architecture

The backend is designed as a small, decoupled ecosystem of services. Each service has a clear responsibility and communicates through well–defined channels: a message queue and shared file volumes.

• **Web Service** (Next.js 15, TypeScript)
  – Hosts the admin panel UI and API routes for uploading files and querying job status.
  – Uses Drizzle ORM to talk to PostgreSQL.
  – Pushes OCR jobs onto a Redis queue via BullMQ.

• **Worker Service** (Node.js, TypeScript)
  – Listens to the Redis queue and picks up jobs.
  – Runs Tesseract.js (OCR engine) on input files.
  – Saves processed data and updates the database.

• **Database Service** (PostgreSQL)
  – Stores user records (via Better Auth), document metadata, job statuses, and extracted text.

• **Cache & Queue Service** (Redis + BullMQ)
  – Holds queued jobs to decouple the web and worker services.

• **Shared Volumes**
  – `input_folder`: where uploaded files land.
  – `output_folder`: where OCR results and processed files go.

### How It Supports Key Goals

• **Scalability**
  – Workers can be scaled horizontally by running more instances on the same queue.
  – The web service stays responsive because it offloads OCR tasks.

• **Maintainability**
  – Clear separation: UI/API vs. heavy processing.
  – Containerized services make local setup and upgrades reproducible.

• **Performance**
  – Redis + BullMQ handles job throughput efficiently.
  – Shared volumes eliminate complex file‐transfer logic between services.

## 2. Database Management

• **Primary Database**: PostgreSQL (SQL)
  – Managed by Drizzle ORM for type safety and migrations.
  – Holds tables for users, sessions (via Better Auth defaults), and documents.

• **Message Broker / Cache**: Redis
  – Acts as both a cache layer (if needed in future) and the message broker for BullMQ.

• **Data Practices**
  – Migrations keep schema in sync with code changes.
  – TypeScript types mirror database schemas, preventing mismatch errors.
  – Logs of job status and errors are stored in the database for auditing and retry logic.

## 3. Database Schema

Below is the PostgreSQL schema for the core `documents` table, described in SQL form:

CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),  -- uploaded by which admin
  original_filename TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','processing','completed','failed')),
  extracted_text TEXT,  -- OCR output
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

Note:
- The `users` and `sessions` tables are created and managed by Better Auth.
- Indexes on `status` and `user_id` can be added later for faster queries.

## 4. API Design and Endpoints

All API routes live under `/app/api/*` in the Next.js project. They follow RESTful conventions.

• **Authentication (Better Auth)**
  - POST `/api/auth/signup`  – Create a new admin user.
  - POST `/api/auth/signin`  – Sign in.
  - GET `/api/auth/session`  – Get current session info.

• **Document Workflow**
  - POST `/api/documents/upload`
    • Accepts a PDF or image file.
    • Saves it to `input_folder`.
    • Creates a `documents` record with status `queued`.
    • Pushes a job `{ documentId, filename }` onto BullMQ.
    • Returns `{ success: true, documentId }`.

  - GET `/api/documents`
    • Returns a list of documents with metadata (status, timestamps).

  - GET `/api/documents/:id`
    • Returns details for one document, including extracted text if completed.

  - GET `/api/documents/:id/download`
    • Streams the processed file from `output_folder` after checking user permissions.

These endpoints let the frontend dashboard upload files, poll for status updates, and download results.

## 5. Hosting Solutions

### Development

• **Docker Compose + GitHub Codespaces**
  – All four services (`web`, `db`, `cache`, `worker`) spin up locally for zero‐config development.

### Production (Recommended)

• **AWS ECS (with Fargate)** or **Kubernetes (EKS)**
  – **Web Service** behind an Application Load Balancer (ALB).
  – **Worker Service** as a scalable task group.
  – **RDS PostgreSQL** for managed database.
  – **ElastiCache Redis** for queue management.
  – **S3** in place of local volumes for input/output storage.

**Benefits**:
- Reliability: managed database backups, automatic failover.
- Scalability: spin up more workers or web tasks as needed.
- Cost-effectiveness: pay-as-you-go on serverless containers.

## 6. Infrastructure Components

• **Load Balancer**
  – Routes HTTP(s) traffic to the web service instances. Ensures zero downtime during deploys.

• **Redis Caching & Queue**
  – Acts as an in-memory cache for future features (e.g., session caching).
  – BullMQ uses Redis lists to manage job queues.

• **Shared Storage**
  – In production, replaced with AWS S3 buckets.
  – Development uses Docker volumes (`input_folder`, `output_folder`).

• **CDN (optional)**
  – A service like Cloudflare or AWS CloudFront can cache static assets and processed PDFs for faster download.

## 7. Security Measures

• **Authentication & Authorization**
  – Better Auth handles user sign-up, sign-in, password hashing, and session management.
  – API routes check session tokens and enforce role-based access control.

• **Transport Security**
  – HTTPS/TLS enforced at the load balancer or proxy.

• **Data Encryption**
  – PostgreSQL encrypted at rest (via RDS).  
  – Redis traffic secured with TLS (where supported).

• **Environment Variables**
  – All secrets (`DB_URL`, `REDIS_URL`, `AUTH_SECRET`) stored safely in the host’s secret management or AWS Secrets Manager.

• **File Access**
  – Documents in `output_folder` are never served directly. Every download goes through an authenticated API endpoint.

## 8. Monitoring and Maintenance

• **Logging**
  – Application logs sent to a centralized system (e.g., AWS CloudWatch or ELK stack).

• **Metrics & Alerts**
  – Prometheus & Grafana (or CloudWatch Metrics) track CPU, memory, queue length, and job failure rates.
  – Alerts set up for high error rates or backlogged queues.

• **Error Tracking**
  – Sentry (or similar) captures exceptions from both the web and worker services.

• **Backups & Migrations**
  – Automated daily backups of RDS snapshots.
  – Drizzle migrations run during deploys to keep the schema up to date.

## 9. Conclusion and Overall Backend Summary

This backend design delivers a responsive and scalable OCR document processing system by:

- Decoupling user requests (web service) from heavy OCR work (worker service).
- Using a reliable message queue (Redis + BullMQ) to manage tasks asynchronously.
- Relying on PostgreSQL for structured, auditable metadata and extracted text storage.
- Providing a containerized, zero-config environment for developers via Docker Compose and GitHub Codespaces.
- Laying the groundwork for easy production deployment on cloud platforms like AWS.

The unique combination of Next.js App Router, TypeScript end-to-end, and a dedicated OCR worker makes this solution both developer-friendly and ready for high-volume workloads.