import { NextRequest, NextResponse } from 'next/server';
import { Job, Queue, Worker } from 'bullmq';
import Redis from 'ioredis';

// Redis connection
const redisConnection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

// Create OCR processing queue
const ocrQueue = new Queue('ocr-processing-queue', {
  connection: redisConnection,
});

// Create worker for job status
const ocrWorker = new Worker('ocr-processing-queue', null, {
  connection: redisConnection,
});

export async function GET(
  request: NextRequest,
  { params }: { params: { jobId: string } }
) {
  try {
    const { jobId } = params;

    if (!jobId) {
      return NextResponse.json(
        { error: 'Job ID is required' },
        { status: 400 }
      );
    }

    // Get job from queue
    const job = await Job.fromId(ocrQueue, jobId);

    if (!job) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    // Get job details
    const jobData = {
      id: job.id,
      name: job.name,
      data: job.data,
      progress: job.progress,
      processedOn: job.processedOn,
      finishedOn: job.finishedOn,
      failedReason: job.failedReason,
      returnvalue: job.returnvalue,
      stacktrace: job.stacktrace,
      opts: job.opts,
    };

    // Determine job status
    let status = 'unknown';
    if (await job.isActive()) {
      status = 'active';
    } else if (await job.isWaiting()) {
      status = 'waiting';
    } else if (await job.isDelayed()) {
      status = 'delayed';
    } else if (await job.isCompleted()) {
      status = 'completed';
    } else if (await job.isFailed()) {
      status = 'failed';
    }

    // Calculate estimated time remaining (rough estimate)
    let estimatedTimeRemaining = null;
    if (status === 'active' && job.progress) {
      const elapsedTime = Date.now() - (job.processedOn || Date.now());
      const estimatedTotalTime = elapsedTime / (job.progress / 100);
      estimatedTimeRemaining = Math.max(0, estimatedTotalTime - elapsedTime);
    }

    return NextResponse.json({
      ...jobData,
      status,
      estimatedTimeRemaining,
      queuePosition: status === 'waiting' ? await getQueuePosition(jobId) : null,
    });

  } catch (error) {
    console.error('OCR job status error:', error);
    return NextResponse.json(
      { error: 'Failed to get job status' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { jobId: string } }
) {
  try {
    const { jobId } = params;

    if (!jobId) {
      return NextResponse.json(
        { error: 'Job ID is required' },
        { status: 400 }
      );
    }

    // Get job from queue
    const job = await Job.fromId(ocrQueue, jobId);

    if (!job) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    // Remove job from queue
    await job.remove();

    console.log(`OCR job removed: ${jobId}`);

    return NextResponse.json({
      success: true,
      message: 'Job removed successfully',
      jobId,
    });

  } catch (error) {
    console.error('OCR job removal error:', error);
    return NextResponse.json(
      { error: 'Failed to remove job' },
      { status: 500 }
    );
  }
}

async function getQueuePosition(jobId: string): Promise<number | null> {
  try {
    const waitingJobs = await ocrQueue.getWaiting();
    const position = waitingJobs.findIndex(job => job.id === jobId);
    return position >= 0 ? position + 1 : null;
  } catch (error) {
    console.error('Error getting queue position:', error);
    return null;
  }
}