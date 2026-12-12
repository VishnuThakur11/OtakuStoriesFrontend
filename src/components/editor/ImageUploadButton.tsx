'use client';

import { ImagePlus, Loader2 } from 'lucide-react';
import { type ChangeEvent, useRef, useState } from 'react';
import { ApiError, api } from '@/lib/api';
import type { MediaAsset } from '@/types/story';

interface ImageUploadButtonProps {
  novelId?: string;
  label?: string;
  onUploaded: (asset: MediaAsset) => void;
  className?: string;
}

export function ImageUploadButton({
  novelId,
  label = 'Upload Image',
  onUploaded,
  className = '',
}: ImageUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setUploading(true);
    try {
      const { asset } = await api.media.upload(file, novelId);
      onUploaded(asset);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        className="sr-only"
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className={`inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--surface-elevated)] disabled:opacity-60 cursor-pointer ${className}`}
      >
        {uploading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ImagePlus className="h-4 w-4 text-[var(--accent-primary)]" />
        )}
        <span>{uploading ? 'Uploading...' : label}</span>
      </button>
      {error && <span className="text-xs text-red-600 dark:text-red-400">{error}</span>}
    </div>
  );
}
