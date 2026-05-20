export type Sex = "female" | "male" | "other";

export type RiskLevel = "low" | "moderate" | "high";

export type SyncStatus = "pending" | "synced" | "failed";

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
  tbContact: boolean;
  hivPositive: boolean;
  priorTb: boolean;
  notes: string;
};

export type RiskAssessment = {
  score: number;
  level: RiskLevel;
  guidance: string;
  reasons: string[];
  redFlags: string[];
  urgency: "routine" | "soon" | "urgent";
  followUpDays: number;
  recommendedTests: string[];
};

export type ScreeningRecord = ScreeningInput &
  RiskAssessment & {
    id: number;
    clientId: string;
    syncStatus: SyncStatus;
    syncedAt?: string;
    createdAt: string;
    archivedAt?: string;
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
};

export type ScreeningTrendPoint = {
  date: string;
  total: number;
  high: number;
  moderate: number;
  low: number;
};
