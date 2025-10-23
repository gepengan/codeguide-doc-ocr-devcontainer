import { NextRequest, NextResponse } from 'next/server';
import { readFile, readdir, stat } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

// Configuration
const config = {
  outputPath: process.env.OUTPUT_FOLDER_PATH || '/app/uploads/output',
};

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const filePath = searchParams.get('file');
    const listFiles = searchParams.get('list') === 'true';

    // If listing files
    if (listFiles) {
      return await listProcessedFiles();
    }

    // If serving specific file
    if (filePath) {
      return await serveFile(filePath);
    }

    return NextResponse.json(
      { error: 'Invalid request. Use ?list=true to list files or ?file=path to serve a file' },
      { status: 400 }
    );

  } catch (error) {
    console.error('OCR files error:', error);
    return NextResponse.json(
      { error: 'Failed to process file request' },
      { status: 500 }
    );
  }
}

async function listProcessedFiles() {
  try {
    if (!existsSync(config.outputPath)) {
      return NextResponse.json({
        files: [],
        message: 'Output directory does not exist yet'
      });
    }

    const files = await readdir(config.outputPath, { recursive: true });
    const fileList = [];

    for (const file of files) {
      const fullPath = join(config.outputPath, file);
      const stats = await stat(fullPath);

      if (stats.isFile()) {
        // Determine file type
        const extension = file.split('.').pop()?.toLowerCase();
        const fileType = getFileType(extension);

        fileList.push({
          name: file,
          path: file,
          size: stats.size,
          created: stats.birthtime.toISOString(),
          modified: stats.mtime.toISOString(),
          type: fileType,
          url: `/api/ocr/files?file=${encodeURIComponent(file)}`,
        });
      }
    }

    // Sort by modified date (newest first)
    fileList.sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime());

    return NextResponse.json({
      files: fileList,
      totalCount: fileList.length,
      outputPath: config.outputPath,
    });

  } catch (error) {
    console.error('Error listing files:', error);
    return NextResponse.json(
      { error: 'Failed to list files' },
      { status: 500 }
    );
  }
}

async function serveFile(filePath: string) {
  try {
    // Security: Validate file path to prevent directory traversal
    const normalizedPath = filePath.replace(/\.\./g, '').replace(/\\/g, '/');
    const fullPath = join(config.outputPath, normalizedPath);

    // Ensure file exists and is within the output directory
    if (!existsSync(fullPath) || !fullPath.startsWith(config.outputPath)) {
      return NextResponse.json(
        { error: 'File not found' },
        { status: 404 }
      );
    }

    const fileBuffer = await readFile(fullPath);
    const fileStats = await stat(fullPath);
    const extension = filePath.split('.').pop()?.toLowerCase();

    // Determine content type
    const contentType = getContentType(extension);

    // Create response with appropriate headers
    const response = new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': fileStats.size.toString(),
        'Cache-Control': 'public, max-age=3600', // Cache for 1 hour
        'Content-Disposition': `inline; filename="${encodeURIComponent(filePath.split('/').pop() || 'file')}"`,
      },
    });

    return response;

  } catch (error) {
    console.error('Error serving file:', error);
    return NextResponse.json(
      { error: 'Failed to serve file' },
      { status: 500 }
    );
  }
}

function getFileType(extension?: string): string {
  if (!extension) return 'unknown';

  const textTypes = ['txt', 'text'];
  const imageTypes = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff', 'webp'];
  const pdfTypes = ['pdf'];
  const jsonTypes = ['json'];

  if (textTypes.includes(extension)) return 'text';
  if (imageTypes.includes(extension)) return 'image';
  if (pdfTypes.includes(extension)) return 'pdf';
  if (jsonTypes.includes(extension)) return 'json';

  return 'unknown';
}

function getContentType(extension?: string): string {
  if (!extension) return 'application/octet-stream';

  const contentTypes: Record<string, string> = {
    'txt': 'text/plain; charset=utf-8',
    'text': 'text/plain; charset=utf-8',
    'json': 'application/json',
    'pdf': 'application/pdf',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'bmp': 'image/bmp',
    'tiff': 'image/tiff',
    'webp': 'image/webp',
  };

  return contentTypes[extension] || 'application/octet-stream';
}