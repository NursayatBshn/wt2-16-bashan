import * as calculatorService from "../services/calculator.service.js";

export function calculatorPage(req, res) {
  const hasParams =
    req.query.bpm !== undefined ||
    req.query.timeSignature !== undefined ||
    req.query.bars !== undefined;

  if (!hasParams) {
    return res.render("calculator", {
      title: "Tempo & Delay Calculator",
      values: { bpm: 120, timeSignature: "4/4", bars: 8 },
      result: null,
      errors: {},
      formError: null,
    });
  }

  res.locals.formContext = {
    view: "calculator",
    title: "Tempo & Delay Calculator",
  };

  const calculation = calculatorService.runCalculation(req.query);

  return res.render("calculator", {
    title: "Tempo & Delay Calculator",
    values: calculation.input,
    result: calculation.result,
    errors: {},
    formError: null,
  });
}

export function calculateJson(req, res) {
  const calculation = calculatorService.runCalculation(req.query);
  res.status(200).json(calculation);
}
