export type Origin = 'LIVE' | 'DEMO' | 'IMPORTED';
export type Severity = 'info' | 'warning' | 'critical';
export type Confidence = 'low' | 'medium' | 'high';

export interface Metric {
  id: string;
  label: string;
  value: number;
  unit: string;
  source: string;
  origin: Origin;
  observedAt: string;
  warningAbove?: number;
  criticalAbove?: number;
  warningBelow?: number;
  criticalBelow?: number;
}

export interface Evidence {
  id: string;
  statement: string;
  source: string;
  origin: Origin;
  observedAt: string;
}

export interface Hypothesis {
  id: string;
  title: string;
  confidence: Confidence;
  rationale: string;
  verification: string[];
}

export interface Finding {
  id: string;
  title: string;
  severity: Severity;
  summary: string;
  evidence: Evidence[];
  hypotheses: Hypothesis[];
  nextSteps: string[];
}

export interface BatteryInfo {
  present: boolean;
  designCapacityMwh?: number | null;
  fullChargeCapacityMwh?: number | null;
  wearPercent?: number | null;
  cycleCount?: number | null;
  status?: string | null;
  voltageV?: number | null;
  chargeRateW?: number | null;
  dischargeRateW?: number | null;
  manufacturer?: string | null;
  serialNumber?: string | null;
  chemistry?: string | null;
}

export interface SystemSnapshot {
  origin: Origin;
  collectedAt: string;
  device: { manufacturer: string; model: string; os: string };
  metrics: Metric[];
  notes: string[];
  batteries?: BatteryInfo[] | null;
}

export interface Diagnosis {
  findings: Finding[];
  overall: Severity;
}