import { describe, it, expect } from 'vitest';
import { diagnose } from './engine';
import { demoSnapshot } from './demo';
import type { SystemSnapshot } from './domain';

const base: SystemSnapshot = {
  origin: 'DEMO',
  collectedAt: '2026-01-01T00:00:00Z',
  device: { manufacturer: 'Test', model: 'Unit', os: 'Windows' },
  metrics: [],
  notes: []
};

const metric = (overrides: Partial<SystemSnapshot['metrics'][number]> = {}) => ({
  id: 'sensor-1',
  label: 'Temperature',
  value: 70,
  unit: '°C',
  source: 'test-sensor',
  origin: 'LIVE' as const,
  observedAt: '2026-01-01T00:00:00Z',
  ...overrides
});

describe('diagnose', () => {
  it('returns no findings for an empty snapshot', () => {
    expect(diagnose(base)).toEqual({ findings: [], overall: 'info' });
  });

  it('keeps a metric without configured thresholds at info', () => {
    const s = { ...base, metrics: [metric({ value: 999 })] };
    expect(diagnose(s)).toEqual({ findings: [], overall: 'info' });
  });

  it('ignores a value inside configured thresholds', () => {
    const s = { ...base, metrics: [metric({ value: 70, warningAbove: 80 })] };
    expect(diagnose(s).findings).toHaveLength(0);
  });

  it('reports an upper warning and preserves evidence provenance', () => {
    const s = { ...base, metrics: [metric({ value: 86, warningAbove: 85, criticalAbove: 95 })] };
    const d = diagnose(s);
    expect(d.overall).toBe('warning');
    expect(d.findings[0].evidence[0].source).toBe('test-sensor');
    expect(d.findings[0].evidence[0].origin).toBe('LIVE');
  });

  it('reports lower warning thresholds inclusively', () => {
    const s = { ...base, metrics: [metric({ value: 10, warningBelow: 10, criticalBelow: 5 })] };
    expect(diagnose(s).overall).toBe('warning');
  });

  it('reports lower critical thresholds inclusively', () => {
    const s = { ...base, metrics: [metric({ value: 5, warningBelow: 10, criticalBelow: 5 })] };
    expect(diagnose(s).overall).toBe('critical');
  });

  it('prioritizes critical findings when warning and critical are mixed', () => {
    const s = { ...base, metrics: [
      metric({ id: 'warning', value: 86, warningAbove: 85, criticalAbove: 95 }),
      metric({ id: 'critical', value: 96, warningAbove: 85, criticalAbove: 95 })
    ] };
    const d = diagnose(s);
    expect(d.findings).toHaveLength(2);
    expect(d.overall).toBe('critical');
  });

  it('keeps overall critical when info and critical metrics are mixed', () => {
    const s = { ...base, metrics: [
      metric({ id: 'normal', value: 45 }),
      metric({ id: 'critical', value: 96, warningAbove: 85, criticalAbove: 95 })
    ] };
    const d = diagnose(s);
    expect(d.findings).toHaveLength(1);
    expect(d.findings[0].severity).toBe('critical');
    expect(d.overall).toBe('critical');
  });

  it('does not present an unverified hypothesis as fact', () => {
    const s = { ...base, metrics: [metric({ value: 86, warningAbove: 85 })] };
    expect(diagnose(s).findings[0].hypotheses[0].confidence).toBe('low');
  });

  it('ignores null thresholds from live JSON payloads', () => {
    const s = { ...base, metrics: [metric({
      value: 50,
      warningAbove: null as unknown as number,
      criticalAbove: null as unknown as number,
      warningBelow: null as unknown as number,
      criticalBelow: null as unknown as number
    })] };
    expect(diagnose(s)).toEqual({ findings: [], overall: 'info' });
  });

  it('keeps demo sample data explicitly marked as DEMO', () => {
    expect(demoSnapshot.origin).toBe('DEMO');
    expect(demoSnapshot.metrics.every(item => item.origin === 'DEMO')).toBe(true);
    expect(diagnose(demoSnapshot).overall).toBe('critical');
  });
});