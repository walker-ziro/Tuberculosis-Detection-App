import { RiskAssessment, ScreeningInput } from "./types";

export function assessTbRisk(input: ScreeningInput): RiskAssessment {
  const reasons: string[] = [];
  const redFlags: string[] = [];
  const recommendedTests = new Set<string>();

  let score = 0;

  if (input.coughWeeks >= 2) {
    score += input.coughWeeks >= 4 ? 4 : 3;
    reasons.push("Persistent cough lasting 2 or more weeks");
    recommendedTests.add("Sputum AFB smear or GeneXpert");
  } else if (input.coughWeeks > 0) {
    score += 1;
    reasons.push("Recent cough");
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
    redFlags.push("Coughing blood requires urgent clinical review");
    recommendedTests.add("Urgent sputum/GeneXpert");
    recommendedTests.add("Chest X-ray if available");
  }
  if (input.tbContact) {
    score += 3;
    reasons.push("Close contact with a known TB case");
    recommendedTests.add("TB contact investigation");
  }
  if (input.hivPositive) {
    score += 3;
    reasons.push("HIV positive");
    redFlags.push("HIV positive clients have higher risk of active TB");
    recommendedTests.add("GeneXpert where available");
  }
  if (input.priorTb) {
    score += 2;
    reasons.push("Prior TB history");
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
    redFlags.push("Child under 5 with TB symptoms needs prompt assessment");
  }

  if (input.age >= 65 && score >= 4) {
    score += 1;
    redFlags.push("Older adult with TB symptoms may deteriorate faster");
  }

  let level: RiskAssessment["level"] = "low";
  let urgency: RiskAssessment["urgency"] = "routine";
  let followUpDays = 14;
  let guidance =
    "Provide routine care, counsel on symptom monitoring, and advise return if symptoms persist or worsen.";

  if (input.hemoptysis || score >= 8 || (input.coughWeeks >= 2 && coreCount >= 2)) {
    level = "high";
    urgency = "urgent";
    followUpDays = 0;
    guidance =
      "Refer today for confirmatory TB testing, apply cough etiquette/infection-control measures, and assess for emergency symptoms.";
  } else if (score >= 4 || (input.coughWeeks >= 2 && (input.tbContact || input.hivPositive))) {
    level = "moderate";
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
  }

  return {
    score,
    level,
    guidance,
    reasons,
    redFlags,
    urgency,
    followUpDays,
    recommendedTests: Array.from(recommendedTests),
  };
}
