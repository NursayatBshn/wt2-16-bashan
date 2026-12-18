import test from "node:test";
import assert from "node:assert/strict";
import { validate } from "../middlewares/validate.js";
import { trackSchema } from "../services/tracks.service.js";

function runMiddleware(middleware, body) {
  return new Promise((resolve) => {
    const req = { body };
    const res = { locals: {} };
    middleware(req, res, (err) => {
      resolve({ err: err ?? null, req, res });
    });
  });
}

test("validate accepts valid string, number, integer, date, enum, and empty optional fields", async () => {
  const schema = {
    name: { type: "string", required: true, min: 2, max: 50 },
    rating: { type: "number", required: false, min: 1, max: 10 },
    count: { type: "integer", required: true, min: 1, max: 100 },
    kind: { type: "enum", required: true, values: ["single", "album"] },
    releasedOn: {
      type: "date",
      required: true,
      min: "1900-01-01",
      max: "2027-12-31",
    },
  };

  const { err, req } = await runMiddleware(validate(schema), {
    name: "  Midnight Echo  ",
    rating: "",
    count: "12",
    kind: "album",
    releasedOn: "2026-05-15",
  });

  assert.equal(err, null);
  assert.deepEqual(req.validated, {
    name: "Midnight Echo",
    rating: null,
    count: 12,
    kind: "album",
    releasedOn: "2026-05-15",
  });
});

test("validate collects all field errors and returns 400 when required or typed values fail", async () => {
  const schema = {
    title: { type: "string", required: true, min: 2, max: 10 },
    bpm: { type: "number", required: true, min: 40, max: 240 },
    durationSec: { type: "integer", required: true, min: 1, max: 3600 },
    genre: { type: "enum", required: true, values: ["Pop", "Rock"] },
    releasedOn: { type: "date", required: true },
  };

  const { err } = await runMiddleware(validate(schema), {
    title: "A",
    bpm: "300",
    durationSec: "12.5",
    genre: "Metal",
    releasedOn: "2026-02-30",
  });

  assert.ok(err);
  assert.equal(err.status, 400);
  assert.equal(err.code, "VALIDATION_ERROR");
  assert.ok(err.errors.title);
  assert.ok(err.errors.bpm);
  assert.ok(err.errors.durationSec);
  assert.ok(err.errors.genre);
  assert.ok(err.errors.releasedOn);
});

test("validate treats empty string on numeric required fields as missing rather than 0", async () => {
  const { err } = await runMiddleware(validate(trackSchema), {
    title: "Test Track",
    artist: "Tester",
    album: "Test Album",
    genre: "Electronic",
    durationSec: "",
    bpm: "",
    releaseYear: "   ",
  });

  assert.ok(err);
  assert.equal(err.status, 400);
  assert.equal(err.errors.durationSec, "durationSec is required");
  assert.equal(err.errors.releaseYear, "releaseYear is required");
  assert.equal(err.errors.bpm, undefined);
});

test("validate normalizes valid trackSchema payload", async () => {
  const { err, req } = await runMiddleware(validate(trackSchema), {
    title: "Aurora",
    artist: "Synth Artist",
    album: "Night Lights",
    genre: "Electronic",
    durationSec: "245",
    bpm: "124.5",
    releaseYear: "2025",
  });

  assert.equal(err, null);
  assert.deepEqual(req.validated, {
    title: "Aurora",
    artist: "Synth Artist",
    album: "Night Lights",
    genre: "Electronic",
    durationSec: 245,
    bpm: 124.5,
    releaseYear: 2025,
  });
});
