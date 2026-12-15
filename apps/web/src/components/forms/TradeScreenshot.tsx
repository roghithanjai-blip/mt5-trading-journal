import { useState, useCallback, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Separator } from '@/components/ui/Separator';
import { 
  Upload, 
  Image, 
  X, 
  Clipboard, 
  RotateCcw, 
  Eye, 
  Download,
  AlertCircle,
  CheckCircle,
  Loader2
} from 'lucide-react';
import { 
  compressScreenshot, 
  createPreviewUrl, 
  revokePreviewUrl, 
  readImageFromClipboard, 
  isClipboardImageSupported,
  blobToDataUrl,
  createFileFromBlob,
  type CompressionResult,
  type CompressionError
} from '@/lib/screenshot-compression';

interface TradeScreenshotProps {
  /** Existing screenshot URL (for edit mode) */
  initialScreenshot?: string | null;
  /** Callback when screenshot is ready (returns compressed file or null if removed) */
  onScreenshotChange: (file: File | null) => void;
  /** Whether the form is in a loading state */
  isLoading?: boolean;
  /** Optional label override */
  label?: string;
  /** Optional help text */
  helpText?: string;
}

interface ScreenshotState {
  file: File | null;
  previewUrl: string | null;
  compressedResult: CompressionResult | null;
  compressionError: CompressionError | null;
  isCompressing: boolean;
  isUploading: boolean;
  showPreview: boolean;
}

export function TradeScreenshot({
  initialScreenshot = null,
  onScreenshotChange,
  isLoading = false,
  label = 'Screenshot',
  helpText = 'Upload a chart screenshot (JPEG, PNG, WebP). Max 1.5MB compressed. Paste from clipboard supported.',
}: TradeScreenshotProps) {
  const [state, setState] = useState<ScreenshotState>({
    file: null,
    previewUrl: initialScreenshot || null,
    compressedResult: null,
    compressionError: null,
    isCompressing: false,
    isUploading: false,
    showPreview: false,
  });
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  
  // Cleanup preview URLs on unmount
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        revokePreviewUrl(previewUrlRef.current);
      }
    };
  }, []);
  
  // Sync initial screenshot when editing a different trade
  useEffect(() => {
    setState(prev => {
      if (prev.file) return prev;
      return {
        ...prev,
        previewUrl: initialScreenshot || null,
      };
    });
  }, [initialScreenshot]);
  
  const resetScreenshot = useCallback(() => {
    if (previewUrlRef.current) {
      revokePreviewUrl(previewUrlRef.current);
    }
    setState({
      file: null,
      previewUrl: null,
      compressedResult: null,
      compressionError: null,
      isCompressing: false,
      isUploading: false,
      showPreview: false,
    });
    onScreenshotChange(null);
  }, [onScreenshotChange]);
  
  const handleFileSelect = useCallback(async (file: File) => {
    const validationError = validateImageFile(file);
    if (validationError) {
      setState(prev => ({ ...prev, compressionError: validationError }));
      return;
    }
    
    setState(prev => ({ ...prev, isCompressing: true, compressionError: null }));
    
    try {
      const result = await compressScreenshot(file);
      
      if ('error' in result) {
        setState(prev => ({
          ...prev,
          isCompressing: false,
          compressionError: result.error,
        }));
        return;
      }
      
      if (previewUrlRef.current) {
        revokePreviewUrl(previewUrlRef.current);
      }
      const previewUrl = createPreviewUrl(result.result.blob);
      previewUrlRef.current = previewUrl;
      
      const compressedFile = createFileFromBlob(result.result.blob, file.name);
      
      setState(prev => ({
        ...prev,
        file: compressedFile,
        previewUrl,
        compressedResult: result.result,
        compressionError: null,
        isCompressing: false,
        showPreview: true,
      }));
      
      onScreenshotChange(compressedFile);
    } catch (error) {
      setState(prev => ({
        ...prev,
        isCompressing: false,
        compressionError: {
          code: 'PROCESSING_FAILED',
          message: error instanceof Error ? error.message : 'Failed to process image',
        },
      }));
    }
  }, [onScreenshotChange]);
  
  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);
  
  const handlePaste = useCallback(async () => {
    if (!isClipboardImageSupported()) {
      setState(prev => ({
        ...prev,
        compressionError: {
          code: 'PROCESSING_FAILED',
          message: 'Clipboard image reading is not supported in this browser.',
        },
      }));
      return;
    }
    
    setState(prev => ({ ...prev, isUploading: true }));
    
    try {
      const file = await readImageFromClipboard();
      if (file) {
        await handleFileSelect(file);
      } else {
        setState(prev => ({
          ...prev,
          compressionError: {
            code: 'PROCESSING_FAILED',
            message: 'No image found in clipboard.',
          },
        }));
      }
    } catch (error) {
      setState(prev => ({
        ...prev,
        compressionError: {
          code: 'PROCESSING_FAILED',
          message: 'Failed to read image from clipboard.',
        },
      }));
    } finally {
      setState(prev => ({ ...prev, isUploading: false }));
    }
  }, [handleFileSelect]);
  
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);
  
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);
  
  const handleRemove = useCallback(() => {
    resetScreenshot();
  }, [resetScreenshot]);
  
  const handleReplace = useCallback(() => {
    fileInputRef.current?.click();
  }, []);
  
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };
  
  const validateImageFile = (file: File): CompressionError | null => {
    const supportedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!supportedTypes.includes(file.type)) {
      return {
        code: 'UNSUPPORTED_FORMAT',
        message: `Unsupported file format: ${file.type}. Supported formats: JPEG, PNG, WebP.`,
      };
    }
    
    if (file.size > 50 * 1024 * 1024) {
      return {
        code: 'TOO_LARGE',
        message: `File size (${formatBytes(file.size)}) exceeds maximum allowed size (50 MB).`,
        originalSize: file.size,
      };
    }
    
    return null;
  };
  
  const hasScreenshot = state.file !== null || state.previewUrl !== null;
  const isProcessing = state.isCompressing || state.isUploading;
  
  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="screenshot">{label}</Label>
        {helpText && (
          <p className="text-sm text-text-muted mt-1">{helpText}</p>
        )}
      </div>
      
      {/* Drop Zone / Upload Area */}
      <div
        className={cn(
          'relative border-2 border-dashed rounded-xl p-6 transition-colors',
          hasScreenshot ? 'border-accent-primary/30 bg-accent-primary/5' : 'border-border-secondary hover:border-accent-primary/50',
          isProcessing && 'opacity-70 pointer-events-none'
        )}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          id="screenshot"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileInputChange}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          disabled={isProcessing}
          aria-label="Upload screenshot"
        />
        
        {!hasScreenshot ? (
          <div className="text-center space-y-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-bg-tertiary flex items-center justify-center">
              <Upload className="h-8 w-8 text-text-muted" />
            </div>
            
            <div className="space-y-2">
              <p className="text-text-primary font-medium">Add Screenshot</p>
              <p className="text-sm text-text-secondary">
                Drag & drop, click to browse, or paste from clipboard
              </p>
              <p className="text-xs text-text-muted">
                JPEG, PNG, WebP • Max 1.5MB compressed • 1920px max dimension
              </p>
            </div>
            
            <div className="flex items-center justify-center gap-4 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePaste}
                disabled={isProcessing || !isClipboardImageSupported()}
              >
                <Clipboard className="h-4 w-4 mr-2" />
                Paste from Clipboard
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleReplace}
                disabled={isProcessing}
              >
                <Upload className="h-4 w-4 mr-2" />
                Browse Files
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Preview */}
            <div className="relative max-w-md mx-auto">
              {state.previewUrl && (
                <div className="relative aspect-video bg-bg-tertiary rounded-lg overflow-hidden">
                  <img
                    src={state.previewUrl}
                    alt="Screenshot preview"
                    className="w-full h-full object-contain"
                  />
                  {state.isCompressing && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                      <Loader2 className="h-8 w-8 text-white animate-spin" />
                    </div>
                  )}
                </div>
              )}
            </div>
            
            {/* Compression Info */}
            {state.compressedResult && (
              <Card variant="outlined" className="bg-accent-primary/5 border-accent-primary/20">
                <CardContent className="pt-4 pb-2">
                  <div className="flex items-center justify-between flex-wrap gap-4">
                    <div className="flex items-center gap-2 text-sm text-accent-primary">
                      <CheckCircle className="h-4 w-4" />
                      <span>Compressed successfully</span>
                    </div>
                    
                    <div className="flex items-center gap-4 text-sm text-text-secondary flex-wrap">
                      <span>
                        Original: <strong>{formatBytes(state.compressedResult.originalSize)}</strong>
                      </span>
                      <span>
                        Compressed: <strong>{formatBytes(state.compressedResult.compressedSize)}</strong>
                      </span>
                      <span>
                        Ratio: <strong>{(state.compressedResult.compressedRatio * 100).toFixed(1)}%</strong>
                      </span>
                      <span>
                        {state.compressedResult.compressedWidth}×{state.compressedResult.compressedHeight}
                      </span>
                      <span>
                        Quality: <strong>{Math.round(state.compressedResult.quality * 100)}%</strong>
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* Error Display */}
            {state.compressionError && (
              <Card variant="outlined" className="bg-accent-danger/5 border-accent-danger/20">
                <CardContent className="pt-4 pb-2">
                  <div className="flex items-center gap-2 text-sm text-accent-danger">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    <span>{state.compressionError.message}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setState(prev => ({ ...prev, compressionError: null }))}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* Action Buttons */}
            <div className="flex items-center justify-between flex-wrap gap-3 pt-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setState(prev => ({ ...prev, showPreview: !prev.showPreview }))}
                  disabled={isProcessing}
                >
                  <Eye className="h-4 w-4 mr-1.5" />
                  {state.showPreview ? 'Hide Preview' : 'Show Preview'}
                </Button>
                
                {state.previewUrl && (
                  <a
                    href={state.previewUrl}
                    download={`trade-screenshot.${state.compressedResult?.format || 'webp'}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-text-secondary bg-bg-tertiary border border-border-secondary rounded-md hover:bg-bg-tertiary/80 transition-colors"
                  >
                    <Download className="h-4 w-4" />
                    Download
                  </a>
                )}
              </div>
              
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleReplace}
                  disabled={isProcessing}
                >
                  <RotateCcw className="h-4 w-4 mr-1.5" />
                  Replace
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRemove}
                  disabled={isProcessing}
                  className="text-accent-danger border-accent-danger/30 hover:bg-accent-danger/10"
                >
                  <X className="h-4 w-4 mr-1.5" />
                  Remove
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function validateImageFile(file: File): CompressionError | null {
  const supportedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!supportedTypes.includes(file.type)) {
    return {
      code: 'UNSUPPORTED_FORMAT',
      message: `Unsupported file format: ${file.type}. Supported formats: JPEG, PNG, WebP.`,
    };
  }
  
  if (file.size > 50 * 1024 * 1024) {
    return {
      code: 'TOO_LARGE',
      message: `File size exceeds maximum allowed size (50 MB).`,
      originalSize: file.size,
    };
  }
  
  return null;
}