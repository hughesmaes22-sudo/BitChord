import { ChevronLeft, ChevronRight, ListEnd, ListPlus, ListStart, MoreHorizontal, Plus, Star, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useMatch } from 'react-router';
import { Menu, MenuHeader, MenuItem, MenuSeparator, type MenuPlacement } from '@/components/Menu';
import { isLocalPlaylistId } from '@/data/music/localPlaylists';
import {
  useAddToPlaylist,
  useLikeStatus,
  usePlaylistOptions,
  useRemoveFromLocalPlaylist,
  useSetLiked,
  useSignedIn,
} from '@/data/music/queries';
import type { Track } from '@/data/music/types';
import { usePlayer } from '@/state/player';
import { CreatePlaylistDialog } from './CreatePlaylistDialog';

function PlaylistChoices({
  track,
  onDone,
  onBack,
  onCreateNew,
}: {
  track: Track;
  onDone: () => void;
  onBack: () => void;
  onCreateNew: () => void;
}) {
  const options = usePlaylistOptions(track.videoId, true);
  const add = useAddToPlaylist();
  return (
    <>
      <MenuItem icon={<ChevronLeft size={14} />} onSelect={onBack}>
        Back
      </MenuItem>
      <MenuSeparator />
      <MenuHeader>Add to Playlist</MenuHeader>
      <MenuItem
        icon={<Plus size={15} />}
        onSelect={() => {
          onDone();
          onCreateNew();
        }}
      >
        New Playlist…
      </MenuItem>
      {options.data && options.data.length > 0 && <MenuSeparator />}
      {options.isPending && (
        <MenuItem disabled onSelect={() => {}}>
          Loading…
        </MenuItem>
      )}
      {options.isError && (
        <MenuItem disabled onSelect={() => {}}>
          Couldn’t load your playlists
        </MenuItem>
      )}
      {options.data?.length === 0 && (
        <MenuItem disabled onSelect={() => {}}>
          No playlists yet
        </MenuItem>
      )}
      {options.data?.map((option) => (
        <MenuItem
          key={option.playlistId}
          onSelect={() => {
            add.mutate({ playlistId: option.playlistId, track });
            onDone();
          }}
        >
          {option.title}
        </MenuItem>
      ))}
    </>
  );
}

/** Favorite: only shown when signed in to YouTube Music. */
function FavoriteMenuItem({ track, onClose }: { track: Track; onClose: () => void }) {
  const status = useLikeStatus(track.videoId);
  const setLiked = useSetLiked();
  const liked = status.data === 'LIKE';
  return (
    <MenuItem
      icon={<Star size={15} fill={liked ? 'currentColor' : 'none'} />}
      disabled={status.isPending}
      onSelect={() => {
        setLiked.mutate({ videoId: track.videoId, liked: !liked });
        onClose();
      }}
    >
      {liked ? 'Unfavorite' : 'Favorite'}
    </MenuItem>
  );
}

function TrackMenuItems({
  track,
  onClose,
  onCreateNew,
}: {
  track: Track;
  onClose: () => void;
  onCreateNew: () => void;
}) {
  const [view, setView] = useState<'main' | 'playlists'>('main');
  const signedIn = useSignedIn();
  const playlistMatch = useMatch('/playlist/:id');
  const currentPlaylistId = playlistMatch?.params.id ? decodeURIComponent(playlistMatch.params.id) : null;
  const isLocalPlaylist = isLocalPlaylistId(currentPlaylistId);
  const removeFromLocal = useRemoveFromLocalPlaylist();

  if (view === 'playlists') {
    return (
      <PlaylistChoices
        track={track}
        onDone={onClose}
        onBack={() => setView('main')}
        onCreateNew={onCreateNew}
      />
    );
  }
  const { playNext, addToQueue } = usePlayer.getState();
  return (
    <>
      <MenuItem icon={<ListStart size={15} />} onSelect={() => (onClose(), playNext([track]))}>
        Play Next
      </MenuItem>
      <MenuItem icon={<ListEnd size={15} />} onSelect={() => (onClose(), addToQueue([track]))}>
        Add to Queue
      </MenuItem>
      <MenuSeparator />
      {signedIn && <FavoriteMenuItem track={track} onClose={onClose} />}
      <MenuItem icon={<ListPlus size={15} />} trailing={<ChevronRight size={14} />} onSelect={() => setView('playlists')}>
        Add to Playlist
      </MenuItem>
      {isLocalPlaylist && currentPlaylistId && (
        <MenuItem
          icon={<Trash2 size={15} />}
          destructive
          onSelect={() => {
            removeFromLocal.mutate({ playlistId: currentPlaylistId, videoId: track.videoId });
            onClose();
          }}
        >
          Remove from Playlist
        </MenuItem>
      )}
    </>
  );
}

/**
 * The ⋯ button at the end of a track row (report §14): Play Next, Add to Queue,
 * and Add to Playlist for everyone (localStorage for guests, account when signed in).
 */
export function TrackMenu({
  track,
  className,
  placement,
  onOpenChange,
}: {
  track: Track;
  className?: string;
  /** Where the menu opens from the button; the player's sit at the bottom of the window. */
  placement?: MenuPlacement;
  /** Told when the menu opens and closes; most mounts don't need to know. */
  onOpenChange?: (open: boolean) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [creating, setCreating] = useState(false);
  const close = useCallback(() => setAnchor(null), []);

  useEffect(() => {
    onOpenChange?.(anchor !== null);
  }, [anchor, onOpenChange]);

  return (
    <>
      <button
        className={className}
        aria-label={`More options for ${track.title}`}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        data-open={anchor !== null || undefined}
        onClick={(event) => {
          event.stopPropagation();
          setAnchor(anchor ? null : event.currentTarget);
        }}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        <MoreHorizontal size={18} strokeWidth={2} />
      </button>
      {anchor && (
        <Menu anchor={anchor} placement={placement} onClose={close} label={track.title}>
          <TrackMenuItems
            track={track}
            onClose={close}
            onCreateNew={() => setCreating(true)}
          />
        </Menu>
      )}
      <CreatePlaylistDialog
        open={creating}
        initialTrack={track}
        onClose={() => setCreating(false)}
      />
    </>
  );
}
