# Music Library & Playlists — Variant 16

**Course:** Web Technologies 2 (Back End) · Assignment 3 (A3)  
**Variant:** 16 — Music Library and Playlists  
**Student:** Bashan Nursayat (253646)

## Overview

This application extends the Express 5 + EJS Music Library from Assignment 2 by replacing JSON-file persistence with a **PostgreSQL** relational database (`tracks`, `playlists`, `playlist_tracks`) and integrating the **iTunes Search API** (`https://itunes.apple.com/search`) for track metadata, album artwork, and audio previews. All A1 calculator logic and A2 EJS pages remain fully functional on top of PostgreSQL.

---

## Setup & Running (Clean Clone)

1. Clone the repository and install dependencies:
   ```bash
   git clone https://github.com/NursayatBshn/wt2-16-bashan.git
   cd wt2-16-bashan
   npm install
   ```
2. Create a PostgreSQL database and configure `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and set `DATABASE_URL` to your PostgreSQL connection string:
   ```env
   PORT=3000
   DATABASE_URL=postgresql://wt2_user:wt2_password@localhost:5432/wt2_music
   ITUNES_API_BASE_URL=https://itunes.apple.com
   ```
3. Initialize the schema (`db/schema.sql`) and seed data (`db/seed.sql`):
   ```bash
   npm run db:setup
   ```
4. Start the application:
   ```bash
   npm start
   ```
   *(Or `npm run dev` for watch mode.)*
5. Run all unit and integration tests:
   ```bash
   npm test
   ```

## Environment Variables

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `3000` | HTTP port for the Express server |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string (e.g. `postgresql://user:pass@localhost:5432/wt2_music`) |
| `ITUNES_API_BASE_URL` | No | `https://itunes.apple.com` | Base URL for the external iTunes Search API |
| `ITUNES_API_TIMEOUT_MS` | No | `5000` | Upstream fetch timeout in milliseconds (`AbortSignal.timeout`) |

---

## ER Diagram (R1)

The relational model consists of three tables with two **1:N** relationships (`playlists → playlist_tracks` and `tracks → playlist_tracks`) forming an **M:N** relationship between `playlists` and `tracks`:

```mermaid
erDiagram
    tracks {
        uuid id PK "DEFAULT gen_random_uuid()"
        varchar_200 title "NOT NULL"
        varchar_150 artist "NOT NULL"
        varchar_150 album "NOT NULL"
        integer duration_sec "NOT NULL, CHECK 1..3600"
        varchar_50 genre "NOT NULL, CHECK enum"
        double_precision bpm "NULL, CHECK 40..240"
        integer release_year "NOT NULL, CHECK 1900..2027"
        timestamptz created_at "NOT NULL DEFAULT now()"
        timestamptz updated_at "NOT NULL DEFAULT now()"
    }

    playlists {
        uuid id PK "DEFAULT gen_random_uuid()"
        varchar_150 name "NOT NULL, UNIQUE"
        text description "NOT NULL DEFAULT ''"
        boolean is_public "NOT NULL DEFAULT true"
        integer tracks_count "NOT NULL DEFAULT 0, CHECK >= 0"
        timestamptz created_at "NOT NULL DEFAULT now()"
        timestamptz updated_at "NOT NULL DEFAULT now()"
    }

    playlist_tracks {
        uuid id PK "DEFAULT gen_random_uuid()"
        uuid playlist_id FK "NOT NULL, ON DELETE CASCADE"
        uuid track_id FK "NOT NULL, ON DELETE RESTRICT"
        integer position "NOT NULL, CHECK >= 1"
        timestamptz created_at "NOT NULL DEFAULT now()"
    }

    playlists ||--o{ playlist_tracks : "1:N contains"
    tracks ||--o{ playlist_tracks : "1:N appears in"
    playlists }o--o{ tracks : "M:N via playlist_tracks"
```

### Schema & `ON DELETE` Design Decisions (R2)

- **Primary Keys:** Every table uses `UUID PRIMARY KEY DEFAULT gen_random_uuid()`, matching the UUID format introduced in A2 and allowing Postgres to validate malformed IDs with SQLSTATE `22P02`.
- **`playlist_tracks.playlist_id REFERENCES playlists(id) ON DELETE CASCADE`:** When a playlist is deleted, its membership rows in `playlist_tracks` are meaningless on their own and are removed automatically, while the tracks themselves remain in the catalog (`tracks`).
- **`playlist_tracks.track_id REFERENCES tracks(id) ON DELETE RESTRICT`:** Deleting a track that is still referenced by at least one playlist is forbidden at the database level. PostgreSQL raises `23001` (`restrict_violation`), which the error handler maps to **`409 Conflict`**, preventing silent playlist corruption.
- **`CHECK` Constraints (6 total):**
  1. `duration_sec BETWEEN 1 AND 3600`
  2. `genre IN ('Pop', 'Rock', 'Electronic', 'Hip-Hop', 'Jazz', 'Classical', 'Indie', 'R&B')`
  3. `bpm IS NULL OR (bpm >= 40 AND bpm <= 240)`
  4. `release_year BETWEEN 1900 AND 2027`
  5. `playlists.tracks_count >= 0`
  6. `playlist_tracks.position >= 1`
- **`UNIQUE` Constraints:**
  - `uq_playlist_position UNIQUE (playlist_id, position)` — no two tracks may occupy the same slot in a playlist.
  - `uq_playlist_track UNIQUE (playlist_id, track_id)` — prevents adding the exact same track twice to the same playlist.
  - `uq_tracks_title_artist_album` unique index on `(LOWER(title), LOWER(artist), LOWER(album))` — enforces case-insensitive album-level track uniqueness in the database.
  - `playlists.name UNIQUE`.
- **Indexes:** Every foreign key (`playlist_id`, `track_id`) and search/filter column (`LOWER(title)`, `LOWER(artist)`, `genre`) is indexed.

### Why `pg` (node-postgres) Instead of Sequelize (R3)

This project uses **`pg` (node-postgres)** with parameterized queries (`$1, $2, ...`) rather than Sequelize:
- Every SQL statement (`LEFT JOIN`, `GROUP BY`, `SUM`, `FOR UPDATE`, `BEGIN/COMMIT/ROLLBACK`) is explicit, readable, and easy to inspect or tune.
- There is no ORM abstraction hiding N+1 queries or unexpected generated SQL.
- A single shared `pg.Pool` in `db/pool.js` serves the entire app and is closed cleanly in `server.js` on `SIGINT` and `SIGTERM`.
- Dynamic `ORDER BY` column names come strictly from a server-side whitelist (`SORT_COLUMN_MAP`), never from user input or `$1`.

---

## JSON API Endpoints (R5)

| Method | Path | Query / Body | Success | Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/tracks` | `?q=&genre=&sort=&order=&page=&limit=` (`limit <= 50`) | `200` `{ data: [...], meta: { page, limit, total } }` | `400` |
| `GET` | `/api/tracks/:id` | Optional `?include=external` | `200` Track + related `playlists` (single `LEFT JOIN`) | `400`, `404` |
| `POST` | `/api/tracks` | JSON track body (reuses `validate(trackSchema)`) | `201` Created row + `Location: /api/tracks/:id` | `400`, `409` |
| `PUT` | `/api/tracks/:id` | JSON with all editable track fields | `200` Updated row | `400`, `404`, `409` |
| `DELETE` | `/api/tracks/:id` | — | `204` No Content | `400`, `404`, `409` |
| `GET` | `/api/tracks/:id/playlists` | — | `200` Array of playlists containing the track | `400`, `404` |
| `POST` | `/api/tracks/:id/playlists` | JSON `{ playlistId, position }` | `201` Link row + updated playlist (**R6 transaction**) | `400`, `404`, `409` |
| `GET` | `/api/playlists` | — | `200` `{ data: [...] }` all playlists | `500` |
| `GET` | `/api/reports/playlists` | Optional `?from=YYYY-MM-DD&to=YYYY-MM-DD` | `200` Aggregated playlist duration report (**R7**) | `400` |
| `GET` | `/api/external/itunes` | `?q=<search>&limit=1..10` | `200` Cleaned iTunes tracks (`<= 10` fields) + cache meta (**R8**) | `400`, `404`, `502`, `504` |
| `GET` | `/api/calculate` | `?bpm=&timeSignature=&bars=` | `200` Tempo & delay calculation (from A1/A2) | `400` |

### PostgreSQL Error Mapping (R4)

Database errors are logged on the server and mapped in `middlewares/error-handler.js` without exposing raw database messages to clients:

| PostgreSQL SQLSTATE | Meaning | HTTP Status |
| :--- | :--- | :--- |
| `23505` | Unique constraint violation | `409 Conflict` |
| `23503` / `23001` | Foreign key / `ON DELETE RESTRICT` violation | `409 Conflict` (referenced delete) or `400 Bad Request` (unknown reference) |
| `23514` | `CHECK` constraint violation | `400 Bad Request` |
| `22P02` | Invalid input syntax (e.g. malformed UUID) | `400 Bad Request` |

---

## ACID Transaction (R6)

`POST /api/tracks/:id/playlists` executes an explicit two-table transaction in `models/playlists.repository.js` using a dedicated client checked out from the pool (`pool.connect()`, released in `finally`):

1. `BEGIN`
2. Lock target playlist row with `SELECT id, name, tracks_count FROM playlists WHERE id = $1 FOR UPDATE` (prevents lost updates under concurrent writes; returns `404` if missing).
3. **Statement 1 (`playlist_tracks`):** `INSERT INTO playlist_tracks (playlist_id, track_id, position) VALUES ($1, $2, $3) RETURNING ...`
4. **Statement 2 (`playlists`):** `UPDATE playlists SET tracks_count = tracks_count + 1, updated_at = now() WHERE id = $1 RETURNING ...`
5. `COMMIT` (or `ROLLBACK` in `catch` if either statement fails, leaving both tables completely unchanged).

Rollback behavior is also verified automatically in `tests/api.test.js`.

---

## Analytics Report Query (R7)

`GET /api/reports/playlists` calculates total playlist duration using `SUM`, track count using `COUNT`, and average tempo using `AVG`. A `LEFT JOIN` is used so empty playlists (such as `Empty Draft Playlist`) still appear in the report with `0` tracks and `0` seconds instead of being dropped:

```sql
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
-- Optional parameterized date range filter:
-- WHERE p.created_at >= $1::date AND p.created_at < ($2::date + INTERVAL '1 day')
GROUP BY p.id, p.name, p.is_public, p.created_at
ORDER BY total_duration_sec DESC, p.name ASC;
```

---

## External API Integration — iTunes Search API (R8)

Implemented in `services/itunes.client.js` using Node's built-in `fetch` with `AbortSignal.timeout(5000)` and `ITUNES_API_BASE_URL` from `.env` (never called directly from the browser):

- **Endpoint:** `GET /api/external/itunes?q=<term>&limit=<1..10>`
- **Cleaned Fields (10 total):** `itunesTrackId`, `title`, `artist`, `album`, `genre`, `releaseYear`, `durationSec` (**computed on server** from `trackTimeMillis / 1000`), `durationFormatted` (**computed on server** as `mm:ss`), `artworkUrl` (upgraded to `300x300bb`), `previewUrl`.
- **Error Mapping:** invalid/empty `q` → `400` before calling upstream; empty results → `404`; upstream 5xx, network error, or invalid JSON → `502 Bad Gateway`; timeout → `504 Gateway Timeout`.
- **Caching:** Successful responses are cached in an in-memory `Map` with `fetchedAt` timestamps for **10 minutes** (`X-Cache: MISS` on first request, `X-Cache: HIT` and `meta.cached: true` on subsequent requests).
- **Domain Enrichment on Read:** Calling `GET /api/tracks/:id?include=external` (or clicking **Load iTunes Preview** on `/tracks/:id`) enriches the track with matching iTunes album artwork and a 30-second audio preview.

---

## Postman Collection (R9)

Import both files from `postman/`:
- `postman/music-library.postman_collection.json`
- `postman/local.postman_environment.json` (`baseUrl = http://localhost:3000`)

The collection covers every R5 endpoint with `pm.test` assertions on status codes and response shapes, stores `createdTrackId` from `POST /api/tracks` into a collection variable for reuse in `GET`/`PUT`/`DELETE`, demonstrates cache HIT on the second iTunes call, and includes **7 negative tests** (`400` validation, `400` bad UUID, `404` missing UUID, `409` duplicate track, `409` delete referenced track, `400` empty external query, and `502`/`504` upstream failure).

To run the `502/504` negative test in Postman, temporarily point `ITUNES_API_BASE_URL=http://127.0.0.1:59999` (for `502`) or `ITUNES_API_TIMEOUT_MS=1` (for `504`) in `.env` and restart the server.

---

## HTML Page Routes (A2 Preserved)

All Assignment 2 EJS pages continue working on top of PostgreSQL:
- `GET /`, `GET /about`, `GET /calculator`
- `GET /tracks`, `GET /tracks/new`, `POST /tracks`, `GET /tracks/:id` (with optional `?include=external`), `GET /tracks/:id/edit`, `POST /tracks/:id`, `POST /tracks/:id/delete`

### Screenshots (A2 UI)

![Tracks list with filters and sorting](screenshots/list-filters.png)
![Form with server-side validation errors](screenshots/form-errors.png)
![Track details page](screenshots/track-details.png)
![404 Not Found page](screenshots/not-found-404.png)
![XSS escaping test with script tag](screenshots/xss-escaped.png)
