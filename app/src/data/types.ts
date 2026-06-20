export type Sex = "female" | "male" | "other";

export type RiskLevel = "low" | "moderate" | "high";

export type DetectionCategory =
  | "low_tb_likelihood"
  | "presumptive_tb"
  | "high_risk_presumptive_tb"
  | "urgent_review";

export type SyncStatus = "pending" | "synced" | "failed";

export type CaseStatus =
  | "screened"
  | "referred"
  | "testing"
  | "confirmed"
  | "treatment_started"
  | "closed";

export type TestStatus =
  | "not_ordered"
  | "ordered"
  | "pending_result"
  | "negative"
  | "positive";

export type ScreeningInput = {
  patientCode: string;
  age: number;
  sex: Sex;
  coughWeeks: number;
  fever: boolean;
  nightSweats: boolean;
  weightLoss: boolean;
  chestPain: boolean;
  fatigue: boolean;
  hemoptysis: boolean;
  sputumProduction: boolean;
  appetiteLoss: boolean;
  shortnessOfBreath: boolean;
  swollenLymphNodes: boolean;
  tbContact: boolean;
  householdTbContact: boolean;
  hivPositive: boolean;
  diabetes: boolean;
  smokingHistory: boolean;
  malnutrition: boolean;
  pregnancy: boolean;
  crowdedExposure: boolean;
  healthcareWorkerExposure: boolean;
  priorTb: boolean;
  failedPriorTreatment: boolean;
  geneXpertAvailable: boolean;
  sputumSmearAvailable: boolean;
  chestXrayAvailable: boolean;
  notes: string;
};

export type RiskAssessment = {
  score: number;
  level: RiskLevel;
  detectionCategory: DetectionCategory;
  guidance: string;
  reasons: string[];
  redFlags: string[];
  triggeredRules: DetectionRule[];
  urgency: "routine" | "soon" | "urgent";
  followUpDays: number;
  recommendedTests: string[];
  infectionControlAdvice: string[];
  ruleVersion: string;
};

export type DetectionRule = {
  id: string;
  label: string;
  description: string;
  weight?: number;
};

export type ScreeningRecord = ScreeningInput &
  RiskAssessment & {
    id: number;
    clientId: string;
    syncStatus: SyncStatus;
    syncedAt?: string;
    createdAt: string;
    archivedAt?: string;
    caseStatus: CaseStatus;
    testStatus: TestStatus;
    followUpAt?: string;
    updatedAt?: string;
  };

export type ScreeningSummary = {
  total: number;
  high: number;
  moderate: number;
  low: number;
  archived: number;
  pending: number;
  highRiskRate: number;
  lastSevenDays: number;
  dueToday: number;
  overdue: number;
  referred: number;
  confirmed: number;
  referralCompletionRate: number;
  testingPending: number;
};

export type ScreeningTrendPoint = {
  date: string;
  total: number;
  high: number;
  moderate: number;
  low: number;
};

export type AuditEvent = {
  id: number;
  recordId: number;
  action: string;
  details: string;
  createdAt: string;
};

export type ModelEvaluation = {
  accuracy: number;
  sensitivity: number;
  specificity: number;
  ppv: number;
  npv: number;
  f1Score: number;
  balancedAccuracy: number;
  totalCases: number;
  truePositive: number;
  trueNegative: number;
  falsePositive: number;
  falseNegative: number;
  datasetName: string;
  evaluatedAt: string;
  ruleVersion: string;
};

export type FacilitySettings = {
  facilityName: string;
  facilityCode: string;
  state: string;
  lga: string;
  ward: string;
  healthWorkerName: string;
  healthWorkerRole: string;
  serverUrl: string;
  apiKeyConfigured: boolean;
  lastSyncAt: string;
  pendingSyncCount: number;
};
