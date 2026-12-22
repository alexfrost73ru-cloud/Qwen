import { describe, expect, it, vi } from 'vitest';
import { AgentContractError, parseAgentHealth, parseAgentSnapshot } from './contract';
import { AgentConnectionError, HttpAgentClient } from './httpAgent';

const health = { status: 'ok', apiVersion: 1, agentVersion: '0.1.0', platform: 'windows' };
const snapshot = {
  apiVersion: 1,
  snapshot: {
    origin: 'LIVE',
    collectedAt: '2026-12-22T10:00:00.000Z',
    device: { manufacturer: 'Test', model: 'Machine', os: 'Windows 11' },
    metrics: [{
      id: 'cpu-temp', label: 'CPU temperature', value: 55, unit: '°C',
      source: 'LibreHardwareMonitor', origin: 'LIVE', observedAt: '2026-12-22T10:00:00.000Z'
    }],
    notes: []
  }
};

describe('HttpAgentClient', () => {
  it('checks health and accepts only LIVE snapshots', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(health), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(snapshot), { status: 200 }));
    const client = new HttpAgentClient({ fetchImpl });

    const result = await client.connect();

    expect(result.health.agentVersion).toBe('0.1.0');
    expect(result.snapshot.origin).toBe('LIVE');
    expect(fetchImpl).toHaveBeenNthCalledWith(1, 'http://127.0.0.1:8765/health', expect.objectContaining({ method: 'GET' }));
    expect(fetchImpl).toHaveBeenNthCalledWith(2, 'http://127.0.0.1:8765/snapshot', expect.objectContaining({ method: 'GET' }));
  });

  it('rejects a DEMO snapshot returned by an agent', async () => {
    const demoPayload = { ...snapshot, snapshot: { ...snapshot.snapshot, origin: 'DEMO' } };
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify(demoPayload), { status: 200 }));
    const client = new HttpAgentClient({ fetchImpl });

    await expect(client.snapshot()).rejects.toBeInstanceOf(AgentContractError);
  });

  it('reports an HTTP error without silently falling back to LIVE', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('', { status: 503 }));
    const client = new HttpAgentClient({ fetchImpl });

    await expect(client.health()).rejects.toBeInstanceOf(AgentConnectionError);
  });

  it('rejects malformed metric values', async () => {
    const invalid = structuredClone(snapshot);
    invalid.snapshot.metrics[0].value = Number.NaN;
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify(invalid), { status: 200 }));
    const client = new HttpAgentClient({ fetchImpl });

    await expect(client.snapshot()).rejects.toBeInstanceOf(AgentContractError);
  });
});

const batterySnapshot = {
  apiVersion: 1,
  snapshot: {
    ...snapshot.snapshot,
    batteries: [{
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
    }],
  },
};

describe('agent contract battery fields', () => {
  it('parses health', () => {
    expect(parseAgentHealth(health).status).toBe('ok');
  });

  it('parses a LIVE snapshot with batteries array', () => {
    const parsed = parseAgentSnapshot(batterySnapshot);
    expect(parsed.batteries).toHaveLength(1);
    expect(parsed.batteries?.[0].wearPercent).toBe(37);
  });

  it('accepts a LIVE snapshot without batteries (backward compatible)', () => {
    const withoutBatteries = {
      apiVersion: 1,
      snapshot: { ...snapshot.snapshot, batteries: undefined },
    };
    expect(parseAgentSnapshot(withoutBatteries).batteries).toBeUndefined();
  });

  it('rejects malformed batteries array entries', () => {
    const bad = {
      apiVersion: 1,
      snapshot: { ...batterySnapshot.snapshot, batteries: [{ present: 'yes' }] },
    };
    expect(() => parseAgentSnapshot(bad)).toThrow(/batteries/);
  });

  it('rejects batteries when field is not an array', () => {
    const bad = {
      apiVersion: 1,
      snapshot: { ...batterySnapshot.snapshot, batteries: { present: true } },
    };
    expect(() => parseAgentSnapshot(bad)).toThrow(/batteries/);
  });
});