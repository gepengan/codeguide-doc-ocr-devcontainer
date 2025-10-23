import { NextRequest, NextResponse } from 'next/server';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

// Redis connection
const redisConnection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

// Create OCR processing queue
const ocrQueue = new Queue('ocr-processing-queue', {
  connection: redisConnection,
});

// Configuration
const config = {
  inputPath: process.env.INPUT_FOLDER_PATH || '/app/uploads/input',
  maxFileSize: parseInt(process.env.MAX_FILE_SIZE_MB || '50') * 1024 * 1024,
  allowedTypes: (process.env.ALLOWED_FILE_TYPES || 'pdf,jpg,jpeg,png,tiff,bmp').split(','),
};

export async function POST(request: NextRequest) {
  try {
    // Parse form data
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const options = JSON.parse(formData.get('options') as string || '{}');

    // Validate file
    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    // Check file size
    if (file.size > config.maxFileSize) {
      return NextResponse.json(
        { error: `File too large. Maximum size: ${config.maxFileSize / 1024 / 1024}MB` },
        { status: 400 }
      );
    }

    // Check file type
    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    if (!fileExtension || !config.allowedTypes.includes(fileExtension)) {
      return NextResponse.json(
        { error: `File type not allowed. Allowed types: ${config.allowedTypes.join(', ')}` },
        { status: 400 }
      );
    }

    // Create input directory if it doesn't exist
    if (!existsSync(config.inputPath)) {
      await mkdir(config.inputPath, { recursive: true });
    }

    // Generate unique filename
    const timestamp = Date.now();
    const uniqueId = Math.random().toString(36).substring(2, 8);
    const fileName = `${timestamp}_${uniqueId}.${fileExtension}`;
    const filePath = join(config.inputPath, fileName);

    // Save file to input folder
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    await writeFile(filePath, buffer);

    // Add job to OCR queue
    const job = await ocrQueue.add('process-ocr', {
      filePath: fileName,
      fileName: file.name,
      originalName: file.name,
      size: file.size,
      type: file.type,
      uploadedAt: new Date().toISOString(),
      options: {
        language: options.language || 'eng',
        ...options
      }
    }, {
      // Job options
      attempts: parseInt(process.env.QUEUE_MAX_ATTEMPTS || '3'),
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      removeOnComplete: parseInt(process.env.QUEUE_REMOVE_ON_COMPLETE || '10'),
      removeOnFail: parseInt(process.env.QUEUE_REMOVE_ON_FAIL || '5'),
    });

    console.log(`OCR job queued: ${job.id} for file: ${file.name}`);

    return NextResponse.json({
      success: true,
      jobId: job.id,
      fileName: file.name,
      uploadedFile: fileName,
      message: 'File uploaded and queued for OCR processing',
      queuePosition: await ocrQueue.getWaiting().then(jobs => jobs.findIndex(j => j.id === job.id) + 1),
    });

  } catch (error) {
    console.error('OCR upload error:', error);
    return NextResponse.json(
      { error: 'Failed to process file upload' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    // Get queue status
    const [waiting, active, completed, failed] = await Promise.all([
      ocrQueue.getWaiting(),
      ocrQueue.getActive(),
      ocrQueue.getCompleted(),
      ocrQueue.getFailed(),
    ]);

    return NextResponse.json({
      status: 'OCR Queue Status',
      waiting: waiting.length,
      active: active.length,
      completed: completed.length,
      failed: failed.length,
      total: waiting.length + active.length + completed.length + failed.length,
    });

  } catch (error) {
    console.error('OCR queue status error:', error);
    return NextResponse.json(
      { error: 'Failed to get queue status' },
      { status: 500 }
    );
  }
}