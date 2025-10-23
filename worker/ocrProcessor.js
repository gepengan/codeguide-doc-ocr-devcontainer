// OCR Processing Module
// Handles the core OCR processing logic

import fs from 'fs/promises';
import path from 'path';
import Tesseract from 'tesseract.js';
import { createWorker } from 'tesseract.js';
import sharp from 'sharp';
import { logger, logJobStart, logJobProgress, logJobComplete, logJobError } from './utils/logger.js';

// Supported file types
const SUPPORTED_IMAGE_TYPES = ['.jpg', '.jpeg', '.png', '.tiff', '.bmp', '.webp'];
const SUPPORTED_PDF_TYPE = '.pdf';

/**
 * Process an OCR job from BullMQ
 * @param {Object} job - BullMQ job object
 * @param {Object} config - Worker configuration
 * @returns {Promise<Object>} - Processing result
 */
export async function processOCRJob(job, config) {
  const { filePath, fileName, options = {} } = job.data;
  const jobId = job.id;

  logJobStart(jobId, fileName);

  try {
    // Validate input file exists
    const fullPath = path.join(config.inputPath, filePath);
    await validateInputFile(fullPath);

    // Create output directory if it doesn't exist
    const outputDir = path.join(config.outputPath, path.dirname(filePath));
    await fs.mkdir(outputDir, { recursive: true });

    // Get file extension
    const fileExt = path.extname(fileName).toLowerCase();

    // Process based on file type
    let result;
    if (fileExt === SUPPORTED_PDF_TYPE) {
      result = await processPDF(fullPath, outputDir, fileName, jobId, options);
    } else if (SUPPORTED_IMAGE_TYPES.includes(fileExt)) {
      result = await processImage(fullPath, outputDir, fileName, jobId, options);
    } else {
      throw new Error(`Unsupported file type: ${fileExt}`);
    }

    // Update job progress
    await job.updateProgress(100);

    // Return processing result
    const processingResult = {
      jobId,
      originalFile: fileName,
      outputFiles: result.outputFiles,
      extractedText: result.extractedText,
      metadata: result.metadata,
      processingTime: result.processingTime,
      timestamp: new Date().toISOString(),
    };

    logJobComplete(jobId, processingResult);
    return processingResult;

  } catch (error) {
    logJobError(jobId, error, { fileName, filePath });
    throw error;
  }
}

/**
 * Validate that the input file exists and is accessible
 */
async function validateInputFile(filePath) {
  try {
    const stats = await fs.stat(filePath);
    if (!stats.isFile()) {
      throw new Error(`Path is not a file: ${filePath}`);
    }

    // Check file size (warn if too large)
    const maxSize = parseInt(process.env.MAX_FILE_SIZE_MB) * 1024 * 1024;
    if (stats.size > maxSize) {
      throw new Error(`File too large: ${stats.size} bytes (max: ${maxSize} bytes)`);
    }

    return true;
  } catch (error) {
    throw new Error(`Invalid input file: ${error.message}`);
  }
}

/**
 * Process a PDF file using Tesseract OCR
 */
async function processPDF(pdfPath, outputDir, fileName, jobId, options) {
  logJobProgress(jobId, 10, 'Starting PDF processing');

  const startTime = Date.now();
  const outputFiles = [];
  let extractedText = '';

  try {
    // For PDF processing, we'll use a simple approach
    // In a production environment, you might want to use pdf-poppler or similar

    logJobProgress(jobId, 20, 'Converting PDF to images');

    // Note: This is a simplified implementation
    // For production, you should use a proper PDF to image conversion library
    const images = await convertPDFToImages(pdfPath, outputDir, fileName);

    logJobProgress(jobId, 40, `Processing ${images.length} pages with OCR`);

    // Process each image with OCR
    for (let i = 0; i < images.length; i++) {
      const imagePath = images[i];
      const pageText = await performOCR(imagePath, {
        language: options.language || 'eng',
        ...options
      });

      extractedText += `\n\n--- Page ${i + 1} ---\n\n${pageText}`;

      // Save extracted text to file
      const textFileName = `${path.basename(fileName, '.pdf')}_page_${i + 1}.txt`;
      const textFilePath = path.join(outputDir, textFileName);
      await fs.writeFile(textFilePath, pageText, 'utf8');
      outputFiles.push(textFilePath);

      logJobProgress(jobId, 40 + (50 * (i + 1) / images.length), `Processed page ${i + 1}/${images.length}`);
    }

    // Save combined text file
    const combinedTextFileName = `${path.basename(fileName, '.pdf')}_combined.txt`;
    const combinedTextFilePath = path.join(outputDir, combinedTextFileName);
    await fs.writeFile(combinedTextFilePath, extractedText, 'utf8');
    outputFiles.push(combinedTextFilePath);

    const processingTime = Date.now() - startTime;

    return {
      outputFiles,
      extractedText,
      metadata: {
        totalPages: images.length,
        processingTime,
        language: options.language || 'eng'
      }
    };

  } catch (error) {
    throw new Error(`PDF processing failed: ${error.message}`);
  }
}

/**
 * Process an image file using Tesseract OCR
 */
async function processImage(imagePath, outputDir, fileName, jobId, options) {
  logJobProgress(jobId, 10, 'Starting image processing');

  const startTime = Date.now();

  try {
    // Preprocess image for better OCR results
    const preprocessedPath = await preprocessImage(imagePath, outputDir, fileName);
    logJobProgress(jobId, 30, 'Image preprocessed for OCR');

    // Perform OCR
    logJobProgress(jobId, 50, 'Extracting text with OCR');
    const extractedText = await performOCR(preprocessedPath, {
      language: options.language || 'eng',
      ...options
    });

    logJobProgress(jobId, 80, 'Text extraction complete');

    // Save extracted text
    const baseName = path.basename(fileName, path.extname(fileName));
    const textFileName = `${baseName}.txt`;
    const textFilePath = path.join(outputDir, textFileName);
    await fs.writeFile(textFilePath, extractedText, 'utf8');

    // Create metadata file
    const metadata = {
      originalFile: fileName,
      processedAt: new Date().toISOString(),
      language: options.language || 'eng',
      processingTime: Date.now() - startTime,
      extractedTextLength: extractedText.length
    };

    const metadataFileName = `${baseName}_metadata.json`;
    const metadataFilePath = path.join(outputDir, metadataFileName);
    await fs.writeFile(metadataFilePath, JSON.stringify(metadata, null, 2), 'utf8');

    logJobProgress(jobId, 100, 'Image processing complete');

    return {
      outputFiles: [textFilePath, metadataFilePath],
      extractedText,
      metadata
    };

  } catch (error) {
    throw new Error(`Image processing failed: ${error.message}`);
  }
}

/**
 * Preprocess image for better OCR results
 */
async function preprocessImage(imagePath, outputDir, fileName) {
  try {
    const baseName = path.basename(fileName, path.extname(fileName));
    const preprocessedPath = path.join(outputDir, `${baseName}_preprocessed.png`);

    await sharp(imagePath)
      .grayscale() // Convert to grayscale
      .normalize() // Normalize contrast
      .sharpen({ sigma: 1, flat: 1, jagged: 2 }) // Sharpen image
      .resize(null, 2000, {
        withoutEnlargement: true,
        fit: 'inside'
      }) // Resize if too large
      .png({ compressionLevel: 9 })
      .toFile(preprocessedPath);

    return preprocessedPath;
  } catch (error) {
    logger.warn(`Image preprocessing failed, using original: ${error.message}`);
    return imagePath; // Fall back to original image
  }
}

/**
 * Perform OCR on an image using Tesseract.js
 */
async function performOCR(imagePath, options = {}) {
  try {
    const worker = await createWorker(options.language || 'eng');

    const { data: { text, confidence } } = await worker.recognize(imagePath, {
      ...options,
      // Additional Tesseract options can be added here
    });

    await worker.terminate();

    // Log confidence level for monitoring
    if (confidence < 60) {
      logger.warn(`Low OCR confidence detected: ${confidence}% for ${imagePath}`);
    }

    return text;
  } catch (error) {
    throw new Error(`OCR processing failed: ${error.message}`);
  }
}

/**
 * Convert PDF to images (simplified implementation)
 * In production, use a proper library like pdf-poppler or pdf2pic
 */
async function convertPDFToImages(pdfPath, outputDir, fileName) {
  // This is a placeholder implementation
  // For production, you should use a proper PDF to image conversion library

  logger.warn('PDF to image conversion not fully implemented. Using placeholder.');

  // For now, return an empty array
  // In a real implementation, this would:
  // 1. Convert each page of the PDF to an image
  // 2. Save images to outputDir
  // 3. Return array of image paths

  return [];
}

/**
 * Clean up temporary files
 */
export async function cleanupTemporaryFiles(outputDir, maxAge = 24 * 60 * 60 * 1000) {
  try {
    const files = await fs.readdir(outputDir);
    const now = Date.now();

    for (const file of files) {
      const filePath = path.join(outputDir, file);
      const stats = await fs.stat(filePath);

      if (now - stats.mtime.getTime() > maxAge) {
        await fs.unlink(filePath);
        logger.info(`Cleaned up old temporary file: ${file}`);
      }
    }
  } catch (error) {
    logger.error(`Cleanup failed: ${error.message}`);
  }
}