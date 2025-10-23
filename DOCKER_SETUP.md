# OCR Document Management System - Docker & Codespaces Setup

## 📋 Overview

This document explains how to set up and use the OCR Document Management System using Docker Compose and GitHub Codespaces. The system consists of four main services working together to provide document OCR processing capabilities.

## 🏗️ Architecture

### Services

1. **web** - Next.js Application (Port 3000)
   - Admin panel and API routes
   - Document upload and management interface
   - Read-only access to processed files

2. **db** - PostgreSQL Database (Port 5432)
   - Primary data storage using Drizzle ORM
   - Persistent data storage with named volumes

3. **cache** - Redis (Port 6379)
   - Message broker for BullMQ job queue
   - Caching layer for performance

4. **worker** - OCR Processing Service
   - Asynchronous OCR processing using Tesseract
   - BullMQ worker for job management
   - Read-write access to input/output folders

### Shared Volumes

- **input_folder** - For newly scanned PDF files (worker: read/write)
- **output_folder** - For processed OCR files (worker: read/write, web: read-only)
- **postgres-data** - Persistent database storage
- **redis-data** - Persistent Redis storage

## 🚀 Quick Start

### Using GitHub Codespaces (Recommended)

1. **Fork and Open Repository**
   ```bash
   # Fork this repository and open it in GitHub Codespaces
   ```

2. **Automatic Setup**
   - Codespaces will automatically build and start all services
   - The web application will be available at port 3000
   - All dependencies will be installed automatically

3. **Initialize Database**
   ```bash
   npm run db:generate
   npm run db:push
   ```

### Local Development with Docker

1. **Prerequisites**
   - Docker and Docker Compose
   - Node.js 18+ (for local development)

2. **Setup Environment**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Start Services**
   ```bash
   docker-compose up -d
   ```

4. **Initialize Database**
   ```bash
   # Enter web container
   docker-compose exec web npm run db:generate
   docker-compose exec web npm run db:push
   ```

## 🔧 Configuration

### Environment Variables

Copy `.env.example` to `.env` and configure:

**Required Variables:**
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` - Database settings
- `DATABASE_URL` - Database connection string
- `REDIS_URL` - Redis connection for BullMQ
- `BETTER_AUTH_SECRET` - Authentication secret key

**OCR Configuration:**
- `INPUT_FOLDER_PATH` - Path to input files (default: `/app/uploads/input`)
- `OUTPUT_FOLDER_PATH` - Path to output files (default: `/app/uploads/output`)
- `MAX_FILE_SIZE_MB` - Maximum file size for uploads
- `ALLOWED_FILE_TYPES` - Supported file types

### Docker Compose Override (Optional)

Create `docker-compose.override.yml` for local development:

```yaml
version: '3.8'
services:
  web:
    volumes:
      - .:/app
      - /app/node_modules
      - output_folder:/app/uploads/processed:ro
    environment:
      - NODE_ENV=development
      - DEBUG=true

  worker:
    volumes:
      - ./src:/app/src
      - ./worker:/app/worker
      - input_folder:/app/uploads/input:rw
      - output_folder:/app/uploads/output:rw
```

## 📁 File Structure

```
.
├── docker-compose.yml          # Main Docker configuration
├── Dockerfile                  # Next.js application build
├── worker.Dockerfile          # OCR worker service build
├── .devcontainer/
│   └── devcontainer.json      # GitHub Codespaces configuration
├── .env.example               # Environment variables template
├── src/                       # Next.js application source
├── worker/                    # OCR worker source code
├── drizzle.config.ts          # Database configuration
└── uploads/                   # Local upload directory (for testing)
    ├── input/
    └── output/
```

## 🔄 Workflow

### Document Processing Flow

1. **Upload** - User uploads PDF through Next.js web interface
2. **Queue** - File is stored in `input_folder` and job is queued in Redis
3. **Process** - Worker picks up job, performs OCR using Tesseract
4. **Store** - Processed file is saved to `output_folder`
5. **Notify** - Web application is notified and updates UI

### Development Workflow

1. **Code Changes** - Make changes to source code
2. **Rebuild** - Docker containers automatically rebuild with changes
3. **Test** - Test OCR workflow through web interface
4. **Debug** - Use container logs for debugging

## 🛠️ Common Commands

### Docker Management

```bash
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# View logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f web
docker-compose logs -f worker

# Execute commands in containers
docker-compose exec web npm run dev
docker-compose exec worker node worker/index.js
```

### Database Management

```bash
# Generate database schema
npm run db:generate

# Push schema to database
npm run db:push

# Reset database
npm run db:reset

# Open database studio
npm run db:studio
```

### Worker Management

```bash
# View worker status
docker-compose exec worker node -e "console.log('Worker status')"

# Restart worker
docker-compose restart worker

# Scale workers (for production)
docker-compose up -d --scale worker=3
```

## 🔍 Monitoring & Debugging

### Health Checks

All services include health checks:
- **Web**: Application health endpoint
- **Database**: PostgreSQL connection test
- **Redis**: Redis ping test
- **Worker**: Node.js process health

### Logs

```bash
# View all logs
docker-compose logs

# Follow specific service logs
docker-compose logs -f worker
docker-compose logs -f web

# View recent logs
docker-compose logs --tail=100 worker
```

### Performance Monitoring

- Use `ENABLE_METRICS=true` for performance tracking
- Monitor queue length with Redis CLI: `redis-cli llen "ocr-queue"`
- Check Docker resource usage: `docker stats`

## 🔒 Security Considerations

### Production Deployment

1. **Environment Variables**
   - Change all default passwords and secrets
   - Use strong authentication keys
   - Set `NODE_ENV=production`

2. **Network Security**
   - Don't expose database and Redis ports publicly
   - Use reverse proxy (nginx) for production
   - Implement proper CORS settings

3. **File Security**
   - Validate file uploads
   - Implement virus scanning
   - Set proper file permissions

### Volume Permissions

```bash
# Set proper ownership for shared volumes
sudo chown -R 1001:1001 ./uploads
chmod 755 ./uploads/input
chmod 755 ./uploads/output
```

## 🚨 Troubleshooting

### Common Issues

1. **Port Conflicts**
   ```bash
   # Check what's using ports
   lsof -i :3000
   lsof -i :5432
   lsof -i :6379
   ```

2. **Permission Issues**
   ```bash
   # Fix volume permissions
   sudo chown -R 1001:1001 ./uploads
   ```

3. **Memory Issues**
   ```bash
   # Increase Docker memory limit
   # Check Docker desktop settings
   ```

4. **OCR Worker Issues**
   ```bash
   # Check Tesseract installation
   docker-compose exec worker tesseract --version

   # Test OCR manually
   docker-compose exec worker node -e "
   const Tesseract = require('tesseract.js');
   // Test OCR functionality
   "
   ```

### Reset Environment

```bash
# Complete reset
docker-compose down -v
docker system prune -f
docker-compose up -d
```

## 📚 Additional Resources

- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [GitHub Codespaces Documentation](https://docs.github.com/en/codespaces)
- [Next.js Docker Deployment](https://nextjs.org/docs/advanced-features/using-docker)
- [BullMQ Documentation](https://docs.bullmq.io/)
- [Tesseract OCR Documentation](https://tesseract-ocr.github.io/)

## 🤝 Contributing

When contributing to this project:

1. Test changes in Docker environment
2. Update documentation as needed
3. Ensure all services work together
4. Test OCR workflow end-to-end