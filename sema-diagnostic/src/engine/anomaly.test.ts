import { describe, it, expect } from 'vitest';
import {
  evaluateThreshold,
  trendSlope,
  detectDegradation,
  movingAverage,
  maxRisk,
  riskRank,
} from './anomaly';
import type { MetricReading } from './types';

const reading = (over: Partial<MetricReading>): MetricReading => ({
  id: 'm1', name: 'Метрика', value: 0, unit: '°C', origin: 'DEMO', source: 'test', timestamp: '',
  ...over,
});

describe('evaluateThreshold', () => {
  it('returns ok when no threshold profile', () => {
    expect(evaluateThreshold(reading({ value: 999 })).level).toBe('ok');
  });
  it('detects critAbove', () => {
    const r = reading({ value: 100, threshold: { metric: 'm1', critAbove: 95, warnAbove: 85, unit: '°C' } });
    expect(evaluateThreshold(r).level).toBe('критический');
  });
  it('detects warnAbove before critBelow', () => {
    const r = reading({ value: 90, threshold: { metric: 'm1', warnAbove: 85, unit: '°C' } });
    expect(evaluateThreshold(r).level).toBe('высокий');
  });
  it('detects critBelow', () => {
    const r = reading({ value: 11.4, threshold: { metric: 'm1', critBelow: 11.55, unit: 'В' } });
    expect(evaluateThreshold(r).level).toBe('критический');
  });
  it('ok inside band', () => {
    const r = reading({ value: 60, threshold: { metric: 'm1', warnAbove: 85, critAbove: 95, unit: '°C' } });
    expect(evaluateThreshold(r).level).toBe('ok');
  });
});

describe('trendSlope / detectDegradation', () => {
  it('zero slope for <2 points', () => {
    expect(trendSlope([])).toBe(0);
    expect(trendSlope([42])).toBe(0);
  });
  it('positive slope for rising series', () => {
    expect(trendSlope([1, 2, 3, 4])).toBeCloseTo(1);
  });
  it('negative slope for falling series', () => {
    expect(trendSlope([4, 3, 2, 1])).toBeCloseTo(-1);
  });
  it('detectDegradation classifies up/down/stable', () => {
    expect(detectDegradation([70, 72, 74, 76], 0.3)).toBe('up');
    expect(detectDegradation([76, 74, 72, 70], 0.3)).toBe('down');
    expect(detectDegradation([70, 70.1, 69.9, 70], 0.3)).toBe('stable');
  });
});

describe('movingAverage', () => {
  it('averages with partial windows at the start', () => {
    const out = movingAverage([1, 2, 3, 4], 2);
    expect(out[0]).toBeCloseTo(1);
    expect(out[1]).toBeCloseTo(1.5);
    expect(out[3]).toBeCloseTo(3.5);
  });
  it('keeps length equal to input', () => {
    expect(movingAverage([5, 6, 7], 3)).toHaveLength(3);
  });
});

describe('maxRisk / riskRank', () => {
  it('низкий for empty list', () => {
    expect(maxRisk([])).toBe('низкий');
  });
  it('picks the highest severity', () => {
    expect(maxRisk(['низкий', 'критический', 'средний'])).toBe('критический');
    expect(maxRisk(['высокий', 'средний'])).toBe('высокий');
  });
  it('riskRank ordering is monotonic', () => {
    expect(riskRank('низкий')).toBeLessThan(riskRank('средний'));
    expect(riskRank('средний')).toBeLessThan(riskRank('высокий'));
    expect(riskRank('высокий')).toBeLessThan(riskRank('критический'));
  });
});
