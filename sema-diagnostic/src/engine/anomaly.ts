/* ============================================================
   SЁMA Diagnostic — детектор аномалий (ядро вывода)
   Чистые функции: легко тестировать, используются и в DEMO,
   и в будущем — с реальными данными Windows Agent.
   ============================================================ */
import type { MetricReading, RiskLevel, ThresholdProfile } from './types';

export interface ThresholdVerdict {
  level: RiskLevel | 'ok';
  message: string;
}

/** Оценка показания относительно порогов (верхние/нижние). */
export function evaluateThreshold(reading: MetricReading): ThresholdVerdict {
  const t: ThresholdProfile | undefined = reading.threshold;
  if (!t) return { level: 'ok', message: 'Норматив не задан — оценка недоступна' };

  if (t.critAbove !== undefined && reading.value >= t.critAbove) {
    return { level: 'критический', message: `${reading.name}: ${reading.value}${reading.unit} ≥ критического порога ${t.critAbove}${t.unit}` };
  }
  if (t.warnAbove !== undefined && reading.value >= t.warnAbove) {
    return { level: 'высокий', message: `${reading.name}: ${reading.value}${reading.unit} ≥ предупреждающего порога ${t.warnAbove}${t.unit}` };
  }
  if (t.critBelow !== undefined && reading.value <= t.critBelow) {
    return { level: 'критический', message: `${reading.name}: ${reading.value}${reading.unit} ≤ критического порога ${t.critBelow}${t.unit}` };
  }
  if (t.warnBelow !== undefined && reading.value <= t.warnBelow) {
    return { level: 'высокий', message: `${reading.name}: ${reading.value}${reading.unit} ≤ предупреждающего порога ${t.warnBelow}${t.unit}` };
  }
  return { level: 'ok', message: `${reading.name} в норме` };
}

/** Линейный тренд по массиву значений (наклон через метод наименьших квадратов). */
export function trendSlope(values: number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  let sx = 0, sy = 0, sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) {
    sx += i; sy += values[i]; sxy += i * values[i]; sxx += i * i;
  }
  const denom = n * sxx - sx * sx;
  if (denom === 0) return 0;
  return (n * sxy - sx * sy) / denom;
}

/** Деградация: стабильно растущий/падающий показатель. */
export function detectDegradation(history: number[], minSlope: number): 'up' | 'down' | 'stable' {
  const slope = trendSlope(history);
  if (slope > minSlope) return 'up';
  if (slope < -minSlope) return 'down';
  return 'stable';
}

/** Простая скользящая средняя для сглаживания графиков. */
export function movingAverage(values: number[], window: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < values.length; i++) {
    const start = Math.max(0, i - window + 1);
    const slice = values.slice(start, i + 1);
    out.push(slice.reduce((a, b) => a + b, 0) / slice.length);
  }
  return out;
}

const RISK_ORDER: Record<RiskLevel, number> = {
  'низкий': 1, 'средний': 2, 'высокий': 3, 'критический': 4,
};

export function maxRisk(levels: RiskLevel[]): RiskLevel {
  if (levels.length === 0) return 'низкий';
  return levels.reduce((a, b) => (RISK_ORDER[b] > RISK_ORDER[a] ? b : a));
}

export function riskRank(level: RiskLevel): number {
  return RISK_ORDER[level];
}
