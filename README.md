# Music Library & Playlists — Variant 16

**Course:** Web Technologies 2 (Back End) · Assignment 2 (A2)  
**Variant:** 16 — Music Library and Playlists  
**Student:** Bashan Nursayat (253646)

## Installation & Running

This application uses **Express 5** (`express`) and **EJS** (`ejs`) as runtime dependencies, and **Supertest** (`supertest`) as a dev dependency so integration tests can exercise Express routes and EJS views directly against the exported `app` without binding a TCP port. The A1 calculator logic (`lib/calculator.js`, `lib/validate.js`) and its tests (`tests/calculator.test.js`) remain intact.

1. Clone the repository:
   ```bash
   git clone https://github.com/NursayatBshn/wt2-16-bashan.git
   cd wt2-16-bashan
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. (Optional) Configure environment variables based on `.env.example`:
   ```bash
   cp .env.example .env
   ```
4. Start the server:
   ```bash
   npm start
   ```
   Or run in watch mode during development:
   ```bash
   npm run dev
   ```
5. Run all unit and integration tests:
   ```bash
   npm test
   ```

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Port on which the HTTP server listens |

## Project Structure

- `app.js` / `server.js`: Express app setup exported separately from HTTP port binding
- `routes/`: `pages.routes.js`, `tracks.routes.js`, `calculator.routes.js`, `api.routes.js`
- `controllers/`: `pages.controller.js`, `tracks.controller.js`, `calculator.controller.js`
- `services/`: `tracks.service.js`, `calculator.service.js` (business rules and query logic; no HTTP or `fs` access)
- `models/`: `tracks.repository.js` (reads/writes `data/tracks.json` via `fs/promises` and a write queue)
- `middlewares/`: `logger.js`, `validate.js`, `load-item.js`, `not-found.js`, `error-handler.js`
- `views/`: EJS layout partials (`partials/header.ejs`, `partials/footer.ejs`), `home.ejs`, `about.ejs`, `calculator.ejs`, `error.ejs`, and `tracks/` (`list.ejs`, `show.ejs`, `form.ejs`)
- `public/`: `style.css`
- `lib/`: `calculator.js`, `validate.js` from A1
- `data/tracks.json`: Seed dataset with 10 tracks (including student record)
- `tests/`: `calculator.test.js` (A1), `validate.test.js`, `api.test.js`

## HTML Page Routes

| Method | Path | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Home page with domain summary, stats, and links | `200` |
| `GET` | `/tracks` | Paginated tracks list with search (`?q=`), genre filter (`?genre=`), sort (`?sort=&order=`), and `?page=&limit=` | `200`, `400` |
| `GET` | `/tracks/new` | Empty form to create a new track | `200` |
| `POST` | `/tracks` | Validates and creates a track, redirects via PRG (`303`) to `/tracks/:id?msg=created` | `303`, `400`, `409` |
| `GET` | `/tracks/:id` | Track details page with edit/delete actions | `200`, `404` |
| `GET` | `/tracks/:id/edit` | Pre-filled form to edit an existing track | `200`, `404` |
| `POST` | `/tracks/:id` | Validates and updates a track, redirects via PRG (`303`) to `/tracks/:id?msg=updated` | `303`, `400`, `404`, `409` |
| `POST` | `/tracks/:id/delete` | Deletes a track after browser confirmation, redirects via PRG (`303`) to `/tracks?msg=deleted` | `303`, `404` |
| `GET` | `/calculator` | A1 Tempo & Delay Calculator rendered with EJS | `200`, `400` |
| `GET` | `/about` | Student name, ID, variant, and domain overview | `200` |

## Read-Only JSON Endpoints

| Method | Path | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tracks` | Returns JSON array of tracks; supports `?q=`, `?genre=`, `?sort=`, `?order=`, and optional `?page=&limit=` | `200`, `400` |
| `GET` | `/api/tracks/:id` | Returns a single track object or `{ "error": "NotFound", "message": "..." }` | `200`, `404` |
| `GET` | `/api/calculate` | Calculates tempo & delay from `?bpm=&timeSignature=&bars=` | `200`, `400` |

Allowed `sort` fields: `title`, `artist`, `durationSec`, `releaseYear`, `bpm`, `createdAt`. Allowed `order` values: `asc`, `desc`. Any other `sort` or `order` value returns `400`.

## Business Rule

In `services/tracks.service.js`, both `createTrack` and `updateTrack` enforce **album-level track uniqueness**:
- The composite key `(title, artist, album)` is normalized (trimmed and lowercased) and checked against all existing tracks (excluding the track's own `id` during updates).
- Attempting to create or rename a track to match an existing track by the same artist on the same album throws a `CONFLICT` domain error, which the central error handler maps to **`409 Conflict`** (re-rendering the track form with the error banner and entered values on HTML requests, or returning `{ "error": "ConflictError", ... }` on `/api/` requests).

## Screenshots

![Tracks list with filters and sorting](screenshots/list-filters.png)
![Form with server-side validation errors](screenshots/form-errors.png)
![Track details page](screenshots/track-details.png)
![404 Not Found page](screenshots/not-found-404.png)
![XSS escaping test with script tag](screenshots/xss-escaped.png)

## Decisions Made

- **Strict MVC + Service + Repository layering:** Routes only bind middleware and controller handlers; controllers delegate to services and choose `res.render`/`res.redirect` vs `res.json`; services enforce domain rules without touching `req`, `res`, or HTTP status codes; and `models/tracks.repository.js` isolates all `fs/promises` I/O so Assignment 3 can swap in PostgreSQL without changing controllers or views.
- **Separated `app.js` and `server.js`:** Exporting the configured Express app separately lets `node:test` + Supertest run full HTTP and EJS integration tests in-process without opening a listening socket.
- **Reusable middleware chain:** Implemented custom `logger`, `validate(schema)` (reused by both create and update), `loadItem`, `notFound`, and a single four-parameter `errorHandler` registered in the required Express 5 order.
- **Serialized file persistence:** Retained the `writeQueue` promise chain in `models/tracks.repository.js` so concurrent writes to `data/tracks.json` never overwrite each other.
