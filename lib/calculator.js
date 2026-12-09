const BEATS_PER_BAR = {
  "4/4": 4,
  "3/4": 3,
  "6/8": 3,
};

function round2(value) {
  return Math.round(value * 100) / 100;
}

export function calculateTempo({ bpm, timeSignature, bars }) {
  const msPerBeat = 60_000 / bpm;

  const delayQuarter = msPerBeat;
  const delayEighth = msPerBeat / 2;
  const delaySixteenth = msPerBeat / 4;
  const delayDottedEighth = delayEighth * 1.5;

  const beatsPerBar = BEATS_PER_BAR[timeSignature];
  const barLengthSec = beatsPerBar * (60 / bpm);
  const totalLengthSec = barLengthSec * bars;

  return {
    msPerBeat: round2(msPerBeat),
    delaysMs: {
      quarter: round2(delayQuarter),
      eighth: round2(delayEighth),
      sixteenth: round2(delaySixteenth),
      dottedEighth: round2(delayDottedEighth),
    },
    barLengthSec: round2(barLengthSec),
    totalLengthSec: round2(totalLengthSec),
  };
}
