import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { CreatePlaylistDialog } from '@/components/music/CreatePlaylistDialog';
import { CircleLockup, SquareLockup, VideoLockup } from '@/components/music/Lockups';
import { EmptyState, LoadError, LoadMoreError, NeedsExtension, stateStyles } from '@/components/music/States';
import { TrackList } from '@/components/music/TrackList';
import { isLibrarySection, LIBRARY_SECTIONS } from '@/data/music/library';
import { useLibrary, useSignedIn, useYouTubeReady } from '@/data/music/queries';
import { useYtAuth } from '@/extension/useYtAuth';
import { PlainSkeleton } from '@/skeletons/PageSkeletons';
import { seeAllGrid, seeAllTracks } from './pageStyles';

/** Asks for the next page when [target] scrolls into view. */
function useLoadMore(onVisible: (() => void) | null) {
  const target = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = target.current;
    if (!node || !onVisible) return;
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && onVisible(), {
      rootMargin: '600px 0px',
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [onVisible]);
  return target;
}

/** A library section (prompt §5.3): Recently Played, Artists, Albums, Songs, Made for You, All Playlists. */
export default function LibraryPage() {
  const section = useParams().section ?? '';
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const { missing } = useYouTubeReady();
  const auth = useYtAuth();
  const signedIn = useSignedIn();
  const validSection = isLibrarySection(section) ? section : 'playlists';
  const library = useLibrary(validSection);
  const loadMore = useLoadMore(
    library.hasNextPage && !library.isFetchingNextPage && !library.isFetchNextPageError
      ? () => void library.fetchNextPage()
      : null,
  );

  if (!isLibrarySection(section)) return <Navigate to="/home" replace />;

  const title = LIBRARY_SECTIONS[section].title;
  const isPlaylists = section === 'playlists';

  if (missing && !(isPlaylists && !signedIn)) {
    return <NeedsExtension what="your library" />;
  }

  if (auth.state === 'ready' && !signedIn && !isPlaylists) {
    return (
      <>
        <PageHeader title={title} />
        <EmptyState
          title="Sign in to see your library"
          detail="BitChord uses the YouTube Music account this browser is signed in to. Sign in on music.youtube.com, then come back."
        />
      </>
    );
  }

  if (library.isError && !library.data) return <LoadError error={library.error} onRetry={() => void library.refetch()} />;
  if (!library.data) return <PlainSkeleton />;

  const grid = library.data.pages.flatMap((page) => page.data.grid);
  const tracks = library.data.pages.flatMap((page) => page.data.tracks);

  return (
    <>
      <div className="flex items-end justify-between gap-4 pr-(--body-gutter)">
        <PageHeader title={title} />
        {isPlaylists && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="mb-1 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-pill bg-key-bg px-3.5 type-body-emphasized text-white hover:opacity-90"
          >
            <Plus size={16} strokeWidth={2.4} />
            <span>Create Playlist</span>
          </button>
        )}
      </div>

      {!grid.length && !tracks.length && (
        <div className={stateStyles.state}>
          <p className={stateStyles.title}>{isPlaylists ? 'No playlists yet' : 'Nothing here yet'}</p>
          {isPlaylists && (
            <>
              <p className={stateStyles.detail}>
                {signedIn
                  ? 'Create a playlist or add songs from any track menu.'
                  : 'Create a local playlist saved in your browser, no Google sign-in required.'}
              </p>
              <button type="button" className={stateStyles.button} onClick={() => setCreating(true)}>
                Create Playlist
              </button>
            </>
          )}
        </div>
      )}

      {grid.length > 0 && (
        <ul className={seeAllGrid} data-wide={grid.every((i) => i.wide) || undefined}>
          {grid.map((item, i) => (
            <li key={`${item.id}-${i}`}>
              {item.kind === 'artist' ? (
                <CircleLockup item={item} />
              ) : item.wide ? (
                <VideoLockup item={item} />
              ) : (
                <SquareLockup item={item} />
              )}
            </li>
          ))}
        </ul>
      )}

      {tracks.length > 0 && (
        <div className={seeAllTracks}>
          <TrackList
            tracks={tracks}
            variant="playlist"
            source={{ title, type: 'library', id: section }}
            onNearEnd={
              library.hasNextPage && !library.isFetchingNextPage && !library.isFetchNextPageError
                ? () => void library.fetchNextPage()
                : undefined
            }
          />
        </div>
      )}

      {grid.length > 0 && <div ref={loadMore} aria-hidden="true" />}
      {library.isFetchNextPageError && <LoadMoreError onRetry={() => void library.fetchNextPage()} />}

      <CreatePlaylistDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(playlistId) => {
          if (!signedIn || playlistId.startsWith('local:playlist:')) {
            navigate(`/playlist/${encodeURIComponent(playlistId)}`);
          }
        }}
      />
    </>
  );
}
