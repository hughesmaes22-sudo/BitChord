import { Trash2 } from 'lucide-react';
import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import { DetailHeader, detailButton } from '@/components/music/DetailHeader';
import { playList, shuffleList } from '@/components/music/play';
import { EmptyState, LoadError, LoadMoreError, NeedsExtension } from '@/components/music/States';
import { TrackList } from '@/components/music/TrackList';
import { isLocalPlaylistId } from '@/data/music/localPlaylists';
import { useDeleteLocalPlaylist, usePlaylist, useYouTubeReady } from '@/data/music/queries';
import { useArtworkColor } from '@/lib/artworkColor';
import { usePageTint } from '@/lib/usePageTint';
import { PlaylistSkeleton } from '@/skeletons/PageSkeletons';
import { detailFooter } from './pageStyles';

/** A playlist (report §14): header, then the artwork track list, loading on as you scroll. */
export default function PlaylistPage() {
  const id = decodeURIComponent(useParams().id ?? '');
  const navigate = useNavigate();
  const isLocal = isLocalPlaylistId(id);
  const { missing } = useYouTubeReady();
  const playlist = usePlaylist(id);
  const deleteLocal = useDeleteLocalPlaylist();
  const header = playlist.data?.pages[0]?.header ?? null;
  usePageTint(useArtworkColor(header?.thumbnail));

  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = playlist;
  const onNearEnd = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);

  if (!isLocal && missing) return <NeedsExtension />;
  if (playlist.isError && !playlist.data) return <LoadError error={playlist.error} onRetry={() => void playlist.refetch()} />;
  if (!playlist.data || !header) return <PlaylistSkeleton />;

  const tracks = playlist.data.pages.flatMap((page) => page.tracks);
  const context = { source: { title: header.title, type: 'playlist' as const, id } };

  return (
    <>
      <DetailHeader
        info={header}
        canPlay={tracks.length > 0}
        onPlay={() => playList(tracks, 0, context)}
        onShuffle={() => shuffleList(tracks, context)}
        extra={
          isLocal ? (
            <button
              type="button"
              className={detailButton.circle}
              aria-label="Delete Playlist"
              title="Delete Playlist"
              disabled={deleteLocal.isPending}
              onClick={() => {
                deleteLocal.mutate(id, {
                  onSuccess: () => navigate('/library/playlists', { replace: true }),
                });
              }}
            >
              <Trash2 size={17} strokeWidth={2.1} />
            </button>
          ) : undefined
        }
      />
      {tracks.length > 0 ? (
        <TrackList tracks={tracks} variant="playlist" onNearEnd={onNearEnd} source={context.source} />
      ) : (
        <EmptyState
          title="No songs in this playlist yet"
          detail="Open the ⋯ menu on any song and choose Add to Playlist."
        />
      )}
      {isFetchingNextPage && <div className="flex justify-center py-5 type-callout text-secondary">Loading more songs…</div>}
      {playlist.isFetchNextPageError && <LoadMoreError onRetry={() => void fetchNextPage()} />}
      <footer className={detailFooter}>
        <p>{header.meta}</p>
      </footer>
    </>
  );
}
