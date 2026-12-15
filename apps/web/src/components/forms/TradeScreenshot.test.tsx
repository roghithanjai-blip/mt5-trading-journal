import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

// Import the component and utilities
import { TradeScreenshot } from './TradeScreenshot';
import { validateImageFile, blobToDataUrl } from '@/lib/screenshot-compression';

describe('validateImageFile', () => {
  it('accepts valid JPEG files', () => {
    const file = new File(['dummy'], 'test.jpg', { type: 'image/jpeg' });
    const error = validateImageFile(file);
    expect(error).toBeNull();
  });

  it('accepts valid PNG files', () => {
    const file = new File(['dummy'], 'test.png', { type: 'image/png' });
    const error = validateImageFile(file);
    expect(error).toBeNull();
  });

  it('accepts valid WebP files', () => {
    const file = new File(['dummy'], 'test.webp', { type: 'image/webp' });
    const error = validateImageFile(file);
    expect(error).toBeNull();
  });

  it('rejects unsupported file formats', () => {
    const file = new File(['dummy'], 'test.gif', { type: 'image/gif' });
    const error = validateImageFile(file);
    expect(error?.code).toBe('UNSUPPORTED_FORMAT');
  });
});

describe('blobToDataUrl', () => {
  it('converts a Blob to a data URL', async () => {
    const blob = new Blob(['test data'], { type: 'image/png' });
    const dataUrl = await blobToDataUrl(blob);
    expect(dataUrl).toBeDefined();
    expect(dataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it('converts a File to a data URL', async () => {
    const file = new File(['dummy'], 'test.jpg', { type: 'image/jpeg' });
    const dataUrl = await blobToDataUrl(file);
    expect(dataUrl).toBeDefined();
    expect(dataUrl).toMatch(/^data:image\/jpeg;base64,/);
  });
});

describe('TradeScreenshot component', () => {
  const onScreenshotChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders upload area when no screenshot selected', () => {
    const { baseElement } = render(
      <TradeScreenshot onScreenshotChange={onScreenshotChange} />
    );
    expect(baseElement).toBeTruthy();
    const uploadText = screen.getByText('Add Screenshot');
    expect(uploadText).toBeTruthy();
  });

  it('renders with initialScreenshot prop', () => {
    const { baseElement } = render(
      <TradeScreenshot
        initialScreenshot="data:image/png;base64,fakebase64data"
        onScreenshotChange={onScreenshotChange}
      />
    );
    expect(baseElement).toBeTruthy();
  });
});