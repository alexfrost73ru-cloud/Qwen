/* ============================================================
   DemoAdapter — ИСКУССТВЕННЫЕ ДЕМО-ДАННЫЕ.
   В браузере датчики недоступны, поэтому весь снимок помечен
   origin='DEMO' и отображается с явной маркировкой «ДЕМО».
   Структура данных = контракт будущего Windows Agent.
   ============================================================ */
import type { AdapterResult } from '../engine/types';
import type { IDataSourceAdapter, SystemSnapshot } from './types';

const NOW = '2026-12-22T12:00:00+03:00';

/** Синтетическая история: базовое значение + шум + опциональный тренд. */
function hist(base: number, amp: number, n = 24, drift = 0): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const noise = Math.sin(i * 1.7) * amp * 0.5 + ((i * 37) % 13) / 13 * amp * 0.5;
    out.push(Math.round((base + drift * i + noise) * 10) / 10);
  }
  return out;
}

export function buildDemoSnapshot(): SystemSnapshot {
  return {
    origin: 'DEMO',
    collectedAt: NOW,
    machine: {
      vendor: 'ASUS (демо)',
      model: 'ZenBook UX433FA (демо-профиль)',
      serial: 'DEMO-SERIAL-0001',
      os: 'Windows 11 Pro 23H2 (сборка 22631) — демо',
      bios: 'UX433FA.308 от 2023-05-11',
      uptimeHours: 61.5,
    },
    sensors: {
      channels: [
        { id: 't-cpu-pkg', name: 'CPU Package', value: 97, unit: '°C', history: hist(78, 8, 24, 0.8), warnAbove: 85, critAbove: 95, source: 'LHM (демо)' },
        { id: 't-gpu', name: 'GPU (Iris Plus)', value: 71, unit: '°C', history: hist(64, 5), warnAbove: 83, critAbove: 90, source: 'LHM (демо)' },
        { id: 't-pch', name: 'PCH / чипсет', value: 62, unit: '°C', history: hist(58, 4), warnAbove: 80, critAbove: 90, source: 'WMI (демо)' },
        { id: 't-drive', name: 'SSD NVMe', value: 49, unit: '°C', history: hist(44, 3), warnAbove: 65, critAbove: 73, source: 'SMART (демо)' },
        { id: 'f-cpu', name: 'Вентилятор CPU', value: 4650, unit: 'об/мин', history: hist(3800, 300, 24, 35), warnBelow: 800, source: 'LHM (демо)' },
        { id: 'v-in19', name: 'Напряжение входа DC', value: 19.42, unit: 'В', history: hist(19.6, 0.15), warnBelow: 18.5, critBelow: 17.0, source: 'EC/WMI (демо)' },
        { id: 'a-batt', name: 'Ток батареи', value: -120, unit: 'мА', history: hist(-2400, 600), source: 'WMI (демо)' },
      ],
    },
    cpuGpu: {
      cpu: {
        name: 'Intel Core i5-8265U (демо)', cores: 4, threads: 8, baseClockMHz: 1600,
        packagePowerW: 27.4, throttlingReasons: [' thermal slowdown (PROCHOT)'],
      },
      cpuCores: [
        { core: 0, loadPct: 96, tempC: 97, clockMHz: 1100 },
        { core: 1, loadPct: 91, tempC: 96, clockMHz: 1150 },
        { core: 2, loadPct: 88, tempC: 95, clockMHz: 1200 },
        { core: 3, loadPct: 84, tempC: 94, clockMHz: 1250 },
        { core: 4, loadPct: 62, tempC: 92, clockMHz: 1600 },
        { core: 5, loadPct: 55, tempC: 91, clockMHz: 1700 },
        { core: 6, loadPct: 40, tempC: 89, clockMHz: 1900 },
        { core: 7, loadPct: 35, tempC: 88, clockMHz: 2000 },
      ],
      gpus: [
        { name: 'Intel UHD Graphics 620 (демо)', vramMb: 1024, utilizationPct: 34, tempC: 71, fanPct: 62, powerW: 8.2, clockMHz: 950 },
        { name: 'NVIDIA MX250 (демо)', vramMb: 2048, utilizationPct: 0, tempC: 45, powerW: 0.6, clockMHz: 210 },
      ],
    },
    ram: {
      totalGb: 8, usedGb: 7.4, sticks: [
        { slot: 'DIMM0', manufacturer: 'SK Hynix (демо)', capacityGb: 4, speedMTs: 2400, timings: '17-17-17-39', voltage: 1.2 },
        { slot: 'DIMM1 (распаяно)', manufacturer: 'Samsung (демо)', capacityGb: 4, speedMTs: 2400, timings: '17-17-17-39', voltage: 1.2 },
      ],
      configuredSpeedMTs: 1866, ratedSpeedMTs: 2400, xmpEnabled: false,
      memTestPassedLast: false, pageFaultsPerSec: 1420,
    },
    disks: {
      disks: [
        {
          device: '\\\\.\\PHYSICALDRIVE0', model: 'Samsung PM981 512GB (демо)', serial: 'DEMO-SAMSUNG-77',
          interface: 'NVMe PCIe x4', capacityGb: 512, health: 'WARNING',
          powerOnHours: 18342, powerCycles: 921, temperatureC: 49,
          reallocatedSectors: 0, pendingSectors: 0, uncorrectableSectors: 0,
          wearLevelPct: 12, hostWritesGb: 118420, hostReadsGb: 40211,
          attrs: [
            { id: 5, name: 'Reallocated Sector Count', raw: 0, normalized: 100, threshold: 10, worsening: false, prefail: true },
            { id: 177, name: 'Wear Leveling Count', raw: 88, normalized: 88, threshold: 0, worsening: true, prefail: false },
            { id: 199, name: 'CRC Errors (UDMA)', raw: 41, normalized: 99, threshold: 0, worsening: true, prefail: false },
            { id: 231, name: 'SSD Life Left', raw: 88, normalized: 88, threshold: 5, worsening: true, prefail: false },
            { id: 233, name: 'Media Wearout Indicator', raw: 12, normalized: 88, threshold: 0, worsening: true, prefail: false },
          ],
        },
        {
          device: 'E:', model: 'Seagate ST1000LM048 1TB (демо, USB)', serial: 'DEMO-SEAGATE-21',
          interface: 'USB 3.0 → SATA', capacityGb: 1000, health: 'BAD',
          powerOnHours: 21477, powerCycles: 1502, temperatureC: 43,
          reallocatedSectors: 214, pendingSectors: 37, uncorrectableSectors: 12,
          attrs: [
            { id: 5, name: 'Reallocated Sectors Count', raw: 214, normalized: 58, threshold: 36, worsening: true, prefail: true },
            { id: 197, name: 'Current Pending Sector', raw: 37, normalized: 63, threshold: 0, worsening: true, prefail: false },
            { id: 198, name: 'Uncorrectable Sector Count', raw: 12, normalized: 88, threshold: 0, worsening: true, prefail: false },
            { id: 199, name: 'UltraDMA CRC Error Count', raw: 3, normalized: 200, threshold: 0, worsening: false, prefail: false },
          ],
        },
      ],
    },
    battery: {
      present: true, designCapacityMah: 5000, fullChargeCapacityMah: 3150,
      cycleCount: 612, wearPct: 37, status: 'discharging', voltage: 11.55,
      rateNowMa: -120, adapterWatt: 65, drainAnomaly: true,
    },
    windowsLogs: {
      whea: [
        { time: '2026-12-21T20:14:03', source: 'Microsoft-Windows-WHEA-Logger', eventId: 19, level: 'warning', category: 'PCIe WHEA error', message: 'Исправленная ошибка аппаратного обеспечения: источник PCIe, устройство \\_SB.PCI0.RP01.PXSX' },
        { time: '2026-12-20T09:32:41', source: 'Microsoft-Windows-WHEA-Logger', eventId: 19, level: 'warning', category: 'PCIe WHEA error', message: 'Исправленная ошибка аппаратного обеспечения: источник PCIe, устройство \\_SB.PCI0.RP01.PXSX' },
        { time: '2026-12-18T23:05:12', source: 'Microsoft-Windows-WHEA-Logger', eventId: 18, level: 'error', category: 'Machine Check Exception', message: 'Неисправимая ошибка MCE: Bank 3, статус 0x9000004000000000 (Core: cache hierarchy)' },
      ],
      systemErrors: [
        { time: '2026-12-22T08:01:12', source: 'volmgr', eventId: 161, level: 'error', message: 'Не удалось создать том теневой копии (snapshot) — диск содержит повреждённые сектора' },
        { time: '2026-12-21T20:14:07', source: 'nvme', eventId: 11, level: 'error', message: 'Контроллер NVMe был сброшен из-за внутренней ошибки' },
        { time: '2026-12-19T14:22:55', source: 'Disk', eventId: 51, level: 'warning', message: 'Ошибка при попытку исправить повреждённый сектор на \\Device\\Harddisk0\\DR0' },
        { time: '2026-12-17T07:44:10', source: 'Application Popup', eventId: 26, level: 'error', message: 'Приложение не отвечает: svchost.exe (NetSvc)' },
      ],
      kernelPowerEvents: [
        { time: '2026-12-22T03:11:40', source: 'Microsoft-Windows-Kernel-Power', eventId: 41, level: 'critical', category: 'Kernel-Power 41', message: 'Система перезагрузилась без штатного завершения работы (код багчека 0x124 / неопределён)' },
        { time: '2026-12-15T02:40:03', source: 'Microsoft-Windows-Kernel-Power', eventId: 41, level: 'critical', category: 'Kernel-Power 41', message: 'Система перезагрузилась без штатного завершения работы' },
      ],
    },
  };
}

export class DemoAdapter implements IDataSourceAdapter {
  readonly name = 'DemoAdapter';
  readonly origin = 'DEMO' as const;

  async isAvailable(): Promise<boolean> {
    return true; // демо доступен всегда
  }

  async collect(): Promise<AdapterResult<SystemSnapshot>> {
    return {
      adapter: this.name,
      available: true,
      origin: 'DEMO',
      data: buildDemoSnapshot(),
      collectedAt: NOW,
    };
  }
}
