// Logger utility for OCR worker
import winston from 'winston';
import 'winston-daily-rotate-file';

// Create logger configuration
const logFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Create transports
const transports = [
  // Console transport for development
  new winston.transports.Console({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    ),
  }),
];

// Add file transport for production
if (process.env.NODE_ENV === 'production') {
  transports.push(
    new winston.transports.DailyRotateFile({
      filename: process.env.WORKER_LOG_FILE_PATH || '/app/logs/worker-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '14d',
      format: logFormat,
    })
  );
}

// Create logger instance
export const logger = winston.createLogger({
  level: process.env.WORKER_LOG_LEVEL || 'info',
  format: logFormat,
  transports,
  exitOnError: false,
});

// Helper functions for structured logging
export const logJobStart = (jobId, fileName) => {
  logger.info('OCR job started', { jobId, fileName, timestamp: new Date().toISOString() });
};

export const logJobProgress = (jobId, progress, message) => {
  logger.info('OCR job progress', { jobId, progress, message });
};

export const logJobComplete = (jobId, result) => {
  logger.info('OCR job completed', {
    jobId,
    outputFiles: result.outputFiles,
    processingTime: result.processingTime,
    timestamp: new Date().toISOString()
  });
};

export const logJobError = (jobId, error, context = {}) => {
  logger.error('OCR job failed', {
    jobId,
    error: error.message,
    stack: error.stack,
    context,
    timestamp: new Date().toISOString()
  });
};

export const logSystemInfo = (message, meta = {}) => {
  logger.info(message, { ...meta, service: 'ocr-worker' });
};