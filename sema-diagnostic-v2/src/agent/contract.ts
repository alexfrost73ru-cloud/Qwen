import type { BatteryInfo, SystemSnapshot } from '../domain';

export const AGENT_API_VERSION = 1 as const;

export interface AgentHealthResponse {
  status: 'ok';
  apiVersion: typeof AGENT_API_VERSION;
  agentVersion: string;
  platform: 'windows';
}

export interface AgentSnapshotResponse {
  apiVersion: typeof AGENT_API_VERSION;
  snapshot: SystemSnapshot;
}

export class AgentContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AgentContractError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isBatteryInfo(value: unknown): value is BatteryInfo {
  return isRecord(value) && typeof value.present === 'boolean';
}

export function parseAgentHealth(value: unknown): AgentHealthResponse {
  if (
    !isRecord(value) ||
    value.status !== 'ok' ||
    value.apiVersion !== AGENT_API_VERSION ||
    typeof value.agentVersion !== 'string' ||
    value.platform !== 'windows'
  ) {
    throw new AgentContractError('Ответ health не соответствует контракту Windows Agent API v1.');
  }
  return value as unknown as AgentHealthResponse;
}

export function parseAgentSnapshot(value: unknown): SystemSnapshot {
  if (!isRecord(value) || value.apiVersion !== AGENT_API_VERSION || !isRecord(value.snapshot)) {
    throw new AgentContractError('Ответ snapshot не соответствует контракту Windows Agent API v1.');
  }

  const snapshot = value.snapshot;

  if (
    snapshot.origin !== 'LIVE' ||
    typeof snapshot.collectedAt !== 'string' ||
    !isRecord(snapshot.device) ||
    !Array.isArray(snapshot.metrics) ||
    !Array.isArray(snapshot.notes)
  ) {
    throw new AgentContractError('Агент вернул неполный снимок или источник данных не LIVE.');
  }

  for (const metric of snapshot.metrics) {
    if (
      !isRecord(metric) ||
      typeof metric.id !== 'string' ||
      typeof metric.label !== 'string' ||
      typeof metric.value !== 'number' ||
      !Number.isFinite(metric.value) ||
      typeof metric.unit !== 'string' ||
      typeof metric.source !== 'string' ||
      metric.origin !== 'LIVE' ||
      typeof metric.observedAt !== 'string'
    ) {
      throw new AgentContractError('В снимке обнаружено некорректное или не-LIVE показание.');
    }
  }

  if (snapshot.batteries !== undefined && snapshot.batteries !== null) {
    if (!Array.isArray(snapshot.batteries)) {
      throw new AgentContractError('Поле batteries присутствует, но не является массивом.');
    }
    for (const battery of snapshot.batteries) {
      if (!isBatteryInfo(battery)) {
        throw new AgentContractError('Элемент batteries не соответствует контракту.');
      }
    }
  }

  return snapshot as unknown as SystemSnapshot;
}