import * as playlistsRepo from "../models/playlists.repository.js";

export const addTrackToPlaylistSchema = {
  playlistId: { type: "string", required: true, min: 1, max: 100 },
  position: { type: "integer", required: true, min: 1, max: 10000 },
};

export async function listPlaylists() {
  return playlistsRepo.findAll();
}

export async function getPlaylistsForTrack(trackId) {
  return playlistsRepo.findByTrackId(trackId);
}

export async function addTrackToPlaylist(
  trackId,
  { playlistId, position },
  options = {},
) {
  return playlistsRepo.addTrackToPlaylist(
    { trackId, playlistId, position },
    options,
  );
}
