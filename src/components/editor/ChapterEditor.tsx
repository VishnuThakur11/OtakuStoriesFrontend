'use client';

import {
  Bold,
  BookOpen,
  Heading2,
  Image as ImageIcon,
  Italic,
  Minus,
  Quote,
  Save,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SafeHtmlBlock } from '@/components/book/SafeHtmlBlock';
import { ImageUploadButton } from '@/components/editor/ImageUploadButton';
import { safeSetChapterHtml } from '@/lib/sanitize';
import type { ChapterIllustration, MediaAsset, PublishStatus } from '@/types/story';

interface ChapterEditorProps {
  novelId: string;
  initialTitle?: string;
  initialContent?: string;
  initialIllustrations?: ChapterIllustration[];
  initialStatus?: PublishStatus;
  saving?: boolean;
  onSave: (payload: {
    title: string;
    content: string;
    illustrations: ChapterIllustration[];
    status: PublishStatus;
  }) => Promise<void>;
}

export function ChapterEditor({
  novelId,
  initialTitle = '',
  initialContent = '<p>Begin writing your chapter here...</p>',
  initialIllustrations = [],
  initialStatus = 'draft',
  saving = false,
  onSave,
}: ChapterEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const [illustrations, setIllustrations] =
    useState<ChapterIllustration[]>(initialIllustrations);
  const [status, setStatus] = useState<PublishStatus>(initialStatus);
  const [previewMode, setPreviewMode] = useState(false);
  const [newCaption, setNewCaption] = useState('');
  const [newPlacement, setNewPlacement] = useState<'chapter-start' | 'chapter-end'>(
    'chapter-start'
  );

  // Sync editor DOM cleanly when switching chapters
  useEffect(() => {
    setTitle(initialTitle);
    setContent(initialContent);
    setIllustrations(initialIllustrations);
    setStatus(initialStatus);
    if (editorRef.current) {
      void safeSetChapterHtml(editorRef.current, initialContent);
    }
  }, [initialTitle, initialContent, initialIllustrations, initialStatus]);

  const syncContentFromDom = () => {
    if (editorRef.current) {
      setContent(editorRef.current.innerHTML);
    }
  };

  const applyCommand = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    syncContentFromDom();
  };

  const insertInlineImage = (asset: MediaAsset) => {
    const caption = window.prompt('Optional illustration caption (leave blank for none):') ?? '';
    const escapedAlt = (caption || asset.originalName).replace(/"/g, '&quot;');
    const figureHtml = `<figure><img src="${asset.url}" alt="${escapedAlt}" />${
      caption ? `<figcaption>${caption}</figcaption>` : ''
    }</figure><p></p>`;

    editorRef.current?.focus();
    document.execCommand('insertHTML', false, figureHtml);
    syncContentFromDom();
  };

  const addPlateIllustration = (asset: MediaAsset) => {
    setIllustrations((prev) => [
      ...prev,
      {
        imageUrl: asset.url,
        caption: newCaption.trim(),
        placement: newPlacement,
      },
    ]);
    setNewCaption('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const latestHtml = editorRef.current ? editorRef.current.innerHTML : content;
    await onSave({
      title: title.trim(),
      content: latestHtml,
      illustrations,
      status,
    });
  };

  const wordCount = content
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean).length;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1">
          <label htmlFor="chapter-title" className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Chapter Title
          </label>
          <input
            id="chapter-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Platform Zero in the Rain"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-4 py-2.5 font-serif text-lg font-semibold outline-none focus:border-[var(--accent-primary)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Chapter publish status"
            value={status}
            onChange={(e) => setStatus(e.target.value as PublishStatus)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-2.5 text-sm font-medium outline-none"
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>

          <button
            type="button"
            onClick={() => setPreviewMode((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm font-medium hover:bg-[var(--surface-elevated)] cursor-pointer"
          >
            <BookOpen className="h-4 w-4" />
            {previewMode ? 'Edit Prose' : 'Book Preview'}
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl gold-button-gradient px-4 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Chapter'}
          </button>
        </div>
      </div>

      {/* Writing Toolbar & Canvas */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-page)] overflow-hidden">
        {!previewMode && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60 px-3 py-2">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => applyCommand('bold')}
                title="Bold"
                aria-label="Bold"
                className="rounded-lg p-2 hover:bg-[var(--surface-card)] cursor-pointer"
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => applyCommand('italic')}
                title="Italic"
                aria-label="Italic"
                className="rounded-lg p-2 hover:bg-[var(--surface-card)] cursor-pointer"
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => applyCommand('formatBlock', 'h3')}
                title="Section heading"
                aria-label="Section heading"
                className="rounded-lg p-2 hover:bg-[var(--surface-card)] cursor-pointer"
              >
                <Heading2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => applyCommand('formatBlock', 'blockquote')}
                title="Quote"
                aria-label="Quote"
                className="rounded-lg p-2 hover:bg-[var(--surface-card)] cursor-pointer"
              >
                <Quote className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => applyCommand('insertHorizontalRule')}
                title="Scene break divider"
                aria-label="Scene break divider"
                className="rounded-lg p-2 hover:bg-[var(--surface-card)] cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>
              <div className="ml-2">
                <ImageUploadButton
                  novelId={novelId}
                  label="Insert Scene Image"
                  onUploaded={insertInlineImage}
                />
              </div>
            </div>

            <span className="text-xs text-[var(--text-muted)] px-2">{wordCount} words</span>
          </div>
        )}

        {previewMode ? (
          <div className="mx-auto max-w-2xl bg-[#fcf8ef] p-8 sm:p-12 text-[#231d16]">
            <header className="mb-8 text-center">
              <h2 className="font-serif text-2xl font-bold">{title || 'Untitled Chapter'}</h2>
            </header>
            <SafeHtmlBlock html={content} className="text-lg" />
          </div>
        ) : (
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={syncContentFromDom}
            className="book-prose min-h-[380px] p-6 sm:p-8 text-base outline-none focus:ring-1 focus:ring-inset focus:ring-[var(--accent-primary)]/40"
          />
        )}
      </div>

      {/* Dedicated Light-Novel Plate Illustrations */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-page)] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <ImageIcon className="h-4 w-4 text-[var(--accent-primary)]" />
              Chapter Artwork Plates
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Attach full-page illustrations at the opening or closing of this chapter.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <select
            aria-label="Illustration placement"
            value={newPlacement}
            onChange={(e) =>
              setNewPlacement(e.target.value as 'chapter-start' | 'chapter-end')
            }
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-medium"
          >
            <option value="chapter-start">Opening Plate (Chapter Start)</option>
            <option value="chapter-end">Closing Plate (Chapter End)</option>
          </select>

          <input
            type="text"
            value={newCaption}
            onChange={(e) => setNewCaption(e.target.value)}
            placeholder="Optional illustration caption..."
            className="flex-1 min-w-[200px] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs outline-none focus:border-[var(--accent-primary)]"
          />

          <ImageUploadButton
            novelId={novelId}
            label="Add Plate Artwork"
            onUploaded={addPlateIllustration}
          />
        </div>

        {illustrations.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {illustrations.map((ill, idx) => (
              <div
                key={`${ill.imageUrl}-${idx}`}
                className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2.5"
              >
                <img
                  src={ill.imageUrl}
                  alt={ill.caption || 'Chapter plate'}
                  className="h-16 w-16 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <span className="inline-block rounded bg-[var(--surface-elevated)] px-2 py-0.5 text-[10px] font-semibold uppercase">
                    {ill.placement === 'chapter-start' ? 'Opening Plate' : 'Closing Plate'}
                  </span>
                  <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
                    {ill.caption || 'No caption'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setIllustrations((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label="Remove illustration plate"
                  className="rounded-lg p-1.5 text-red-500 hover:bg-red-500/10 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </form>
  );
}
