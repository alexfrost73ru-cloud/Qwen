/* ============================================================
   SЁMA Diagnostic — интерфейс адаптеров данных.

   Веб-панель НЕ имеет доступа к датчикам браузера, поэтому
   сейчас работает только DemoAdapter (явно маркированный DEMO).
   Для будущего Windows Agent определён единый контракт: каждый
   адаптер возвращает Snapshot или AdapterResult с флагом origin.

   Планируемые адаптеры (реализованы как заготовки available=false):
   - WmiAdapter        (WMI/Win32_* классы, PowerShell CIM)
   - LhmAdapter        (LibreHardwareMonitor HTTP/JSON REST API)
   - SmartAdapter      (smartmontools: smartctl -j)
   - WheaAdapter       (Журнал Windows: Microsoft-Windows-WHEA-Logger)
   - EventLogAdapter   (System/Application, уровень Error/Critical)
   - BatteryAdapter    (powercfg /batteryreport, WMI BatteryFullChargedCapacity)
   ============================================================ */
import type { AdapterResult, DataOrigin } from '../engine/types';

/** Снимок всех данных системы (единая модель для панели). */
export interface SystemSnapshot {
  origin: DataOrigin;
  collectedAt: string;
  machine: MachineInfo;
  sensors: SensorBundle;
  cpuGpu: CpuGpuBundle;
  ram: RamBundle;
  disks: DiskBundle;
  battery: BatteryBundle;
  windowsLogs: LogsBundle;
}

export interface MachineInfo {
  vendor: string;
  model: string;
  serial: string;
  os: string;
  bios: string;
  uptimeHours: number;
}

export interface SensorChannel {
  id: string;
  name: string;
  value: number;
  unit: string;
  history: number[];
  warnAbove?: number;
  critAbove?: number;
  warnBelow?: number;
  critBelow?: number;
  source: string;
}

export interface SensorBundle { channels: SensorChannel[] }

export interface CoreLoad { core: number; loadPct: number; tempC: number; clockMHz: number }

export interface CpuInfo {
  name: string; cores: number; threads: number; baseClockMHz: number;
  packagePowerW?: number; throttlingReasons?: string[];
}
export interface GpuInfo {
  name: string; vramMb: number; utilizationPct: number; tempC: number;
  fanPct?: number; powerW?: number; clockMHz?: number;
}
export interface CpuGpuBundle {
  cpu: CpuInfo; cpuCores: CoreLoad[]; gpus: GpuInfo[];
}

export interface RamStick {
  slot: string; manufacturer: string; capacityGb: number; speedMTs: number; timings: string; voltage: number;
}
export interface RamBundle {
  totalGb: number; usedGb: number; sticks: RamStick[];
  configuredSpeedMTs: number; ratedSpeedMTs: number;
  xmpEnabled: boolean; memTestPassedLast?: boolean; pageFaultsPerSec: number;
}

export interface SmartAttr {
  id: number; name: string; raw: number | string; normalized: number;
  threshold: number; worsening: boolean; prefail: boolean;
}
export interface DiskInfo {
  device: string; model: string; serial: string; interface: string; capacityGb: number;
  health: 'OK' | 'WARNING' | 'BAD' | 'UNKNOWN';
  powerOnHours: number; powerCycles: number; temperatureC: number;
  reallocatedSectors: number; pendingSectors: number; uncorrectableSectors: number;
  wearLevelPct?: number; // для SSD
  hostWritesGb?: number; hostReadsGb?: number;
  attrs: SmartAttr[];
}
export interface DiskBundle { disks: DiskInfo[] }

export interface BatteryBundle {
  present: boolean; designCapacityMah: number; fullChargeCapacityMah: number;
  cycleCount?: number; wearPct: number; status: 'charging' | 'discharging' | 'full' | 'ac';
  voltage: number; rateNowMa: number; adapterWatt: number; drainAnomaly?: boolean;
}

export interface LogEntry {
  time: string; source: string; eventId: number; level: 'info' | 'warning' | 'error' | 'critical';
  message: string; category?: string;
}
export interface LogsBundle { whea: LogEntry[]; systemErrors: LogEntry[]; kernelPowerEvents: LogEntry[] }

/** Контракт адаптера. read-only: никаких записей в систему. */
export interface IDataSourceAdapter {
  readonly name: string;
  readonly origin: DataOrigin;
  /** Доступен ли источник в текущей среде. */
  isAvailable(): Promise<boolean>;
  /** Собрать снимок (только чтение!). */
  collect(): Promise<AdapterResult<SystemSnapshot>>;
}
