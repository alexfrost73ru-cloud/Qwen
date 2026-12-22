/* ============================================================
   Заготовки адаптеров для будущего Windows Agent.
   Сейчас в браузерной среде недоступны (available=false).
   Контракт и план реализации зафиксированы здесь, чтобы UI
   и движок вывода не менялись при подключении реальных данных.
   ============================================================ */
import type { AdapterResult } from '../engine/types';
import type { IDataSourceAdapter, SystemSnapshot } from './types';

/** Базовый класс недоступного агента-адаптера. */
abstract class AgentBackedAdapter implements IDataSourceAdapter {
  abstract readonly name: string;
  readonly origin = 'AGENT' as const;
  /** URL локального агента (например http://127.0.0.1:47801). */
  protected agentBase = '';

  constructor(agentBase = '') {
    this.agentBase = agentBase;
  }

  async isAvailable(): Promise<boolean> {
    // Реализация: fetch(`${agentBase}/health`) с коротким таймаутом.
    return false;
  }

  async collect(): Promise<AdapterResult<SystemSnapshot>> {
    return {
      adapter: this.name,
      available: false,
      origin: this.origin,
      error: `${this.name}: Windows Agent не подключён. Данные получены не будут.`,
      data: undefined as unknown as SystemSnapshot,
      collectedAt: new Date().toISOString(),
    };
  }
}

/** WMI через PowerShell CIM: Win32_Processor, Win32_VideoController,
 *  Win32_PhysicalMemory, BatteryStatus и т.д. */
export class WmiAdapter extends AgentBackedAdapter {
  readonly name = 'WmiAdapter (WMI/CIM)';
}

/** LibreHardwareMonitor REST/JSON: /data.json — температуры, нагрузки, вентиляторы.
 *  Лицензия проекта: MPL 2.0 (см. docs/LICENSES.md). */
export class LhmAdapter extends AgentBackedAdapter {
  readonly name = 'LhmAdapter (LibreHardwareMonitor)';
}

/** smartmontools `smartctl -j /dev/...` — JSON SMART-атрибуты, здоровье, часы наработки.
 *  Лицензия: GPL v2+ (внешний процесс, распространяется отдельно). */
export class SmartAdapter extends AgentBackedAdapter {
  readonly name = 'SmartAdapter (smartmontools)';
}

/** Журнал Microsoft-Windows-WHEA-Logger (Event IDs 18/19): машинные проверки, PCIe. */
export class WheaAdapter extends AgentBackedAdapter {
  readonly name = 'WheaAdapter (WHEA-Logger)';
}

/** Журналы System/Application: Kernel-Power 41, Disk, volmgr, nvme, BugCheck 1001. */
export class EventLogAdapter extends AgentBackedAdapter {
  readonly name = 'EventLogAdapter (Event Logs)';
}

/** powercfg /batteryreport + WMI BatteryStaticData/BatteryFullChargedCapacity. */
export class BatteryAgentAdapter extends AgentBackedAdapter {
  readonly name = 'BatteryAdapter (powercfg/WMI)';
}

/** Реестр всех адаптеров для UI статуса источников. */
export const ALL_AGENT_ADAPTERS: IDataSourceAdapter[] = [
  new WmiAdapter(),
  new LhmAdapter(),
  new SmartAdapter(),
  new WheaAdapter(),
  new EventLogAdapter(),
  new BatteryAgentAdapter(),
];
