import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCreatePlaylist } from '@/data/music/queries';
import type { Track } from '@/data/music/types';

interface CreatePlaylistDialogProps {
  open: boolean;
  onClose: () => void;
  /** Lagu awal yang langsung dimasukkan saat membuat playlist dari menu lagu. */
  initialTrack?: Track | null;
  onCreated?: (playlistId: string) => void;
}

export function CreatePlaylistDialog({ open, onClose, initialTrack, onCreated }: CreatePlaylistDialogProps) {
  const [title, setTitle] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const createPlaylist = useCreatePlaylist();

  useEffect(() => {
    if (!open) return;
    setTitle('');
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onClose]);

  if (!open) return null;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const clean = title.trim();
    if (!clean || createPlaylist.isPending) return;
    createPlaylist.mutate(
      { title: clean, tracks: initialTrack ? [initialTrack] : [] },
      {
        onSuccess: (playlistId) => {
          onClose();
          onCreated?.(playlistId);
        },
      },
    );
  };

  return createPortal(
    <div
      className="fixed inset-0 z-(--z-contextual-menus) grid place-items-center bg-scrim p-4"
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-playlist-title"
        onSubmit={submit}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-[380px] rounded-[14px] bg-thick-material p-5 shadow-[0_0_0_0.5px_var(--vibrantDivider),0_20px_50px_var(--glassMaterialShadowColor)] [backdrop-filter:saturate(2.2)_blur(32px)]"
      >
        <h2 id="create-playlist-title" className="type-title-3-emphasized text-primary">
          New Playlist
        </h2>
        {initialTrack && (
          <p className="mt-1 truncate type-callout text-secondary">Adding “{initialTrack.title}”</p>
        )}
        <input
          ref={inputRef}
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Playlist title"
          maxLength={120}
          className="mt-4 h-9 w-full rounded-[8px] border-[0.5px] border-quaternary bg-quinary px-3 type-body text-primary placeholder:text-tertiary focus:border-key focus:outline-none"
        />
        {createPlaylist.isError && (
          <p className="mt-2 type-callout text-destructive">
            {createPlaylist.error instanceof Error ? createPlaylist.error.message : 'Couldn’t create playlist'}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-pill bg-quinary px-4 type-body-emphasized text-primary hover:bg-quaternary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!title.trim() || createPlaylist.isPending}
            className="h-8 rounded-pill bg-key-bg px-4 type-body-emphasized text-white disabled:opacity-40"
          >
            {createPlaylist.isPending ? 'Creating…' : 'Create'}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
