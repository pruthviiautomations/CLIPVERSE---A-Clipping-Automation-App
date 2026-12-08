import React from 'react';
import { Download, X } from 'lucide-react';
import { useUpdates } from '../contexts/UpdateContext';
import { shortCommit } from '../lib/updates/core';
import { openExternal } from '../lib/external';

/**
 * Non-blocking strip shown in the shell as soon as a newer build is published.
 * It only appears after the automatic check (or a manual one) actually finds
 * something newer; dismissing it remembers that build.
 */
export function UpdateBanner() {
  const { status, release, isDismissed, dismiss } = useUpdates();

  if (status !== 'available' || !release || isDismissed) return null;

  const target = release.downloadUrl ?? release.releaseUrl;

  return (
    <div
      role="status"
      aria-live="polite"
      className="shrink-0 bg-brand-accent text-[#0A0B05] px-4 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] pb-2 flex items-center gap-2.5 text-xs font-semibold"
    >
      <Download size={15} className="shrink-0" aria-hidden="true" />
      <span className="flex-1 min-w-0 truncate">
        Update available
        {release.commit ? ` · ${shortCommit(release.commit)}` : ''}
      </span>
      {target && (
        <button
          type="button"
          onClick={() => void openExternal(target)}
          className="shrink-0 rounded-pill bg-[#0A0B05] text-brand-accent px-3 py-1.5 text-[11px] font-bold"
        >
          Download
        </button>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss update notice"
        className="shrink-0 p-1 rounded-full hover:bg-black/10"
      >
        <X size={15} />
      </button>
    </div>
  );
}
