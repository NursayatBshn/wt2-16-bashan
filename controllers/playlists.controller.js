import * as playlistsService from "../services/playlists.service.js";

export async function listJson(req, res) {
  const playlists = await playlistsService.listPlaylists();
  res.status(200).json({ data: playlists });
}

export async function listTrackPlaylistsJson(req, res) {
  const playlists = await playlistsService.getPlaylistsForTrack(req.item.id);
  res.status(200).json(playlists);
}

export async function addTrackToPlaylistJson(req, res) {
  const created = await playlistsService.addTrackToPlaylist(
    req.item.id,
    req.validated,
  );
  res.status(201).json(created);
}
