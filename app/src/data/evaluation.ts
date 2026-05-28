import { assessTbRisk } from "./risk";
import { ModelEvaluation, ScreeningInput } from "./types";

type ValidationCase = ScreeningInput & {
  expectedActionable: boolean;
};

const baseCase: ScreeningInput = {
  patientCode: "",
  age: 32,
  sex: "female",
  coughWeeks: 0,
  fever: false,
  nightSweats: false,
  weightLoss: false,
  chestPain: false,
  fatigue: false,
  hemoptysis: false,
  tbContact: false,
  hivPositive: false,
  priorTb: false,
  notes: "",
};

const validationCases: ValidationCase[] = [
  { ...baseCase, expectedActionable: false },
  { ...baseCase, coughWeeks: 1, expectedActionable: false },
  { ...baseCase, coughWeeks: 3, fever: true, expectedActionable: true },
  { ...baseCase, coughWeeks: 4, nightSweats: true, weightLoss: true, expectedActionable: true },
  { ...baseCase, coughWeeks: 2, tbContact: true, expectedActionable: true },
  { ...baseCase, hivPositive: true, fever: true, expectedActionable: true },
  { ...baseCase, chestPain: true, fatigue: true, expectedActionable: false },
  { ...baseCase, hemoptysis: true, coughWeeks: 1, expectedActionable: true },
  { ...baseCase, age: 4, coughWeeks: 1, fever: true, expectedActionable: true },
  { ...baseCase, age: 70, coughWeeks: 2, fatigue: true, expectedActionable: true },
];

export function evaluateRuleModel(): ModelEvaluation {
  let truePositive = 0;
  let trueNegative = 0;
  let falsePositive = 0;
  let falseNegative = 0;

  for (const item of validationCases) {
    const prediction = assessTbRisk(item).level !== "low";
    if (prediction && item.expectedActionable) {
      truePositive += 1;
    } else if (!prediction && !item.expectedActionable) {
      trueNegative += 1;
    } else if (prediction && !item.expectedActionable) {
      falsePositive += 1;
    } else {
      falseNegative += 1;
    }
  }

  const totalCases = validationCases.length;
  return {
    accuracy: Math.round(((truePositive + trueNegative) / totalCases) * 100),
    sensitivity: Math.round((truePositive / Math.max(1, truePositive + falseNegative)) * 100),
    specificity: Math.round((trueNegative / Math.max(1, trueNegative + falsePositive)) * 100),
    totalCases,
    truePositive,
    trueNegative,
    falsePositive,
    falseNegative,
  };
}
