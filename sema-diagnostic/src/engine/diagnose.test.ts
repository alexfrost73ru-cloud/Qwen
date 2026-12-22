import { describe, it, expect } from 'vitest';
import { diagnose, overallRisk } from './diagnose';
import { buildDemoSnapshot } from '../adapters/demo';

describe('diagnose() on demo snapshot', () => {
  const snap = buildDemoSnapshot();
  const out = diagnose(snap);

  it('produces findings with unique ids', () => {
    expect(out.findings.length).toBeGreaterThan(0);
    const ids = out.findings.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every finding references existing evidence and has structure', () => {
    for (const f of out.findings) {
      expect(f.evidenceIds.length).toBeGreaterThan(0);
      for (const eid of f.evidenceIds) {
        expect(out.evidence.has(eid)).toBe(true);
      }
      expect(Array.isArray(f.remedies)).toBe(true);
      expect(['низкий', 'средний', 'высокий', 'критический']).toContain(f.severity);
    }
  });

  it('is deterministic across calls (evidence counter reset)', () => {
    const a = diagnose(buildDemoSnapshot());
    const b = diagnose(buildDemoSnapshot());
    expect(a.findings.map((f) => f.id)).toEqual(b.findings.map((f) => f.id));
    expect([...a.evidence.keys()]).toEqual([...b.evidence.keys()]);
  });

  it('flags the known demo anomalies: CPU overheat and battery wear', () => {
    const ids = out.findings.map((f) => f.id);
    expect(ids).toContain('F-CPU-THRMAL');
    expect(ids).toContain('F-BATT-WEAR');
    expect(ids).toContain('F-WHEA');
  });

  it('overallRisk returns the maximum severity present', () => {
    const risk = overallRisk(out.findings);
    const ranks: Record<string, number> = { 'низкий': 1, 'средний': 2, 'высокий': 3, 'критический': 4 };
    const maxSeen = Math.max(...out.findings.map((f) => ranks[f.severity]));
    expect(ranks[risk]).toBe(maxSeen);
  });

  it('overallRisk on empty findings is низкий', () => {
    expect(overallRisk([])).toBe('низкий');
  });
});
