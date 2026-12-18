import { calculateTempo } from "../lib/calculator.js";
import { validateInput } from "../lib/validate.js";

export function runCalculation(rawInput = {}) {
  const validation = validateInput(rawInput);

  if (!validation.ok) {
    const err = new Error("Invalid tempo calculator input");
    err.code = "VALIDATION_ERROR";
    err.errors = validation.errors;
    throw err;
  }

  const output = calculateTempo(validation.values);

  return {
    input: validation.values,
    result: output,
    calculatedAt: new Date().toISOString(),
  };
}
