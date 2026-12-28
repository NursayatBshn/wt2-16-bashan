# AI Usage Declaration — Assignment 3 (A3)

**Student:** Bashan Nursayat (253646)  
**Variant:** 16 — Music Library and Playlists

## AI Tools Used
- **Antigravity**

## How AI Assisted
AI was used as an **engineering assistant and tutor** during the migration to PostgreSQL and external API integration:
- Explained PostgreSQL fundamentals (`pg.Pool`, parameterized queries, `ORDER BY` whitelists, `LEFT JOIN` vs `INNER JOIN`, `ON DELETE CASCADE`/`RESTRICT`, SQLSTATE error mapping including `23001`, and `BEGIN/COMMIT/ROLLBACK` transactions with `FOR UPDATE`).
- Assisted with implementing the playlists transaction (`models/playlists.repository.js`), the `JOIN + GROUP BY + SUM` analytics report (`models/reports.repository.js`), the iTunes Search API client with timeout and in-memory `Map` caching (`services/itunes.client.js`), integration tests (`tests/api.test.js`), and the Postman collection (`postman/`).
- Helped update `README.md` with the Mermaid ER diagram and SQL documentation.

## What I Did Myself
- Installed and configured PostgreSQL and DBeaver locally, created the `wt2_user` role and `wt2_music` database, and configured `.env` and `.env.example`.
- Created the `a3` branch and implemented `db/schema.sql`, `db/seed.sql`, `db/setup.js`, `db/pool.js`, graceful shutdown in `server.js`, PostgreSQL error mapping in `middlewares/error-handler.js`, and the PostgreSQL `tracks` repository, service, and JSON CRUD endpoints.
- Reviewed all generated code, verified `npm run db:setup`, `npm test` (20 passing tests), live iTunes API caching and enrichment, and finalized the pull request to `main` and `a3-final` tag.