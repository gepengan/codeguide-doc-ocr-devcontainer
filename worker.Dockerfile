# Use Node.js 18 slim base image for smaller size
FROM node:18-slim AS base

# Install system dependencies for OCR processing
RUN apt-get update && apt-get install -y \
    tesseract-ocr \
    tesseract-ocr-eng \
    tesseract-ocr-ind \
    # Additional language packs can be added here
    # tesseract-ocr-jpn \
    # tesseract-kor \
    libpoppler-cpp-dev \
    libjpeg-dev \
    libpng-dev \
    libtiff-dev \
    && rm -rf /var/lib/apt/lists/* \
    && apt-get clean

# Set working directory
WORKDIR /app

# Create non-root user for security
RUN groupadd -r ocrworker && useradd -r -g ocrworker ocrworker

# Copy package files first to leverage Docker layer caching
COPY package.json package-lock.json* ./

# Install Node.js dependencies
RUN npm ci --only=production && npm cache clean --force

# Create necessary directories for file processing
RUN mkdir -p /app/uploads/input /app/uploads/output /app/logs

# Set proper permissions for the directories
RUN chown -R ocrworker:ocrworker /app

# Copy worker source code
COPY --chown=ocrworker:ocrworker ./src ./src
COPY --chown=ocrworker:ocrworker ./worker ./worker
COPY --chown=ocrworker:ocrworker ./drizzle.config.ts ./drizzle.config.ts
COPY --chown=ocrworker:ocrworker .env.example .env

# Switch to non-root user
USER ocrworker

# Expose health check endpoint (if implemented)
EXPOSE 3001

# Set environment variables
ENV NODE_ENV=production
ENV INPUT_FOLDER_PATH=/app/uploads/input
ENV OUTPUT_FOLDER_PATH=/app/uploads/output

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD node -e "console.log('Worker health check')" || exit 1

# Command to start the OCR worker
CMD ["node", "worker/index.js"]