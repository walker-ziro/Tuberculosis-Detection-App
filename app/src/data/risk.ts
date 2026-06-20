import { DetectionRule, RiskAssessment, ScreeningInput } from "./types";

export const TB_RULE_ENGINE_VERSION = "TB Detection Rule Engine v2.1";

const RULE_REFERENCES = [
  "WHO tuberculosis screening principles",
  "National TB programme symptom-screening workflow",
  "Primary healthcare presumptive-TB referral practice",
];

export function getRuleReferences() {
  return RULE_REFERENCES;
}

export function assessTbRisk(input: ScreeningInput): RiskAssessment {
  const reasons: string[] = [];
  const redFlags: string[] = [];
  const triggeredRules: DetectionRule[] = [];
  const recommendedTests = new Set<string>();
  const infectionControlAdvice = new Set<string>();

  let score = 0;

  const addScore = (points: number, reason: string) => {
    score += points;
    reasons.push(`${reason} (+${points})`);
  };

  const addRule = (rule: DetectionRule) => {
    if (!triggeredRules.some((item) => item.id === rule.id)) {
      triggeredRules.push(rule);
    }
  };

  const recommendAvailableConfirmatoryTest = () => {
    if (input.geneXpertAvailable) {
      recommendedTests.add("GeneXpert MTB/RIF testing");
    }
    if (input.sputumSmearAvailable) {
      recommendedTests.add("Sputum AFB smear microscopy");
    }
    if (input.chestXrayAvailable) {
      recommendedTests.add("Chest X-ray if clinically indicated");
    }
    if (
      !input.geneXpertAvailable &&
      !input.sputumSmearAvailable &&
      !input.chestXrayAvailable
    ) {
      recommendedTests.add(
        "Refer to nearest facility with TB confirmatory testing",
      );
    }
  };

  if (input.coughWeeks >= 2) {
    const points = input.coughWeeks >= 4 ? 4 : 3;
    addScore(points, "Persistent cough lasting 2 or more weeks");
    addRule({
      id: "persistent-cough",
      label: "Persistent cough rule",
      description:
        "Cough lasting at least 2 weeks is treated as a core TB detection signal.",
      weight: points,
    });
    recommendAvailableConfirmatoryTest();
    infectionControlAdvice.add(
      "Provide cough etiquette advice and separate from crowded waiting areas where possible.",
    );
  } else if (input.coughWeeks > 0) {
    addScore(1, "Recent cough");
    addRule({
      id: "recent-cough",
      label: "Recent cough observation",
      description:
        "Cough is present but has not yet reached the persistent-cough threshold.",
      weight: 1,
    });
  }

  if (input.fever) {
    addScore(2, "Fever");
  }
  if (input.nightSweats) {
    addScore(2, "Night sweats");
  }
  if (input.weightLoss) {
    addScore(2, "Unexplained weight loss");
  }
  if (input.chestPain) {
    addScore(1, "Chest pain");
  }
  if (input.fatigue) {
    addScore(1, "Fatigue");
  }
  if (input.sputumProduction) {
    addScore(1, "Sputum production");
    recommendedTests.add("Sputum collection for TB testing");
  }
  if (input.appetiteLoss) {
    addScore(1, "Loss of appetite");
  }
  if (input.shortnessOfBreath) {
    addScore(2, "Shortness of breath");
    redFlags.push(
      "Shortness of breath requires clinical review for respiratory distress",
    );
  }
  if (input.swollenLymphNodes) {
    addScore(1, "Swollen lymph nodes");
    addRule({
      id: "extra-pulmonary-signal",
      label: "Extra-pulmonary symptom rule",
      description:
        "Swollen lymph nodes can be relevant in TB assessment and should be reviewed clinically.",
      weight: 1,
    });
  }
  if (input.hemoptysis) {
    addScore(5, "Hemoptysis");
    addRule({
      id: "hemoptysis-urgent",
      label: "Hemoptysis urgent rule",
      description:
        "Coughing blood is a red-flag symptom requiring urgent clinical review.",
      weight: 5,
    });
    redFlags.push("Coughing blood requires urgent clinical review");
    recommendedTests.add("Urgent sputum/GeneXpert");
    recommendedTests.add("Chest X-ray if available");
    infectionControlAdvice.add(
      "Use a mask where available and fast-track clinical review.",
    );
  }

  if (input.tbContact || input.householdTbContact) {
    const points = input.householdTbContact ? 4 : 3;
    addScore(
      points,
      input.householdTbContact
        ? "Household contact with a known TB case"
        : "Close contact with a known TB case",
    );
    addRule({
      id: "tb-contact",
      label: "Contact investigation rule",
      description:
        "Close or household contact with a known TB case increases suspicion and referral priority.",
      weight: points,
    });
    recommendedTests.add("TB contact investigation");
    recommendAvailableConfirmatoryTest();
  }
  if (input.hivPositive) {
    addScore(3, "HIV positive");
    addRule({
      id: "hiv-tb",
      label: "HIV/TB risk rule",
      description:
        "HIV-positive clients require a lower threshold for TB evaluation.",
      weight: 3,
    });
    redFlags.push("HIV positive clients have higher risk of active TB");
    recommendedTests.add("GeneXpert where available");
  }
  if (input.diabetes) {
    addScore(1, "Diabetes");
    addRule({
      id: "diabetes-risk",
      label: "Diabetes risk rule",
      description:
        "Diabetes is a recognized risk factor for TB and poorer outcomes.",
      weight: 1,
    });
  }
  if (input.smokingHistory) {
    addScore(1, "Smoking history");
  }
  if (input.malnutrition) {
    addScore(2, "Malnutrition or low BMI");
    addRule({
      id: "malnutrition-risk",
      label: "Nutrition vulnerability rule",
      description:
        "Malnutrition increases vulnerability and supports earlier follow-up.",
      weight: 2,
    });
  }
  if (input.pregnancy) {
    addScore(1, "Pregnancy");
    redFlags.push(
      "Pregnancy requires careful clinical review and safe referral planning",
    );
  }
  if (input.crowdedExposure) {
    addScore(1, "Crowded living, prison, mining, or shelter exposure");
    addRule({
      id: "crowded-exposure",
      label: "Crowded exposure rule",
      description:
        "Crowded environments increase exposure risk and support contact investigation.",
      weight: 1,
    });
  }
  if (input.healthcareWorkerExposure) {
    addScore(1, "Healthcare worker exposure");
  }
  if (input.priorTb) {
    addScore(2, "Prior TB history");
    addRule({
      id: "prior-tb",
      label: "Previous TB rule",
      description:
        "Previous TB history increases concern for recurrence or drug resistance.",
      weight: 2,
    });
    recommendedTests.add("Drug-resistance assessment if recurrent symptoms");
  }
  if (input.failedPriorTreatment) {
    addScore(3, "Previous failed/interrupted TB treatment");
    addRule({
      id: "drug-resistance-suspicion",
      label: "Drug-resistance suspicion rule",
      description:
        "Failed or interrupted prior TB treatment requires prompt drug-resistance assessment.",
      weight: 3,
    });
    redFlags.push(
      "Previous failed or interrupted TB treatment may indicate drug-resistant TB risk",
    );
    recommendedTests.add("Drug-resistance testing / GeneXpert MTB/RIF");
  }

  const coreCount = [
    input.coughWeeks >= 2,
    input.fever,
    input.nightSweats,
    input.weightLoss,
  ].filter(Boolean).length;

  if (input.age < 5 && score > 0) {
    score += 2;
    addRule({
      id: "child-under-five",
      label: "Child risk rule",
      description:
        "Children under 5 with TB symptoms or exposure need prompt assessment.",
      weight: 2,
    });
    redFlags.push("Child under 5 with TB symptoms needs prompt assessment");
  }

  if (input.age >= 65 && score >= 4) {
    score += 1;
    addRule({
      id: "older-adult",
      label: "Older adult risk rule",
      description:
        "Older adults with TB-compatible symptoms may need earlier follow-up.",
      weight: 1,
    });
    redFlags.push("Older adult with TB symptoms may deteriorate faster");
  }

  if (coreCount >= 2) {
    addRule({
      id: "multiple-core-symptoms",
      label: "Multiple core symptoms rule",
      description:
        "Two or more core TB symptoms increase the likelihood of presumptive TB.",
      weight: 0,
    });
  }

  let level: RiskAssessment["level"] = "low";
  let detectionCategory: RiskAssessment["detectionCategory"] =
    "low_tb_likelihood";
  let urgency: RiskAssessment["urgency"] = "routine";
  let followUpDays = 14;
  let guidance =
    "Provide routine care, counsel on symptom monitoring, and advise return if symptoms persist or worsen.";

  const hasHighRiskContext =
    input.hivPositive ||
    input.householdTbContact ||
    input.failedPriorTreatment ||
    input.malnutrition;

  if (
    input.hemoptysis ||
    score >= 9 ||
    (input.coughWeeks >= 2 && coreCount >= 2) ||
    (score >= 7 && hasHighRiskContext)
  ) {
    level = "high";
    detectionCategory =
      input.hemoptysis || input.shortnessOfBreath
        ? "urgent_review"
        : "high_risk_presumptive_tb";
    urgency = "urgent";
    followUpDays = 0;
    guidance =
      "Refer today for confirmatory TB testing, apply cough etiquette/infection-control measures, and assess for emergency symptoms.";
  } else if (
    score >= 4 ||
    (input.coughWeeks >= 2 &&
      (input.tbContact || input.householdTbContact || input.hivPositive))
  ) {
    level = "moderate";
    detectionCategory = "presumptive_tb";
    urgency = "soon";
    followUpDays = 7;
    guidance =
      "Arrange follow-up within 7 days and collect sputum or refer for GeneXpert testing if available.";
  }

  if (recommendedTests.size === 0 && level !== "low") {
    recommendAvailableConfirmatoryTest();
  }

  if (level !== "low") {
    infectionControlAdvice.add(
      "Educate on cough etiquette, ventilation, and avoiding close contact until reviewed.",
    );
  }

  if (reasons.length === 0) {
    reasons.push("No TB symptoms or risk factors selected");
    addRule({
      id: "no-current-signal",
      label: "No current TB signal",
      description:
        "No selected symptom or risk factor currently meets the detection threshold.",
      weight: 0,
    });
  }

  return {
    score,
    level,
    detectionCategory,
    guidance,
    reasons,
    redFlags,
    triggeredRules,
    urgency,
    followUpDays,
    recommendedTests: Array.from(recommendedTests),
    infectionControlAdvice: Array.from(infectionControlAdvice),
    ruleVersion: TB_RULE_ENGINE_VERSION,
  };
}
