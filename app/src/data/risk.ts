import { DetectionRule, RiskAssessment, ScreeningInput } from "./types";

export function assessTbRisk(input: ScreeningInput): RiskAssessment {
  const reasons: string[] = [];
  const redFlags: string[] = [];
  const triggeredRules: DetectionRule[] = [];
  const recommendedTests = new Set<string>();

  let score = 0;

  const addRule = (rule: DetectionRule) => {
    if (!triggeredRules.some((item) => item.id === rule.id)) {
      triggeredRules.push(rule);
    }
  };

  if (input.coughWeeks >= 2) {
    score += input.coughWeeks >= 4 ? 4 : 3;
    reasons.push("Persistent cough lasting 2 or more weeks");
    addRule({
      id: "persistent-cough",
      label: "Persistent cough rule",
      description: "Cough lasting at least 2 weeks is treated as a core TB detection signal.",
    });
    recommendedTests.add("Sputum AFB smear or GeneXpert");
  } else if (input.coughWeeks > 0) {
    score += 1;
    reasons.push("Recent cough");
    addRule({
      id: "recent-cough",
      label: "Recent cough observation",
      description: "Cough is present but has not yet reached the persistent-cough threshold.",
    });
  }

  if (input.fever) {
    score += 2;
    reasons.push("Fever");
  }
  if (input.nightSweats) {
    score += 2;
    reasons.push("Night sweats");
  }
  if (input.weightLoss) {
    score += 2;
    reasons.push("Unexplained weight loss");
  }
  if (input.chestPain) {
    score += 1;
    reasons.push("Chest pain");
  }
  if (input.fatigue) {
    score += 1;
    reasons.push("Fatigue");
  }
  if (input.hemoptysis) {
    score += 5;
    reasons.push("Hemoptysis");
    addRule({
      id: "hemoptysis-urgent",
      label: "Hemoptysis urgent rule",
      description: "Coughing blood is a red-flag symptom requiring urgent clinical review.",
    });
    redFlags.push("Coughing blood requires urgent clinical review");
    recommendedTests.add("Urgent sputum/GeneXpert");
    recommendedTests.add("Chest X-ray if available");
  }
  if (input.tbContact) {
    score += 3;
    reasons.push("Close contact with a known TB case");
    addRule({
      id: "tb-contact",
      label: "Contact investigation rule",
      description: "Close contact with a known TB case increases suspicion and referral priority.",
    });
    recommendedTests.add("TB contact investigation");
  }
  if (input.hivPositive) {
    score += 3;
    reasons.push("HIV positive");
    addRule({
      id: "hiv-tb",
      label: "HIV/TB risk rule",
      description: "HIV-positive clients require a lower threshold for TB evaluation.",
    });
    redFlags.push("HIV positive clients have higher risk of active TB");
    recommendedTests.add("GeneXpert where available");
  }
  if (input.priorTb) {
    score += 2;
    reasons.push("Prior TB history");
    addRule({
      id: "prior-tb",
      label: "Previous TB rule",
      description: "Previous TB history increases concern for recurrence or drug resistance.",
    });
    recommendedTests.add("Drug-resistance assessment if recurrent symptoms");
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
      description: "Children under 5 with TB symptoms or exposure need prompt assessment.",
    });
    redFlags.push("Child under 5 with TB symptoms needs prompt assessment");
  }

  if (input.age >= 65 && score >= 4) {
    score += 1;
    addRule({
      id: "older-adult",
      label: "Older adult risk rule",
      description: "Older adults with TB-compatible symptoms may need earlier follow-up.",
    });
    redFlags.push("Older adult with TB symptoms may deteriorate faster");
  }

  if (coreCount >= 2) {
    addRule({
      id: "multiple-core-symptoms",
      label: "Multiple core symptoms rule",
      description: "Two or more core TB symptoms increase the likelihood of presumptive TB.",
    });
  }

  let level: RiskAssessment["level"] = "low";
  let detectionCategory: RiskAssessment["detectionCategory"] = "low_tb_likelihood";
  let urgency: RiskAssessment["urgency"] = "routine";
  let followUpDays = 14;
  let guidance =
    "Provide routine care, counsel on symptom monitoring, and advise return if symptoms persist or worsen.";

  if (input.hemoptysis || score >= 8 || (input.coughWeeks >= 2 && coreCount >= 2)) {
    level = "high";
    detectionCategory = input.hemoptysis ? "urgent_review" : "high_risk_presumptive_tb";
    urgency = "urgent";
    followUpDays = 0;
    guidance =
      "Refer today for confirmatory TB testing, apply cough etiquette/infection-control measures, and assess for emergency symptoms.";
  } else if (score >= 4 || (input.coughWeeks >= 2 && (input.tbContact || input.hivPositive))) {
    level = "moderate";
    detectionCategory = "presumptive_tb";
    urgency = "soon";
    followUpDays = 7;
    guidance =
      "Arrange follow-up within 7 days and collect sputum or refer for GeneXpert testing if available.";
  }

  if (recommendedTests.size === 0 && level !== "low") {
    recommendedTests.add("Clinical review");
  }

  if (reasons.length === 0) {
    reasons.push("No TB symptoms or risk factors selected");
    addRule({
      id: "no-current-signal",
      label: "No current TB signal",
      description: "No selected symptom or risk factor currently meets the detection threshold.",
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
  };
}
