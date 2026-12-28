import { pool } from "../db/pool.js";

function mapPlaylistRow(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isPublic: row.is_public,
    tracksCount: row.tracks_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findAll() {
  const result = await pool.query(`
    SELECT id, name, description, is_public, tracks_count, created_at, updated_at
    FROM playlists
    ORDER BY created_at DESC, name ASC
  `);
  return result.rows.map(mapPlaylistRow);
}

export async function findByTrackId(trackId) {
  const sql = `
    SELECT
      p.id,
      p.name,
      p.description,
      p.is_public,
      p.tracks_count,
      pt.position,
      pt.created_at AS added_at
    FROM playlist_tracks pt
    INNER JOIN playlists p ON p.id = pt.playlist_id
    WHERE pt.track_id = $1
    ORDER BY p.name ASC, pt.position ASC
  `;
  const result = await pool.query(sql, [trackId]);
  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    isPublic: row.is_public,
    tracksCount: row.tracks_count,
    position: row.position,
    addedAt: row.added_at,
  }));
}

/**
 * R6 Transaction: atomically inserts a row into playlist_tracks
 * and increments tracks_count + updated_at in playlists.
 * If the second statement fails, ROLLBACK undoes the first INSERT.
 */
export async function addTrackToPlaylist(
  { trackId, playlistId, position },
  { simulateSecondStepFailure = false } = {},
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const playlistCheck = await client.query(
      "SELECT id, name, tracks_count FROM playlists WHERE id = $1 FOR UPDATE",
      [playlistId],
    );

    if (playlistCheck.rows.length === 0) {
      const err = new Error(`Playlist "${playlistId}" not found`);
      err.code = "NOT_FOUND";
      throw err;
    }

    // Table 1: insert into playlist_tracks
    const linkResult = await client.query(
      `
        INSERT INTO playlist_tracks (playlist_id, track_id, position)
        VALUES ($1, $2, $3)
        RETURNING id, playlist_id, track_id, position, created_at
      `,
      [playlistId, trackId, position],
    );

    if (simulateSecondStepFailure) {
      throw new Error("Simulated failure before updating playlists table");
    }

    // Table 2: update playlists counter and timestamp
    const updatedPlaylistResult = await client.query(
      `
        UPDATE playlists
        SET tracks_count = tracks_count + 1, updated_at = now()
        WHERE id = $1
        RETURNING id, name, is_public, tracks_count, updated_at
      `,
      [playlistId],
    );

    await client.query("COMMIT");

    const link = linkResult.rows[0];
    const playlist = updatedPlaylistResult.rows[0];

    return {
      id: link.id,
      trackId: link.track_id,
      playlistId: link.playlist_id,
      position: link.position,
      addedAt: link.created_at,
      playlist: {
        id: playlist.id,
        name: playlist.name,
        isPublic: playlist.is_public,
        tracksCount: playlist.tracks_count,
        updatedAt: playlist.updated_at,
      },
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
