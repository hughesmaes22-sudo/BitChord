import { formatDuration } from '@/components/music/links';
import type { PlaylistOption } from './api';
import type { MusicItem, PlaylistPage, Track } from './types';

export const LOCAL_PLAYLIST_PREFIX = 'local:playlist:';
const STORAGE_KEY = 'bitchord.localPlaylists.v1';

export interface StoredLocalPlaylist {
  id: string;
  title: string;
  description: string | null;
  tracks: Track[];
  createdAt: number;
  updatedAt: number;
}

export function isLocalPlaylistId(id: string | null | undefined): boolean {
  return !!id && id.startsWith(LOCAL_PLAYLIST_PREFIX);
}

function toStoredTrack(track: Track): Track {
  return {
    videoId: track.videoId,
    title: track.title,
    artists: track.artists.map((a) => ({ name: a.name, id: a.id ?? null })),
    album: track.album ? { name: track.album.name, id: track.album.id ?? null } : null,
    durationSec: track.durationSec ?? null,
    explicit: Boolean(track.explicit),
    thumbnail: track.thumbnail ?? null,
    index: null,
    plays: track.plays ?? null,
  };
}

function readAll(): StoredLocalPlaylist[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredLocalPlaylist =>
        Boolean(item && typeof item.id === 'string' && typeof item.title === 'string' && Array.isArray(item.tracks)),
    );
  } catch {
    return [];
  }
}

function writeAll(playlists: StoredLocalPlaylist[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(playlists));
}

export function getLocalPlaylists(): StoredLocalPlaylist[] {
  return readAll().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getLocalPlaylist(id: string): StoredLocalPlaylist | null {
  return readAll().find((p) => p.id === id) ?? null;
}

export function createLocalPlaylist(title: string, tracks: Track[] = [], description = ''): StoredLocalPlaylist {
  const cleanTitle = title.trim() || 'New Playlist';
  const now = Date.now();
  const id = `${LOCAL_PLAYLIST_PREFIX}${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const seen = new Set<string>();
  const uniqueTracks = tracks
    .filter((t) => !t.unavailable && t.videoId && !seen.has(t.videoId) && (seen.add(t.videoId), true))
    .map(toStoredTrack);

  const created: StoredLocalPlaylist = {
    id,
    title: cleanTitle,
    description: description.trim() || null,
    tracks: uniqueTracks,
    createdAt: now,
    updatedAt: now,
  };
  writeAll([created, ...readAll()]);
  return created;
}

export function addTrackToLocalPlaylist(playlistId: string, track: Track): { added: boolean } {
  if (!track.videoId || track.unavailable) return { added: false };
  const all = readAll();
  const index = all.findIndex((p) => p.id === playlistId);
  if (index < 0) throw new Error('Local playlist not found');

  const target = all[index]!;
  if (target.tracks.some((t) => t.videoId === track.videoId)) {
    return { added: false };
  }

  const updated: StoredLocalPlaylist = {
    ...target,
    tracks: [...target.tracks, toStoredTrack(track)],
    updatedAt: Date.now(),
  };
  all[index] = updated;
  writeAll(all);
  return { added: true };
}

export function removeTrackFromLocalPlaylist(playlistId: string, videoId: string): void {
  const all = readAll();
  const index = all.findIndex((p) => p.id === playlistId);
  if (index < 0) return;

  const target = all[index]!;
  const removeIdx = target.tracks.findIndex((t) => t.videoId === videoId);
  if (removeIdx < 0) return;

  all[index] = {
    ...target,
    tracks: target.tracks.filter((_, i) => i !== removeIdx),
    updatedAt: Date.now(),
  };
  writeAll(all);
}

export function renameLocalPlaylist(playlistId: string, title: string): void {
  const clean = title.trim();
  if (!clean) return;
  const all = readAll();
  const index = all.findIndex((p) => p.id === playlistId);
  if (index < 0) return;

  all[index] = { ...all[index]!, title: clean, updatedAt: Date.now() };
  writeAll(all);
}

export function deleteLocalPlaylist(playlistId: string): void {
  writeAll(readAll().filter((p) => p.id !== playlistId));
}

export function getLocalPlaylistItems(): MusicItem[] {
  return getLocalPlaylists().map((playlist) => {
    const count = playlist.tracks.length;
    const countLabel = count === 1 ? '1 song' : `${count} songs`;
    return {
      kind: 'playlist',
      id: playlist.id,
      title: playlist.title,
      subtitle: `Local Playlist · ${countLabel}`,
      artists: [],
      album: null,
      thumbnail: playlist.tracks.find((t) => t.thumbnail)?.thumbnail ?? null,
      wide: false,
      durationSec: null,
      explicit: false,
    };
  });
}

export function getLocalPlaylistOptions(): PlaylistOption[] {
  return getLocalPlaylists().map((playlist) => ({
    playlistId: playlist.id,
    title: playlist.title,
  }));
}

export function getLocalPlaylistPage(id: string): PlaylistPage {
  const playlist = getLocalPlaylist(id);
  if (!playlist) throw new Error('Playlist not found');

  const count = playlist.tracks.length;
  const totalSec = playlist.tracks.reduce((sum, t) => sum + (t.durationSec ?? 0), 0);
  const countLabel = count === 1 ? '1 song' : `${count} songs`;
  const durationLabel = totalSec > 0 ? formatDuration(totalSec) : '';
  const meta = [countLabel, durationLabel].filter(Boolean).join(' · ');

  return {
    id: playlist.id,
    title: playlist.title,
    subtitle: 'Local Playlist',
    meta,
    description: playlist.description,
    thumbnail: playlist.tracks.find((t) => t.thumbnail)?.thumbnail ?? null,
    artists: [],
    explicit: false,
    library: null,
    tracks: playlist.tracks,
  };
}
