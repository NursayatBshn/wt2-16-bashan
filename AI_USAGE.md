# AI Usage Declaration — Assignment 2 (A2)

**Student:** Bashan Nursayat (253646)  
**Variant:** 16 — Music Library and Playlists

## AI Tools Used
- **Antigravity**

## How AI Assisted
AI was used as an **engineering assistant and tutor** during the migration from A1 (`node:http`) to Express 5 MVC architecture:
- Explained Express 5 middleware ordering, automatic async error forwarding, and read-only `req.query` behavior.
- Helped structure the clean separation between `routes/`, `controllers/`, `services/`, `models/`, and `middlewares/`.
- Assisted with writing integration test patterns using `node:test` and `supertest`, as well as EJS escaping verification.

## What I Did Myself
- Defined the Variant 16 `Track` schema, seed catalog (`data/tracks.json` with personal record), and duplicate-track conflict business rule (`409 Conflict`).
- Organized the `a2` branch with incremental commits, implemented and verified all routes, EJS views, CSS styles, and custom middlewares.
- Ran `npm test` (all A1 and A2 tests), captured screenshots verifying filters, validation errors, details, 404, and `<script>alert(1)</script>` XSS escaping, and finalized `README.md` and PR merge (`a2-final`).
