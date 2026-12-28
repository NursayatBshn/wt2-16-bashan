import test, { before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import request from "supertest";
import app from "../app.js";
import { pool, closePool } from "../db/pool.js";
import * as playlistsService from "../services/playlists.service.js";
import * as itunesClient from "../services/itunes.client.js";

const SCHEMA_PATH = path.resolve("db", "schema.sql");
const SEED_PATH = path.resolve("db", "seed.sql");

const TRACK_IN_PLAYLISTS_ID = "a1b2c3d4-1111-4000-8000-000000000001";
const TRACK_UNREFERENCED_ID = "a1b2c3d4-aaaa-4000-8000-000000000010";
const PLAYLIST_EMPTY_ID = "b1b2c3d4-5555-4000-8000-000000000005";
const PLAYLIST_DEEP_FOCUS_ID = "b1b2c3d4-1111-4000-8000-000000000001";
const MISSING_UUID = "00000000-0000-4000-8000-000000000000";

let schemaSql;
let seedSql;

before(async () => {
  schemaSql = await readFile(SCHEMA_PATH, "utf-8");
  seedSql = await readFile(SEED_PATH, "utf-8");
});

beforeEach(async () => {
  await pool.query(schemaSql);
  await pool.query(seedSql);
  itunesClient.clearCache();
});

after(async () => {
  await closePool();
});

test("GET /api/tracks returns 200 with { data, meta } and supports search, filter, sort, pagination", async () => {
  const res = await request(app).get("/api/tracks");
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.equal(res.body.data.length, 10);
  assert.deepEqual(res.body.meta, { page: 1, limit: 20, total: 10 });

  const filtered = await request(app).get(
    "/api/tracks?genre=Electronic&sort=bpm&order=asc&page=1&limit=2",
  );
  assert.equal(filtered.status, 200);
  assert.deepEqual(
    filtered.body.data.map((t) => t.bpm),
    [110, 120],
  );
  assert.deepEqual(filtered.body.meta, { page: 1, limit: 2, total: 3 });

  const searchRes = await request(app).get("/api/tracks?q=nursayat");
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.body.data.length, 1);
  assert.equal(searchRes.body.data[0].title, "Midnight Coding Session");
});

test("GET /api/tracks rejects invalid sort, order, or limit > 50 with 400 JSON", async () => {
  const badSort = await request(app).get("/api/tracks?sort=unknownField");
  assert.equal(badSort.status, 400);
  assert.equal(badSort.body.error, "ValidationError");

  const badOrder = await request(app).get("/api/tracks?order=random");
  assert.equal(badOrder.status, 400);
  assert.equal(badOrder.body.error, "ValidationError");

  const badLimit = await request(app).get("/api/tracks?limit=51");
  assert.equal(badLimit.status, 400);
  assert.equal(badLimit.body.error, "ValidationError");
});

test("GET /api/tracks/:id returns 200 with related playlists (JOIN), 404 for missing UUID, and 400 for bad UUID", async () => {
  const withPlaylists = await request(app).get(
    `/api/tracks/${TRACK_IN_PLAYLISTS_ID}`,
  );
  assert.equal(withPlaylists.status, 200);
  assert.equal(withPlaylists.body.title, "Midnight Coding Session");
  assert.equal(withPlaylists.body.playlists.length, 2);

  const withoutPlaylists = await request(app).get(
    `/api/tracks/${TRACK_UNREFERENCED_ID}`,
  );
  assert.equal(withoutPlaylists.status, 200);
  assert.deepEqual(withoutPlaylists.body.playlists, []);

  const missing = await request(app).get(`/api/tracks/${MISSING_UUID}`);
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error, "NotFound");

  const invalidUuid = await request(app).get("/api/tracks/not-a-valid-uuid");
  assert.equal(invalidUuid.status, 400);
  assert.equal(invalidUuid.body.error, "ValidationError");
});

test("POST, PUT, and DELETE /api/tracks full JSON CRUD with Location header and 409 conflicts", async () => {
  const createRes = await request(app).post("/api/tracks").send({
    title: "Neon Pulse",
    artist: "Steppe Synth",
    album: "Astana Lights",
    durationSec: 225,
    genre: "Electronic",
    bpm: 124,
    releaseYear: 2026,
  });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.headers.location, `/api/tracks/${createRes.body.id}`);

  // Duplicate -> 409
  const dupRes = await request(app).post("/api/tracks").send({
    title: "neon pulse",
    artist: "STEPPE SYNTH",
    album: "astana lights",
    durationSec: 225,
    genre: "Electronic",
    bpm: 124,
    releaseYear: 2026,
  });
  assert.equal(dupRes.status, 409);
  assert.equal(dupRes.body.error, "ConflictError");

  // Update -> 200
  const updateRes = await request(app)
    .put(`/api/tracks/${createRes.body.id}`)
    .send({
      title: "Neon Pulse (Club Mix)",
      artist: "Steppe Synth",
      album: "Astana Lights",
      durationSec: 300,
      genre: "Electronic",
      bpm: 128,
      releaseYear: 2026,
    });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.body.title, "Neon Pulse (Club Mix)");
  assert.equal(updateRes.body.durationSec, 300);

  // Delete unreferenced track -> 204
  const deleteRes = await request(app).delete(
    `/api/tracks/${createRes.body.id}`,
  );
  assert.equal(deleteRes.status, 204);

  // Delete referenced track -> 409 (ON DELETE RESTRICT)
  const deleteRefRes = await request(app).delete(
    `/api/tracks/${TRACK_IN_PLAYLISTS_ID}`,
  );
  assert.equal(deleteRefRes.status, 409);
  assert.equal(deleteRefRes.body.error, "ConflictError");
});

test("GET and POST /api/tracks/:id/playlists use a two-table transaction and handle conflicts", async () => {
  const beforeList = await request(app).get(
    `/api/tracks/${TRACK_IN_PLAYLISTS_ID}/playlists`,
  );
  assert.equal(beforeList.status, 200);
  assert.equal(beforeList.body.length, 2);

  // Add unreferenced track to empty playlist -> 201 and increments tracks_count from 0 to 1
  const addRes = await request(app)
    .post(`/api/tracks/${TRACK_UNREFERENCED_ID}/playlists`)
    .send({ playlistId: PLAYLIST_EMPTY_ID, position: 1 });
  assert.equal(addRes.status, 201);
  assert.equal(addRes.body.position, 1);
  assert.equal(addRes.body.playlist.tracksCount, 1);

  // Duplicate position -> 409
  const dupPosRes = await request(app)
    .post(`/api/tracks/${TRACK_IN_PLAYLISTS_ID}/playlists`)
    .send({ playlistId: PLAYLIST_EMPTY_ID, position: 1 });
  assert.equal(dupPosRes.status, 409);

  // Unknown playlist -> 404
  const missingPlaylistRes = await request(app)
    .post(`/api/tracks/${TRACK_UNREFERENCED_ID}/playlists`)
    .send({ playlistId: MISSING_UUID, position: 2 });
  assert.equal(missingPlaylistRes.status, 404);
});

test("Transaction ROLLBACK leaves both playlist_tracks and playlists untouched when second statement fails", async () => {
  await assert.rejects(
    () =>
      playlistsService.addTrackToPlaylist(
        TRACK_UNREFERENCED_ID,
        { playlistId: PLAYLIST_EMPTY_ID, position: 1 },
        { simulateSecondStepFailure: true },
      ),
    /Simulated failure/,
  );

  const links = await pool.query(
    "SELECT COUNT(*)::int AS cnt FROM playlist_tracks WHERE playlist_id = $1",
    [PLAYLIST_EMPTY_ID],
  );
  const playlist = await pool.query(
    "SELECT tracks_count FROM playlists WHERE id = $1",
    [PLAYLIST_EMPTY_ID],
  );
  assert.equal(links.rows[0].cnt, 0);
  assert.equal(playlist.rows[0].tracks_count, 0);
});

test("GET /api/reports/playlists computes SUM duration, COUNT, AVG bpm with LEFT JOIN and date range filter", async () => {
  const res = await request(app).get("/api/reports/playlists");
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 5);

  const deepFocus = res.body.data.find((p) => p.id === PLAYLIST_DEEP_FOCUS_ID);
  assert.equal(deepFocus.trackCount, 3);
  assert.equal(deepFocus.totalDurationSec, 214 + 637 + 345);
  assert.equal(deepFocus.totalDurationFormatted, "19:56");

  // Empty playlist is preserved by LEFT JOIN with 0 duration
  const empty = res.body.data.find((p) => p.id === PLAYLIST_EMPTY_ID);
  assert.equal(empty.trackCount, 0);
  assert.equal(empty.totalDurationSec, 0);

  // Date range filter
  const filtered = await request(app).get(
    "/api/reports/playlists?from=2026-09-20&to=2026-09-21",
  );
  assert.equal(filtered.status, 200);
  assert.equal(filtered.body.data.length, 2);

  // Invalid date range -> 400
  const badRange = await request(app).get(
    "/api/reports/playlists?from=2026-09-25&to=2026-09-20",
  );
  assert.equal(badRange.status, 400);
});

test("External iTunes API: cleaned fields, cache HIT/MISS, enrichment, and 400/404/502/504 error mapping", async () => {
  let upstreamHits = 0;
  let mode = "ok";

  const mockServer = http.createServer((req, res) => {
    upstreamHits += 1;

    if (mode === "timeout") {
      // Never respond quickly so AbortSignal.timeout fires
      setTimeout(() => {
        if (!res.writableEnded) {
          res.writeHead(200);
          res.end("{}");
        }
      }, 1500);
      return;
    }
    if (mode === "500") {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Upstream exploded" }));
      return;
    }
    if (mode === "invalid-json") {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("not valid json {{{");
      return;
    }
    if (mode === "empty") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ resultCount: 0, results: [] }));
      return;
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        resultCount: 1,
        results: [
          {
            kind: "song",
            trackId: 1440857781,
            trackName: "Veridis Quo",
            artistName: "Daft Punk",
            collectionName: "Discovery",
            primaryGenreName: "Electronic",
            releaseDate: "2001-03-12T12:00:00Z",
            trackTimeMillis: 345120,
            artworkUrl100: "https://example.com/100x100bb.jpg",
            previewUrl: "https://example.com/preview.m4a",
            extraUnusedField1: "should-be-stripped",
            extraUnusedField2: "should-be-stripped",
          },
        ],
      }),
    );
  });

  await new Promise((resolve) => mockServer.listen(0, "127.0.0.1", resolve));
  const { port } = mockServer.address();
  const prevBaseUrl = process.env.ITUNES_API_BASE_URL;
  const prevTimeout = process.env.ITUNES_API_TIMEOUT_MS;
  process.env.ITUNES_API_BASE_URL = `http://127.0.0.1:${port}`;
  process.env.ITUNES_API_TIMEOUT_MS = "200";

  try {
    // 400 before calling upstream
    const badInput = await request(app).get("/api/external/itunes?q=");
    assert.equal(badInput.status, 400);
    assert.equal(upstreamHits, 0);

    // First call -> 200 MISS, <= 10 fields, computed durationSec + durationFormatted
    const first = await request(app).get("/api/external/itunes?q=Veridis+Quo");
    assert.equal(first.status, 200);
    assert.equal(first.headers["x-cache"], "MISS");
    assert.equal(first.body.meta.cached, false);
    assert.equal(upstreamHits, 1);
    const song = first.body.data[0];
    assert.ok(Object.keys(song).length <= 10);
    assert.equal(song.durationSec, 345);
    assert.equal(song.durationFormatted, "5:45");
    assert.equal(song.artworkUrl, "https://example.com/300x300bb.jpg");

    // Second call -> 200 HIT, upstreamHits stays 1
    const second = await request(app).get("/api/external/itunes?q=veridis+quo");
    assert.equal(second.status, 200);
    assert.equal(second.headers["x-cache"], "HIT");
    assert.equal(second.body.meta.cached, true);
    assert.equal(upstreamHits, 1);

    // Enrichment on read: GET /api/tracks/:id?include=external
    const enriched = await request(app).get(
      "/api/tracks/a1b2c3d4-3333-4000-8000-000000000003?include=external",
    );
    assert.equal(enriched.status, 200);
    assert.equal(enriched.body.external.itunesTrackId, 1440857781);
    assert.equal(enriched.body.external.durationSec, 345);

    // 404 when API finds nothing
    mode = "empty";
    const notFound = await request(app).get("/api/external/itunes?q=zzzzzzz");
    assert.equal(notFound.status, 404);

    // 502 on upstream 500
    mode = "500";
    const badGw500 = await request(app).get("/api/external/itunes?q=err500");
    assert.equal(badGw500.status, 502);

    // 502 on invalid JSON
    mode = "invalid-json";
    const badGwJson = await request(app).get("/api/external/itunes?q=badjson");
    assert.equal(badGwJson.status, 502);

    // 504 on timeout
    mode = "timeout";
    const timedOut = await request(app).get("/api/external/itunes?q=slow");
    assert.equal(timedOut.status, 504);
  } finally {
    if (prevBaseUrl === undefined) {
      delete process.env.ITUNES_API_BASE_URL;
    } else {
      process.env.ITUNES_API_BASE_URL = prevBaseUrl;
    }
    if (prevTimeout === undefined) {
      delete process.env.ITUNES_API_TIMEOUT_MS;
    } else {
      process.env.ITUNES_API_TIMEOUT_MS = prevTimeout;
    }
    await new Promise((resolve) => mockServer.close(resolve));
  }
});

test("A2 EJS views keep working on top of PostgreSQL (list, PRG create/update/delete, XSS escaping)", async () => {
  const page1 = await request(app).get("/tracks?page=1&limit=6");
  assert.equal(page1.status, 200);
  assert.match(page1.text, /Page 1 of 2/);

  const createRes = await request(app).post("/tracks").type("form").send({
    title: "<script>alert(1)</script>",
    artist: "XSS Tester",
    album: "Security Suite",
    genre: "Indie",
    durationSec: "180",
    bpm: "100",
    releaseYear: "2025",
  });
  assert.equal(createRes.status, 303);

  const detailsRes = await request(app).get(createRes.headers.location);
  assert.equal(detailsRes.status, 200);
  assert.ok(detailsRes.text.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.equal(detailsRes.text.includes("<script>alert(1)</script>"), false);

  const createdPath = createRes.headers.location.split("?")[0];
  const deleteRes = await request(app).post(`${createdPath}/delete`);
  assert.equal(deleteRes.status, 303);
  assert.equal(deleteRes.headers.location, "/tracks?msg=deleted");
});

test("GET /api/calculate and /calculator keep working alongside A3 routes", async () => {
  const ok = await request(app).get(
    "/api/calculate?bpm=120&timeSignature=4/4&bars=8",
  );
  assert.equal(ok.status, 200);
  assert.equal(ok.body.result.msPerBeat, 500);

  const html = await request(app).get(
    "/calculator?bpm=120&timeSignature=4/4&bars=8",
  );
  assert.equal(html.status, 200);
  assert.match(html.text, /500 ms/);
});
