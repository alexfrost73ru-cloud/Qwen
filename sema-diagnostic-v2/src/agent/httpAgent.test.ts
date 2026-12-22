import { describe, expect, it } from 'vitest';
import { parseAgentHealth, parseAgentSnapshot } from './contract';

const health = {
  status: 'ok',
  apiVersion: 1,
  agentVersion: '0.1.0',
  platform: 'windows',
};

const baseSnapshot = {
  apiVersion: 1,
  snapshot: {
    origin: 'LIVE',
    collectedAt: '2026-01-01T00:00:00Z',
    device: { manufacturer: 'Test', model: 'Unit', os: 'Windows' },
    metrics: [
      {
        id: 'battery.0.wear-percent',
        label: 'Батарея: износ',
        value: 37,
        unit: '%',
        source: 'WMI root\\wmi',
        origin: 'LIVE',
        observedAt: '2026-01-01T00:00:00Z',
      },
    ],
    notes: [],
    batteries: [
      {
        present: true,
        designCapacityMwh: 5000,
        fullChargeCapacityMwh: 3150,
        wearPercent: 37,
        cycleCount: 612,
        status: 'discharging',
        voltageV: 11.55,
        chargeRateW: null,
        dischargeRateW: 12,
        manufacturer: 'Test',
        serialNumber: 'SN',
        chemistry: 'LiP',
      },
    ],
  },
};

describe('agent contract', () => {
  it('parses health', () => {
    expect(parseAgentHealth(health).status).toBe('ok');
  });

  it('parses a LIVE snapshot with batteries array', () => {
    const parsed = parseAgentSnapshot(baseSnapshot);
    expect(parsed.batteries).toHaveLength(1);
    expect(parsed.batteries?.[0].wearPercent).toBe(37);
  });

  it('accepts a LIVE snapshot without batteries (backward compatible)', () => {
    const withoutBatteries = {
      apiVersion: 1,
      snapshot: { ...baseSnapshot.snapshot, batteries: undefined },
    };
    expect(parseAgentSnapshot(withoutBatteries).batteries).toBeUndefined();
  });

  it('rejects a DEMO snapshot from the agent', () => {
    const demo = {
      apiVersion: 1,
      snapshot: { ...baseSnapshot.snapshot, origin: 'DEMO' },
    };
    expect(() => parseAgentSnapshot(demo)).toThrow(/не LIVE/);
  });

  it('rejects a malformed batteries array', () => {
    const bad = {
      apiVersion: 1,
      snapshot: { ...baseSnapshot.snapshot, batteries: [{ present: 'yes' }] },
    };
    expect(() => parseAgentSnapshot(bad)).toThrow(/batteries/);
  });

  it('rejects batteries that is not an array', () => {
    const bad = {
      apiVersion: 1,
      snapshot: { ...baseSnapshot.snapshot, batteries: { present: true } },
    };
    expect(() => parseAgentSnapshot(bad)).toThrow(/batteries/);
  });
});