const ALLOWED_SIGNATURES = new Set(['4/4', '3/4', '6/8']);

export function validateInput(raw = {}) {
    const errors = {};

    // 1. BPM check
    const bpmRaw = String(raw.bpm ?? '').trim();
    const bpm = Number(bpmRaw);
    if (!bpmRaw || Number.isNaN(bpm) || bpm < 40 || bpm > 240) {
        errors.bpm = 'BPM must be a number between 40 and 240';
    }

    // 2. time signature check
    const timeSignature = String(raw.timeSignature ?? '').trim();
    if (!ALLOWED_SIGNATURES.has(timeSignature)) {
        errors.timeSignature = 'Time signature must be 4/4, 3/4, or 6/8';
    }

    // 3. bars number check
    const barsRaw = String(raw.bars ?? '').trim();
    const bars  = Number(barsRaw);
    if (!barsRaw || ! Number.isInteger(bars) || bars < 1) {
        errors.bars = 'Bars must be a positive integer (at least 1)';
    }

    const ok = Object.keys(errors).length === 0;
    return {
        ok,
        values: ok ? { bpm, timeSignature, bars } : null,
        errors,
    };
}