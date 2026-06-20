import { assessTbRisk, TB_RULE_ENGINE_VERSION } from "./risk";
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
  sputumProduction: false,
  appetiteLoss: false,
  shortnessOfBreath: false,
  swollenLymphNodes: false,
  tbContact: false,
  householdTbContact: false,
  hivPositive: false,
  diabetes: false,
  smokingHistory: false,
  malnutrition: false,
  pregnancy: false,
  crowdedExposure: false,
  healthcareWorkerExposure: false,
  priorTb: false,
  failedPriorTreatment: false,
  geneXpertAvailable: true,
  sputumSmearAvailable: true,
  chestXrayAvailable: false,
  notes: "",
};

const validationCases: ValidationCase[] = [
  { ...baseCase, expectedActionable: false },
  { ...baseCase, coughWeeks: 1, expectedActionable: false },
  { ...baseCase, coughWeeks: 3, fever: true, expectedActionable: true },
  {
    ...baseCase,
    coughWeeks: 4,
    nightSweats: true,
    weightLoss: true,
    expectedActionable: true,
  },
  { ...baseCase, coughWeeks: 2, tbContact: true, expectedActionable: true },
  { ...baseCase, hivPositive: true, fever: true, expectedActionable: true },
  { ...baseCase, chestPain: true, fatigue: true, expectedActionable: false },
  { ...baseCase, hemoptysis: true, coughWeeks: 1, expectedActionable: true },
  { ...baseCase, age: 4, coughWeeks: 1, fever: true, expectedActionable: true },
  {
    ...baseCase,
    age: 70,
    coughWeeks: 2,
    fatigue: true,
    expectedActionable: true,
  },
  {
    ...baseCase,
    householdTbContact: true,
    coughWeeks: 1,
    expectedActionable: true,
  },
  {
    ...baseCase,
    diabetes: true,
    smokingHistory: true,
    coughWeeks: 1,
    expectedActionable: false,
  },
  {
    ...baseCase,
    malnutrition: true,
    fever: true,
    weightLoss: true,
    expectedActionable: true,
  },
  {
    ...baseCase,
    priorTb: true,
    failedPriorTreatment: true,
    coughWeeks: 2,
    expectedActionable: true,
  },
  {
    ...baseCase,
    crowdedExposure: true,
    coughWeeks: 2,
    sputumProduction: true,
    expectedActionable: true,
  },
  {
    ...baseCase,
    shortnessOfBreath: true,
    fever: true,
    expectedActionable: true,
  },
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
  const sensitivity = ratio(truePositive, truePositive + falseNegative);
  const specificity = ratio(trueNegative, trueNegative + falsePositive);
  const ppv = ratio(truePositive, truePositive + falsePositive);
  const npv = ratio(trueNegative, trueNegative + falseNegative);

  return {
    accuracy: ratio(truePositive + trueNegative, totalCases),
    sensitivity,
    specificity,
    ppv,
    npv,
    f1Score: ratio(
      2 * truePositive,
      2 * truePositive + falsePositive + falseNegative,
    ),
    balancedAccuracy: Math.round((sensitivity + specificity) / 2),
    totalCases,
    truePositive,
    trueNegative,
    falsePositive,
    falseNegative,
    datasetName: "Embedded guideline-aligned validation set",
    evaluatedAt: new Date().toISOString().slice(0, 10),
    ruleVersion: TB_RULE_ENGINE_VERSION,
  };
}

function ratio(numerator: number, denominator: number) {
  return Math.round((numerator / Math.max(1, denominator)) * 100);
}
