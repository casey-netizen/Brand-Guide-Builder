'use client';
/**
 * A button that opens the file picker and runs an upload, showing progress.
 * In browser-only mode (tests, hosted demo) it's disabled and says why.
 */
import { useRef, useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/primitives';
import { UPLOADS_AVAILABLE, UPLOADS_OFF_REASON } from '@/lib/cloud/files';
import type { UploadProgress } from '@/lib/uploads';
import { cx } from '@/lib/utils';

export function UploadButton({
  children,
  accept,
  multiple = false,
  small = false,
  primary = false,
  onFiles,
  testId,
  disabled,
  folder = false,
}: {
  children: ReactNode;
  accept?: string;
  multiple?: boolean;
  small?: boolean;
  primary?: boolean;
  /** Do the upload. Call `progress` as files finish; resolve with a message to show, if any. */
  onFiles: (files: File[], progress: (p: UploadProgress) => void) => Promise<string | void>;
  testId?: string;
  disabled?: boolean;
  /** Pick a whole folder (and its subfolders) instead of single files. */
  folder?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const toast = useToast();
  const off = !UPLOADS_AVAILABLE;
  return (
    <>
      <button
        className={cx('btn', small && 'btn--sm', primary && 'btn--primary')}
        type="button"
        disabled={off || disabled || !!progress}
        title={off ? UPLOADS_OFF_REASON : undefined}
        onClick={() => input.current?.click()}
        data-testid={testId}
      >
        <Icon name="upload" />{' '}
        {progress ? (progress.total > 1 ? `Uploading ${Math.min(progress.done + 1, progress.total)} of ${progress.total}…` : 'Uploading…') : children}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        multiple={multiple || folder}
        {...(folder ? { webkitdirectory: '', directory: '' } : {})}
        data-testid={testId ? `${testId}-input` : undefined}
        onChange={async (e) => {
          const files: File[] = Array.from((e.target as HTMLInputElement).files ?? []);
          e.target.value = '';
          if (!files.length) return;
          setProgress({ done: 0, total: files.length });
          try {
            const msg = await onFiles(files, setProgress);
            if (msg) toast(msg);
          } catch (err) {
            toast(err instanceof Error ? err.message : 'That upload didn’t work. Try again.');
          } finally {
            setProgress(null);
          }
        }}
      />
    </>
  );
}
