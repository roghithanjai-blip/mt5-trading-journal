/**
 * Screenshot Compression Utility
 * 
 * Client-side image compression for trade screenshots.
 * Handles JPEG, PNG, and WebP input with WebP output.
 * 
 * Configuration:
 * - Max dimension: 1920px (longest side)
 * - Initial quality: 85%
 * - Target size: 500-750 KB
 * - Max output size: 1.5 MB
 * - Preferred output: WebP
 */

export interface CompressionOptions {
  maxDimension?: number;
  initialQuality?: number;
  targetSizeKB?: { min: number; max: number };
  maxOutputSizeKB?: number;
  outputFormat?: 'webp' | 'jpeg' | 'png';
  preserveReadability?: boolean;
}

export interface CompressionResult {
  blob: Blob;
  originalSize: number;
  compressedSize: number;
  originalWidth: number;
  originalHeight: number;
  compressedWidth: number;
  compressedHeight: number;
  format: string;
  quality: number;
  compressedRatio: number;
}

export interface CompressionError {
  code: 'UNSUPPORTED_FORMAT' | 'CORRUPT_IMAGE' | 'TOO_LARGE' | 'PROCESSING_FAILED' | 'READABILITY_LOST';
  message: string;
  originalSize?: number;
}

const DEFAULT_OPTIONS: Required<CompressionOptions> = {
  maxDimension: 1920,
  initialQuality: 0.85,
  targetSizeKB: { min: 500, max: 750 },
  maxOutputSizeKB: 1536, // 1.5 MB
  outputFormat: 'webp',
  preserveReadability: true,
};

const SUPPORTED_INPUT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_INPUT_SIZE = 50 * 1024 * 1024; // 50 MB

/**
 * Validates if a file is a supported image type
 */
export function validateImageFile(file: File): CompressionError | null {
  if (!SUPPORTED_INPUT_TYPES.includes(file.type)) {
    return {
      code: 'UNSUPPORTED_FORMAT',
      message: `Unsupported file format: ${file.type}. Supported formats: JPEG, PNG, WebP.`,
    };
  }
  
  if (file.size > MAX_INPUT_SIZE) {
    return {
      code: 'TOO_LARGE',
      message: `File size (${formatBytes(file.size)}) exceeds maximum allowed size (${formatBytes(MAX_INPUT_SIZE)}).`,
      originalSize: file.size,
    };
  }
  
  return null;
}

/**
 * Formats bytes to human readable string
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Loads an image from a File or Blob and returns an HTMLImageElement
 */
function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image - possibly corrupt'));
    };
    
    img.src = url;
  });
}

/**
 * Calculates new dimensions preserving aspect ratio
 */
function calculateDimensions(
  originalWidth: number,
  originalHeight: number,
  maxDimension: number
): { width: number; height: number } {
  if (originalWidth <= maxDimension && originalHeight <= maxDimension) {
    return { width: originalWidth, height: originalHeight };
  }
  
  const ratio = Math.min(maxDimension / originalWidth, maxDimension / originalHeight);
  return {
    width: Math.round(originalWidth * ratio),
    height: Math.round(originalHeight * ratio),
  };
}

/**
 * Checks if image compression would make text unreadable
 * Heuristic: if quality drops below 0.3 and image has small dimensions, readability may be compromised
 */
function checkReadability(
  width: number,
  height: number,
  quality: number,
  originalWidth: number,
  originalHeight: number
): boolean {
  // If we've downscaled significantly and quality is very low, readability may suffer
  const scaleFactor = (width * height) / (originalWidth * originalHeight);
  if (scaleFactor < 0.25 && quality < 0.3) {
    return false;
  }
  // If absolute dimensions become too small for chart text
  if (width < 400 || height < 300) {
    return false;
  }
  return true;
}

/**
 * Compresses an image file with configurable options
 */
export async function compressScreenshot(
  file: File,
  options: CompressionOptions = {}
): Promise<{ result: CompressionResult } | { error: CompressionError }> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  // Validate input
  const validationError = validateImageFile(file);
  if (validationError) {
    return { error: validationError };
  }
  
  try {
    // Load the original image
    const originalImage = await loadImage(file);
    const originalWidth = originalImage.naturalWidth;
    const originalHeight = originalImage.naturalHeight;
    const originalSize = file.size;
    
    // Calculate target dimensions
    const { width, height } = calculateDimensions(
      originalWidth,
      originalHeight,
      opts.maxDimension
    );
    
    // Create canvas for compression
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    if (!ctx) {
      return { error: { code: 'PROCESSING_FAILED', message: 'Could not create canvas context' } };
    }
    
    canvas.width = width;
    canvas.height = height;
    
    // Draw image with high quality scaling
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(originalImage, 0, 0, width, height);
    
    // Try compression with quality adjustment to hit target size
    let quality = opts.initialQuality;
    let compressedBlob: Blob;
    let attempts = 0;
    const maxAttempts = 10;
    
    do {
      compressedBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Canvas toBlob failed'));
          },
          `image/${opts.outputFormat}`,
          quality
        );
      });
      
      const compressedSize = compressedBlob.size;
      const compressedSizeKB = compressedSize / 1024;
      
      // Check if we're within target range or at max quality
      if (
        (compressedSizeKB >= opts.targetSizeKB.min && compressedSizeKB <= opts.targetSizeKB.max) ||
        quality >= 0.95 ||
        compressedSizeKB < opts.targetSizeKB.min
      ) {
        break;
      }
      
      // Adjust quality based on size
      if (compressedSizeKB > opts.targetSizeKB.max) {
        quality = Math.max(0.1, quality - 0.05);
      } else if (compressedSizeKB < opts.targetSizeKB.min) {
        quality = Math.min(0.95, quality + 0.05);
      }
      
      attempts++;
    } while (attempts < maxAttempts);
    
    // Check max output size constraint
    if (compressedBlob.size > opts.maxOutputSizeKB * 1024) {
      // Try one more time with lower quality
      quality = Math.max(0.1, quality - 0.15);
      compressedBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Canvas toBlob failed'));
          },
          `image/${opts.outputFormat}`,
          quality
        );
      });
      
      if (compressedBlob.size > opts.maxOutputSizeKB * 1024) {
        return { 
          error: { 
            code: 'TOO_LARGE', 
            message: `Compressed image (${formatBytes(compressedBlob.size)}) exceeds maximum allowed size (${formatBytes(opts.maxOutputSizeKB * 1024)}). Try a smaller image.`,
            originalSize: compressedBlob.size,
          } 
        };
      }
    }
    
    // Readability check
    if (opts.preserveReadability) {
      const readable = checkReadability(
        width, height, quality,
        originalWidth, originalHeight
      );
      
      if (!readable) {
        // If readability would be lost, try with higher quality
        const highQualityBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (blob) => {
              if (blob) resolve(blob);
              else reject(new Error('Canvas toBlob failed'));
            },
            `image/${opts.outputFormat}`,
            Math.min(0.9, quality + 0.15)
          );
        });
        
        if (highQualityBlob.size <= opts.maxOutputSizeKB * 1024) {
          return {
            result: {
              blob: highQualityBlob,
              originalSize,
              compressedSize: highQualityBlob.size,
              originalWidth,
              originalHeight,
              compressedWidth: width,
              compressedHeight: height,
              format: opts.outputFormat,
              quality: Math.min(0.9, quality + 0.15),
              compressedRatio: highQualityBlob.size / originalSize,
            }
          };
        }
        // If even high quality exceeds max size, return error
        return {
          error: {
            code: 'READABILITY_LOST',
            message: 'Image compression would make text/charts unreadable. Please upload a smaller image or one with less detail.',
            originalSize,
          }
        };
      }
    }
    
    return {
      result: {
        blob: compressedBlob,
        originalSize,
        compressedSize: compressedBlob.size,
        originalWidth,
        originalHeight,
        compressedWidth: width,
        compressedHeight: height,
        format: opts.outputFormat,
        quality,
        compressedRatio: compressedBlob.size / originalSize,
      }
    };
    
  } catch (error) {
    return {
      error: {
        code: 'PROCESSING_FAILED',
        message: error instanceof Error ? error.message : 'Unknown compression error',
      }
    };
  }
}

/**
 * Creates a preview URL for a compressed image blob
 */
export function createPreviewUrl(blob: Blob): string {
  return URL.createObjectURL(blob);
}

/**
 * Revokes a preview URL to prevent memory leaks
 */
export function revokePreviewUrl(url: string): void {
  URL.revokeObjectURL(url);
}

/**
 * Reads an image from clipboard
 */
export async function readImageFromClipboard(): Promise<File | null> {
  try {
    const clipboardItems = await navigator.clipboard.read();
    
    for (const item of clipboardItems) {
      if (item.types.includes('image/png')) {
        const blob = await item.getType('image/png');
        return new File([blob], 'clipboard-image.png', { type: 'image/png' });
      }
      if (item.types.includes('image/jpeg')) {
        const blob = await item.getType('image/jpeg');
        return new File([blob], 'clipboard-image.jpg', { type: 'image/jpeg' });
      }
      if (item.types.includes('image/webp')) {
        const blob = await item.getType('image/webp');
        return new File([blob], 'clipboard-image.webp', { type: 'image/webp' });
      }
    }
    
    return null;
  } catch (error) {
    // Clipboard API not available or no image in clipboard
    return null;
  }
}

/**
 * Checks if clipboard image reading is supported
 */
export function isClipboardImageSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.read === 'function'
  );
}

/**
 * Converts a compressed blob to a data URL for form submission or preview
 */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Creates a File object from a compressed blob
 */
export function createFileFromBlob(blob: Blob, originalName: string): File {
  const extension = blob.type.split('/')[1] || 'webp';
  const baseName = originalName.replace(/\.[^/.]+$/, '');
  return new File([blob], `${baseName}.${extension}`, { type: blob.type });
}