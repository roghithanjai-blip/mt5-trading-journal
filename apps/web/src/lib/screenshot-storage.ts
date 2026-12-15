import { compressScreenshot } from '@/lib/screenshot-compression';

/**
 * Screenshot Storage Abstraction
 * 
 * Provides a unified interface for screenshot storage across Supabase + Cloudflare R2.
 * 
 * Architecture:
 * - Supabase: PostgreSQL metadata (trade records, user associations, timestamps)
 * - Cloudflare R2: Private object storage for compressed image blobs
 * 
 * For this task: mock/local implementation only (no real cloud credentials).
 */

export interface ScreenshotMetadata {
  id: string;
  tradeId: string;
  tenantId: string;
  originalFilename: string;
  compressedFilename: string;
  format: 'jpeg' | 'png' | 'webp';
  sizeBytes: number;
  width: number;
  height: number;
  quality: number;
  compressionRatio: number;
  s3Key: string; // R2 object key
  previewUrl?: string; // Supabase storage public URL or R2 presigned URL
  createdAt: Date;
  updatedAt: Date;
}

export interface StorageWriteOptions {
  /** Optional custom filename (without extension) */
  filename?: string;
  /** Override the default format */
  format?: 'jpeg' | 'png' | 'webp';
  /** Compression quality 0-1 */
  quality?: number;
  /** Target width in pixels (original if not specified) */
  width?: number;
  /** Target height in pixels (original if not specified) */
  height?: number;
}

export interface StorageReadOptions {
  /** Filter by tradeId */
  tradeId?: string;
  /** Filter by tenantId */
  tenantId?: string;
  /** Limit results */
  limit?: number;
  /** Offset for pagination */
  offset?: number;
}

export interface StorageDeleteOptions {
  /** Delete by screenshot ID */
  screenshotId: string;
  /** Also delete from metadata (Supabase) */
  deleteMetadata: boolean;
}

export interface StorageResult<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
}

/**
 * Storage interface - defines the contract for screenshot persistence
 */
export interface ScreenshotStorage {
  /** Upload a compressed screenshot blob and return metadata */
  write(
    tradeId: string,
    tenantId: string,
    blob: Blob,
    options?: StorageWriteOptions
  ): Promise<StorageResult<ScreenshotMetadata>>;

  /** Get screenshot metadata by trade ID */
  read(tradeId: string): Promise<StorageResult<ScreenshotMetadata>>;

  /** Get multiple screenshots with pagination */
  list(options: StorageReadOptions): Promise<StorageResult<ScreenshotMetadata[]>>;

  /** Update screenshot metadata */
  update(
    screenshotId: string,
    updates: Partial<ScreenshotMetadata>
  ): Promise<StorageResult<ScreenshotMetadata>>;

  /** Delete a screenshot */
  delete(options: StorageDeleteOptions): Promise<StorageResult<void>>;

  /** Get a preview/download URL for a screenshot */
  getUrl(screenshotId: string, options?: { preview: boolean }): Promise<StorageResult<string>>;
}

/**
 * Mock implementation for demonstration purposes
 * 
 * This mock simulates the behavior of Supabase + R2 integration without
 * actually connecting to any cloud services. It's suitable for:
 * - Development and testing
 * - UI preview functionality
 * - Form integration demos
 * 
 * Real implementation would:
 * - Use Supabase SDK for PostgreSQL metadata operations
 * - Use Cloudflare R2 SDK (with signed URLs) for blob storage
 * - Implement proper tenant authorization and ACLs
 */
export class MockScreenshotStorage implements ScreenshotStorage {
  private mockMetadata: Map<string, ScreenshotMetadata> = new Map();
  private mockIdCounter = 1000;

  constructor() {
    // Initialize with some sample data if needed
  }

  /**
   * Upload a compressed screenshot blob and return metadata
   */
  async write(
    tradeId: string,
    tenantId: string,
    blob: Blob,
    options: StorageWriteOptions = {}
  ): Promise<StorageResult<ScreenshotMetadata>> {
    const {
      filename = `trade-${tradeId}-screenshot`,
      format = 'webp' as const,
      quality = 0.85,
    } = options;

    // Generate a unique ID for the screenshot
    const id = `scr_${String(this.mockIdCounter++).padStart(4, '0')}`;
    
    // Generate an R2-style key (private, no credentials exposed)
    const s3Key = `${tenantId}/${tradeId}/${id}.${format}`;

    // Create metadata
    const metadata: ScreenshotMetadata = {
      id,
      tradeId,
      tenantId,
      originalFilename: options.filename || `screenshot_${Date.now()}.webp`,
      compressedFilename: `${filename}.${format}`,
      format,
      sizeBytes: blob.size,
      width: options.width || 0,
      height: options.height || 0,
      quality,
      compressionRatio: 1, // Will be calculated based on original
      s3Key,
      previewUrl: this.generatePreviewUrl(s3Key, format),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Store in mock metadata
    this.mockMetadata.set(id, metadata);

    return {
      success: true,
      data: metadata,
    };
  }

  /**
   * Get screenshot metadata by trade ID
   */
  async read(tradeId: string): Promise<StorageResult<ScreenshotMetadata>> {
    // Find first matching screenshot for this trade
    for (const [id, metadata] of this.mockMetadata) {
      if (metadata.tradeId === tradeId) {
        return {
          success: true,
          data: metadata,
        };
      }
    }

    return {
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: `No screenshot found for trade ID: ${tradeId}`,
        retryable: false,
      },
    };
  }

  /**
   * Get multiple screenshots with pagination
   */
  async list(options: StorageReadOptions = {}): Promise<StorageResult<ScreenshotMetadata[]>> {
    const { tradeId, tenantId, limit = 50, offset = 0 } = options;

    let results = Array.from(this.mockMetadata.values());

    // Filter by tradeId if provided
    if (tradeId) {
      results = results.filter((m) => m.tradeId === tradeId);
    }

    // Filter by tenantId if provided
    if (tenantId) {
      results = results.filter((m) => m.tenantId === tenantId);
    }

    // Apply pagination
    results = results.slice(offset, offset + limit);

    return {
      success: true,
      data: results,
    };
  }

  /**
   * Update screenshot metadata
   */
  async update(
    screenshotId: string,
    updates: Partial<ScreenshotMetadata>
  ): Promise<StorageResult<ScreenshotMetadata>> {
    const existing = this.mockMetadata.get(screenshotId);
    
    if (!existing) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: `Screenshot with ID ${screenshotId} not found`,
          retryable: false,
        },
      };
    }

    const updated = {
      ...existing,
      ...updates,
      updatedAt: new Date(),
    };

    this.mockMetadata.set(screenshotId, updated);

    return {
      success: true,
      data: updated,
    };
  }

  /**
   * Delete a screenshot
   */
  async delete(options: StorageDeleteOptions): Promise<StorageResult<void>> {
    const { screenshotId, deleteMetadata } = options;

    if (deleteMetadata) {
      this.mockMetadata.delete(screenshotId);
    }

    return {
      success: true,
      data: undefined,
    };
  }

  /**
   * Get a preview/download URL for a screenshot
   */
  async getUrl(screenshotId: string, options: { preview: boolean } = { preview: true }): Promise<StorageResult<string>> {
    const metadata = this.mockMetadata.get(screenshotId);

    if (!metadata) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: `Screenshot with ID ${screenshotId} not found`,
          retryable: false,
        },
      };
    }

    // Generate a preview or download URL
    // In real implementation, this would be a signed R2 URL or Supabase storage URL
    const url = `https://placeholder.r2.cloud/${metadata.s3Key}?preview=${options.preview}&t=${Date.now()}`;

    return {
      success: true,
      data: url,
    };
  }

  /**
   * Generate a preview URL for the stored screenshot
   */
  private generatePreviewUrl(s3Key: string, format: string): string | undefined {
    // In real implementation, this would be a proper Supabase/R2 URL
    // For mock, return a data URL preview or placeholder
    return `https://placeholder.r2.cloud/${s3Key}?format=${format}`;
  }
}

/**
 * Storage factory - creates the appropriate storage implementation
 */
export function createScreenshotStorage(
  useMock: boolean = true
): ScreenshotStorage {
  if (useMock) {
    return new MockScreenshotStorage();
  }
  
  // Real implementation would be created here when Supabase/R2 credentials are available
  // throw new Error('Real storage implementation not configured');
  
  // For now, default to mock
  return new MockScreenshotStorage();
}

/**
 * Helper function to upload a screenshot file through the storage layer
 */
export async function uploadScreenshot(
  storage: ScreenshotStorage,
  tradeId: string,
  tenantId: string,
  file: File,
  options: StorageWriteOptions = {}
): Promise<StorageResult<ScreenshotMetadata>> {
  // First compress the image
  const compressionResult = await compressScreenshot(file, {
    outputFormat: options.format || 'webp',
    initialQuality: options.quality || 0.85,
    maxDimension: 1920,
    preserveReadability: true,
  });

  if ('error' in compressionResult) {
    return {
      success: false,
      error: {
        code: compressionResult.error.code,
        message: compressionResult.error.message,
        retryable: true,
      },
    };
  }

  // Then upload through storage
  return storage.write(
    tradeId,
    tenantId,
    compressionResult.result.blob,
    {
      filename: file.name,
      format: options.format || 'webp',
      quality: compressionResult.result.quality,
      ...options,
    }
  );
}