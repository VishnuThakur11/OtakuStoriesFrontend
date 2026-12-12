'use client';

import { Cloud, Copy, HardDrive, Image as ImageIcon, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { ImageUploadButton } from '@/components/editor/ImageUploadButton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { api } from '@/lib/api';
import type { MediaAsset, StorageProvider } from '@/types/story';

export default function AdminMediaPage() {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [provider, setProvider] = useState<StorageProvider>('local');
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<MediaAsset | null>(null);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.media.list();
      setAssets(res.assets);
      setProvider(res.storageProvider);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  const handleCopyUrl = async (asset: MediaAsset) => {
    await navigator.clipboard.writeText(asset.url);
    setCopiedId(asset._id);
    setTimeout(() => setCopiedId(''), 1800);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await api.media.remove(deleteTarget._id);
    setAssets((prev) => prev.filter((a) => a._id !== deleteTarget._id));
    setDeleteTarget(null);
  };

  return (
    <AdminShell
      title="Media Library"
      subtitle="Book covers, chapter plates, and scene illustrations stored via Cloudinary or local fallback."
      actions={
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-medium">
            {provider === 'cloudinary' ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-sky-500" />
                Cloudinary Active
              </>
            ) : (
              <>
                <HardDrive className="h-3.5 w-3.5 text-amber-500" />
                Local Fallback (Add Cloudinary keys in backend/.env)
              </>
            )}
          </span>
          <ImageUploadButton
            label="Upload Artwork"
            onUploaded={(asset) => setAssets((prev) => [asset, ...prev])}
          />
        </div>
      }
    >
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="aspect-square animate-pulse rounded-2xl bg-[var(--surface-elevated)]"
            />
          ))}
        </div>
      ) : assets.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-card)] p-12 text-center">
          <ImageIcon className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
          <h2 className="mt-3 font-display text-xl font-semibold">No media uploaded yet</h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Upload novel covers or chapter artwork here, or directly inside the Novel Studio.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {assets.map((asset) => (
            <article
              key={asset._id}
              className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] flex flex-col"
            >
              <div className="aspect-[4/3] bg-[var(--surface-elevated)] overflow-hidden">
                <img
                  src={asset.url}
                  alt={asset.originalName}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="truncate text-xs font-semibold">{asset.originalName}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {asset.provider} · {Math.round(asset.sizeBytes / 1024)} KB
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl(asset)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--surface-elevated)] cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedId === asset._id ? 'Copied' : 'Copy URL'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(asset)}
                    aria-label={`Delete ${asset.originalName}`}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete image asset?"
        description={`"${deleteTarget?.originalName ?? ''}" will be removed from storage. Chapters referencing this URL will no longer display it.`}
        confirmLabel="Delete Asset"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  );
}
