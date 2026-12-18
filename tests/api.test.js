import test, { before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, copyFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import app from "../app.js";

const SEED_PATH = path.resolve("data", "tracks.json");
let tempDir;
let tempDataFile;

before(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "wt2-a2-tests-"));
  tempDataFile = path.join(tempDir, "tracks.json");
});

beforeEach(async () => {
  await copyFile(SEED_PATH, tempDataFile);
  process.env.TRACKS_DATA_FILE = tempDataFile;
});

after(async () => {
  delete process.env.TRACKS_DATA_FILE;
  if (tempDir) {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("GET /api/tracks returns 200 and JSON array of 10 seed tracks", async () => {
  const res = await request(app).get("/api/tracks");
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body));
  assert.equal(res.body.length, 10);
});

test("GET /api/tracks supports search, genre filter, and sorting", async () => {
  const res = await request(app).get(
    "/api/tracks?genre=Electronic&sort=bpm&order=asc",
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 3);
  assert.deepEqual(
    res.body.map((t) => t.bpm),
    [110, 120, 128],
  );

  const searchRes = await request(app).get("/api/tracks?q=nursayat");
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.body.length, 1);
  assert.equal(searchRes.body[0].title, "Midnight Coding Session");
});

test("GET /api/tracks rejects invalid sort or order with 400 JSON", async () => {
  const badSort = await request(app).get("/api/tracks?sort=unknownField");
  assert.equal(badSort.status, 400);
  assert.equal(badSort.body.error, "ValidationError");

  const badOrder = await request(app).get("/api/tracks?order=random");
  assert.equal(badOrder.status, 400);
  assert.equal(badOrder.body.error, "ValidationError");
});

test("GET /api/tracks/:id returns 200 for existing track and 404 JSON for missing", async () => {
  const found = await request(app).get(
    "/api/tracks/a1b2c3d4-1111-4000-8000-000000000001",
  );
  assert.equal(found.status, 200);
  assert.equal(found.body.title, "Midnight Coding Session");

  const missing = await request(app).get("/api/tracks/does-not-exist");
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error, "NotFound");
  assert.ok(missing.body.message);
});

test("GET /api/calculate returns 200 for valid query and 400 JSON for invalid query", async () => {
  const ok = await request(app).get(
    "/api/calculate?bpm=120&timeSignature=4/4&bars=8",
  );
  assert.equal(ok.status, 200);
  assert.equal(ok.body.result.msPerBeat, 500);
  assert.equal(ok.body.result.totalLengthSec, 16);

  const bad = await request(app).get(
    "/api/calculate?bpm=300&timeSignature=5/4&bars=0",
  );
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error, "ValidationError");
  assert.ok(bad.body.details.bpm);
  assert.ok(bad.body.details.timeSignature);
  assert.ok(bad.body.details.bars);
});

test("GET /tracks supports pagination preserving filters and rejects invalid sort with 400 HTML", async () => {
  const page1 = await request(app).get("/tracks?page=1&limit=6");
  assert.equal(page1.status, 200);
  assert.match(page1.text, /Page 1 of 2/);
  assert.match(page1.text, /Next →/);

  const page2 = await request(app).get("/tracks?page=2&limit=6&sort=title&order=asc");
  assert.equal(page2.status, 200);
  assert.match(page2.text, /Page 2 of 2/);
  assert.match(page2.text, /sort=title/);
  assert.match(page2.text, /order=asc/);

  const invalid = await request(app).get("/tracks?sort=badField");
  assert.equal(invalid.status, 400);
  assert.match(invalid.text, /ValidationError/);
});

test("POST /tracks creates, updates, and deletes a track with 303 redirects", async () => {
  const createRes = await request(app).post("/tracks").type("form").send({
    title: "Solar Flare",
    artist: "Steppe Wave",
    album: "Almaty Nights",
    genre: "Electronic",
    durationSec: "210",
    bpm: "126",
    releaseYear: "2026",
  });

  assert.equal(createRes.status, 303);
  assert.match(createRes.headers.location, /^\/tracks\/[0-9a-f-]+\?msg=created$/);

  const createdPath = createRes.headers.location.split("?")[0];
  const detailsRes = await request(app).get(createRes.headers.location);
  assert.equal(detailsRes.status, 200);
  assert.match(detailsRes.text, /Solar Flare/);
  assert.match(detailsRes.text, /Track created successfully\./);

  const updateRes = await request(app).post(createdPath).type("form").send({
    title: "Solar Flare (Extended)",
    artist: "Steppe Wave",
    album: "Almaty Nights",
    genre: "Electronic",
    durationSec: "310",
    bpm: "128",
    releaseYear: "2026",
  });

  assert.equal(updateRes.status, 303);
  assert.equal(updateRes.headers.location, `${createdPath}?msg=updated`);

  const deleteRes = await request(app).post(`${createdPath}/delete`);
  assert.equal(deleteRes.status, 303);
  assert.equal(deleteRes.headers.location, "/tracks?msg=deleted");

  const afterDelete = await request(app).get(createdPath);
  assert.equal(afterDelete.status, 404);
});

test("POST /tracks returns 400 on validation errors and 409 on duplicate track on same album", async () => {
  const invalidRes = await request(app).post("/tracks").type("form").send({
    title: "",
    artist: "Some Artist",
    album: "Some Album",
    genre: "Electronic",
    durationSec: "200",
    bpm: "350",
    releaseYear: "2026",
  });
  assert.equal(invalidRes.status, 400);
  assert.match(invalidRes.text, /title is required/);
  assert.match(invalidRes.text, /bpm must be at most 240/);
  assert.match(invalidRes.text, /Some Artist/);

  const conflictRes = await request(app).post("/tracks").type("form").send({
    title: "  midnight coding session ",
    artist: "NURSAYAT BASHAN (253646)",
    album: "wt2 variant 16 sessions",
    genre: "Electronic",
    durationSec: "214",
    bpm: "120",
    releaseYear: "2026",
  });
  assert.equal(conflictRes.status, 409);
  assert.match(conflictRes.text, /already exists on this album/);
});

test("HTML views escape XSS payloads such as <script>alert(1)</script>", async () => {
  const xssTitle = "<script>alert(1)</script>";
  const createRes = await request(app).post("/tracks").type("form").send({
    title: xssTitle,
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
  assert.equal(detailsRes.text.includes(xssTitle), false);
});

test("GET /calculator and unknown routes return expected HTML and JSON statuses", async () => {
  const calcOk = await request(app).get(
    "/calculator?bpm=120&timeSignature=4/4&bars=8",
  );
  assert.equal(calcOk.status, 200);
  assert.match(calcOk.text, /500 ms/);

  const calcBad = await request(app).get("/calculator?bpm=10&timeSignature=4/4&bars=2");
  assert.equal(calcBad.status, 400);
  assert.match(calcBad.text, /BPM must be a number between 40 and 240/);

  const api404 = await request(app).get("/api/does-not-exist");
  assert.equal(api404.status, 404);
  assert.equal(api404.body.error, "NotFound");

  const html404 = await request(app).get("/does-not-exist");
  assert.equal(html404.status, 404);
  assert.match(html404.text, /404 NotFound/);
});
