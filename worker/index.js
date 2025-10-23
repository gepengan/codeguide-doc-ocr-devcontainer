// OCR Worker Service
// Main entry point for the OCR processing worker

import { Worker } from 'bullmq';
import Redis from 'ioredis';
import dotenv from 'dotenv';
import { processOCRJob } from './ocrProcessor.js';
import { logger } from './utils/logger.js';

// Load environment variables
dotenv.config();

// Configuration
const config = {
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  concurrency: parseInt(process.env.QUEUE_CONCURRENCY) || 2,
  maxAttempts: parseInt(process.env.QUEUE_MAX_ATTEMPTS) || 3,
  inputPath: process.env.INPUT_FOLDER_PATH || '/app/uploads/input',
  outputPath: process.env.OUTPUT_FOLDER_PATH || '/app/uploads/output',
};

// Create Redis connection
const redisConnection = new Redis(config.redisUrl, {
  maxRetriesPerRequest: 3,
  retryDelayOnFailover: 100,
});

// Create OCR worker
const ocrWorker = new Worker(
  'ocr-processing-queue',
  async (job) => {
    const { id, name, data } = job;
    logger.info(`Processing OCR job ${id}: ${name}`, { data });

    try {
      const result = await processOCRJob(job, config);
      logger.info(`OCR job ${id} completed successfully`, { result });
      return result;
    } catch (error) {
      logger.error(`OCR job ${id} failed`, { error: error.message, stack: error.stack });
      throw error;
    }
  },
  {
    connection: redisConnection,
    concurrency: config.concurrency,
    maxAttempts: config.maxAttempts,
    removeOnComplete: parseInt(process.env.QUEUE_REMOVE_ON_COMPLETE) || 10,
    removeOnFail: parseInt(process.env.QUEUE_REMOVE_ON_FAIL) || 5,
  }
);

// Worker event handlers
ocrWorker.on('completed', (job, result) => {
  logger.info(`Job ${job.id} completed`, { result });
});

ocrWorker.on('failed', (job, err) => {
  logger.error(`Job ${job.id} failed`, { error: err.message, jobData: job.data });
});

ocrWorker.on('error', (err) => {
  logger.error('Worker error', { error: err.message });
});

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Shutting down OCR worker...');
  await ocrWorker.close();
  await redisConnection.quit();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('Shutting down OCR worker...');
  await ocrWorker.close();
  await redisConnection.quit();
  process.exit(0);
});

// Start worker
logger.info('OCR Worker started', { config });

export { ocrWorker, redisConnection };