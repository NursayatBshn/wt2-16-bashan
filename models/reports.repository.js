import { pool } from "../db/pool.js";

function formatDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = String(totalSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export async function getPlaylistsSummaryReport({ from = null, to = null } = {}) {
  const conditions = [];
  const params = [];

  if (from) {
    params.push(from);
    conditions.push(`p.created_at >= $${params.length}::date`);
  }

  if (to) {
    params.push(to);
    conditions.push(`p.created_at < ($${params.length}::date + INTERVAL '1 day')`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const sql = `
    SELECT
      p.id,
      p.name,
      p.is_public,
      p.created_at,
      COUNT(pt.track_id)::int AS track_count,
      COALESCE(SUM(t.duration_sec), 0)::int AS total_duration_sec,
      ROUND(AVG(t.bpm)::numeric, 1) AS avg_bpm
    FROM playlists p
    LEFT JOIN playlist_tracks pt ON pt.playlist_id = p.id
    LEFT JOIN tracks t ON t.id = pt.track_id
    ${whereClause}
    GROUP BY p.id, p.name, p.is_public, p.created_at
    ORDER BY total_duration_sec DESC, p.name ASC
  `;

  const result = await pool.query(sql, params);

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    isPublic: row.is_public,
    createdAt: row.created_at,
    trackCount: row.track_count,
    totalDurationSec: row.total_duration_sec,
    totalDurationFormatted: formatDuration(row.total_duration_sec),
    avgBpm: row.avg_bpm === null ? null : Number(row.avg_bpm),
  }));
}
