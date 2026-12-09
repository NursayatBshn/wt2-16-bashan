import test from "node:test";
import assert from "node:assert/strict";
import { calculateTempo } from "../lib/calculator.js";

// 1. typical situation: 120 BPM, 4/4, 8 bars
test("120 BPM, 4/4, 8 bars", () => {
  const res = calculateTempo({ bpm: 120, timeSignature: "4/4", bars: 8 });
  assert.equal(res.msPerBeat, 500);
  assert.equal(res.delaysMs.quarter, 500);
  assert.equal(res.delaysMs.eighth, 250);
  assert.equal(res.delaysMs.sixteenth, 125);
  assert.equal(res.delaysMs.dottedEighth, 375);
  assert.equal(res.barLengthSec, 2);
  assert.equal(res.totalLengthSec, 16);
});

// 2. typical situation: 60 BPM, '4/4', 4 bars
test("60 BPM, 4/4, 4 bars", () => {
  const res = calculateTempo({ bpm: 60, timeSignature: "4/4", bars: 4 });
  assert.equal(res.msPerBeat, 1000);
  assert.equal(res.delaysMs.eighth, 500);
  assert.equal(res.barLengthSec, 4);
  assert.equal(res.totalLengthSec, 16);
});

// 3. limit value: 40 BPM
test("40 BPM, 4/4, 2 bars", () => {
  const res = calculateTempo({ bpm: 40, timeSignature: "4/4", bars: 2 });
  assert.equal(res.msPerBeat, 1500);
  assert.equal(res.delaysMs.quarter, 1500);
  assert.equal(res.barLengthSec, 6);
  assert.equal(res.totalLengthSec, 12);
});

// 4. limit value: 240 BPM
test("240 BPM, 4/4, 4 bars", () => {
  const res = calculateTempo({ bpm: 240, timeSignature: "4/4", bars: 4 });
  assert.equal(res.msPerBeat, 250);
  assert.equal(res.delaysMs.sixteenth, 62.5);
  assert.equal(res.barLengthSec, 1);
  assert.equal(res.totalLengthSec, 4);
});

// 5. time signature 3/4
test("time signature 3/4 at 90 BPM, 4 bars", () => {
  const res = calculateTempo({ bpm: 90, timeSignature: "3/4", bars: 4 });
  assert.equal(res.msPerBeat, 666.67);
  assert.equal(res.barLengthSec, 2);
  assert.equal(res.totalLengthSec, 8);
});

// 6. time signature 6/8
test("time signature 6/8 at 120 BPM, 2 bars", () => {
  const res = calculateTempo({ bpm: 120, timeSignature: "6/8", bars: 2 });
  assert.equal(res.msPerBeat, 500);
  assert.equal(res.barLengthSec, 1.5);
  assert.equal(res.totalLengthSec, 3);
});
