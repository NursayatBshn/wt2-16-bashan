import { pool } from "../db/pool.js";

const SORT_COLUMN_MAP = {
  title: "t.title",
  artist: "t.artist",
  durationSec: "t.duration_sec",
  releaseYear: "t.release_year",
  bpm: "t.bpm",
  createdAt: "t.created_at",
};

function mapTrackRow(row) {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    album: row.album,
    durationSec: row.duration_sec,
    genre: row.genre,
    bpm: row.bpm === null ? null : Number(row.bpm),
    releaseYear: row.release_year,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findAll({
  q = "",
  genre = "",
  sort = "createdAt",
  order = "desc",
  page = 1,
  limit = 20,
} = {}) {
  const conditions = [];
  const params = [];

  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    conditions.push(
      `(t.title ILIKE $${idx} OR t.artist ILIKE $${idx} OR t.album ILIKE $${idx})`,
    );
  }

  if (genre) {
    params.push(genre);
    conditions.push(`t.genre = $${params.length}`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  // Белый список колонок для ORDER BY (защита от SQL-инъекций)
  const sortColumn = SORT_COLUMN_MAP[sort] || "t.created_at";
  const sortDir = order === "asc" ? "ASC" : "DESC";

  const countSql = `SELECT COUNT(*)::int AS total FROM tracks t ${whereClause}`;

  const offset = (page - 1) * limit;
  const dataParams = [...params, limit, offset];
  const limitIdx = params.length + 1;
  const offsetIdx = params.length + 2;

  const dataSql = `
    SELECT
      t.id, t.title, t.artist, t.album, t.duration_sec,
      t.genre, t.bpm, t.release_year, t.created_at, t.updated_at
    FROM tracks t
    ${whereClause}
    ORDER BY ${sortColumn} ${sortDir} NULLS LAST, t.id ASC
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;

  const [countResult, dataResult] = await Promise.all([
    pool.query(countSql, params),
    pool.query(dataSql, dataParams),
  ]);

  return {
    items: dataResult.rows.map(mapTrackRow),
    totalItems: countResult.rows[0].total,
  };
}

export async function findById(id) {
  // Один LEFT JOIN запрос: получаем трек и все плейлисты, в которых он состоит
  const sql = `
    SELECT
      t.id, t.title, t.artist, t.album, t.duration_sec,
      t.genre, t.bpm, t.release_year, t.created_at, t.updated_at,
      p.id AS playlist_id,
      p.name AS playlist_name,
      p.is_public AS playlist_is_public,
      pt.position AS playlist_position
    FROM tracks t
    LEFT JOIN playlist_tracks pt ON pt.track_id = t.id
    LEFT JOIN playlists p ON p.id = pt.playlist_id
    WHERE t.id = $1
    ORDER BY p.name ASC, pt.position ASC
  `;

  const result = await pool.query(sql, [id]);
  if (result.rows.length === 0) {
    return null;
  }

  const track = mapTrackRow(result.rows[0]);
  track.playlists = result.rows
    .filter((row) => row.playlist_id !== null)
    .map((row) => ({
      id: row.playlist_id,
      name: row.playlist_name,
      isPublic: row.playlist_is_public,
      position: row.playlist_position,
    }));

  return track;
}

export async function create(trackData) {
  const sql = `
    INSERT INTO tracks (title, artist, album, duration_sec, genre, bpm, release_year)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING
      id, title, artist, album, duration_sec,
      genre, bpm, release_year, created_at, updated_at
  `;

  const params = [
    trackData.title,
    trackData.artist,
    trackData.album,
    trackData.durationSec,
    trackData.genre,
    trackData.bpm ?? null,
    trackData.releaseYear,
  ];

  const result = await pool.query(sql, params);
  return mapTrackRow(result.rows[0]);
}

export async function update(id, trackData) {
  const sql = `
    UPDATE tracks
    SET
      title = $1,
      artist = $2,
      album = $3,
      duration_sec = $4,
      genre = $5,
      bpm = $6,
      release_year = $7,
      updated_at = now()
    WHERE id = $8
    RETURNING
      id, title, artist, album, duration_sec,
      genre, bpm, release_year, created_at, updated_at
  `;

  const params = [
    trackData.title,
    trackData.artist,
    trackData.album,
    trackData.durationSec,
    trackData.genre,
    trackData.bpm ?? null,
    trackData.releaseYear,
    id,
  ];

  const result = await pool.query(sql, params);
  if (result.rows.length === 0) {
    return null;
  }
  return mapTrackRow(result.rows[0]);
}

export async function remove(id) {
  const result = await pool.query(
    "DELETE FROM tracks WHERE id = $1 RETURNING id",
    [id],
  );
  return result.rowCount > 0;
}