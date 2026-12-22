import {
  parseAgentHealth,
  parseAgentSnapshot,
  type AgentHealthResponse
} from './contract';
import type { SystemSnapshot } from '../domain';

export interface HttpAgentOptions {
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class AgentConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AgentConnectionError';
  }
}

export class HttpAgentClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: HttpAgentOptions = {}) {
    this.baseUrl = (options.baseUrl ?? 'http://127.0.0.1:8765').replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs ?? 4000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async health(): Promise<AgentHealthResponse> {
    const payload = await this.request('/health');
    return parseAgentHealth(payload);
  }

  async snapshot(): Promise<SystemSnapshot> {
    const payload = await this.request('/snapshot');
    return parseAgentSnapshot(payload);
  }

  async connect(): Promise<{ health: AgentHealthResponse; snapshot: SystemSnapshot }> {
    const health = await this.health();
    const snapshot = await this.snapshot();
    return { health, snapshot };
  }

  private async request(path: string): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal
      });

      if (!response.ok) {
        throw new AgentConnectionError(`Windows Agent вернул HTTP ${response.status} на ${path}.`);
      }

      try {
        return await response.json() as unknown;
      } catch {
        throw new AgentConnectionError(`Windows Agent вернул некорректный JSON на ${path}.`);
      }
    } catch (error) {
      if (error instanceof AgentConnectionError) throw error;
      if (error instanceof Error && error.name === 'AbortError') {
        throw new AgentConnectionError(`Windows Agent не ответил за ${this.timeoutMs} мс.`);
      }
      throw new AgentConnectionError('Windows Agent недоступен. Проверьте запуск агента и разрешение локального подключения.');
    } finally {
      clearTimeout(timeout);
    }
  }
}
