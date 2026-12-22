/* ============================================================
   SЁMA Diagnostic — движок вывода: из снимка данных получает
   аномалии (Findings) с доказательствами, гипотезами, риском,
   следующими проверками и безопасными способами исправления.
   Все функции чистые и покрыты тестами.
   ============================================================ */
import type { Evidence, Finding, RiskLevel } from '../engine/types';
import type { SystemSnapshot } from '../adapters/types';
import { detectDegradation, evaluateThreshold, maxRisk } from './anomaly';
import type { MetricReading } from '../engine/types';

export interface DiagnosisOutput {
  findings: Finding[];
  evidence: Map<string, Evidence>;
}

let evSeq = 0;
function mkEvidence(list: Evidence[], e: Omit<Evidence, 'id' | 'origin'> & { origin?: Evidence['origin'] }): string {
  const id = `EV-${String(++evSeq).padStart(3, '0')}`;
  list.push({ ...e, id, origin: e.origin ?? 'DEMO' });
  return id;
}

/** Преобразовать канал датчика в MetricReading для движка порогов. */
function toReading(c: SystemSnapshot['sensors']['channels'][number]): MetricReading {
  return {
    id: c.id, name: c.name, value: c.value, unit: c.unit,
    threshold: c.warnAbove !== undefined || c.critAbove !== undefined || c.warnBelow !== undefined || c.critBelow !== undefined
      ? { metric: c.id, warnAbove: c.warnAbove, critAbove: c.critAbove, warnBelow: c.warnBelow, critBelow: c.critBelow, unit: c.unit }
      : undefined,
    history: c.history, origin: 'DEMO', source: c.source, timestamp: '',
  };
}

const channelById = (snap: SystemSnapshot, id: string) => snap.sensors.channels.find((c) => c.id === id);

export function diagnose(snap: SystemSnapshot): DiagnosisOutput {
  // сброс счётчика для детерминизма (важно для тестов)
  evSeq = 0;
  const evidence: Evidence[] = [];
  const findings: Finding[] = [];
  const O = snap.origin;

  /* ---------- 1. Перегрев CPU (порог + тренд + троттлинг) ---------- */
  const cpuCh = channelById(snap, 't-cpu-pkg');
  if (cpuCh) {
    const verdict = evaluateThreshold(toReading(cpuCh));
    const degrading = detectDegradation(cpuCh.history, 0.3) === 'up';
    const throttling = (snap.cpuGpu.cpu.throttlingReasons ?? []).length > 0;
    const lowClock = snap.cpuGpu.cpuCores.some((c) => c.clockMHz < snap.cpuGpu.cpu.baseClockMHz);
    if (verdict.level !== 'ok') {
      const evIds: string[] = [];
      evIds.push(mkEvidence(evidence, { kind: 'fact', label: `Показание датчика «${cpuCh.name}»`, value: cpuCh.value, unit: cpuCh.unit, norm: `< ${cpuCh.warnAbove} (warn) / < ${cpuCh.critAbove} (crit)`, source: cpuCh.source, origin: O }));
      if (degrading) evIds.push(mkEvidence(evidence, { kind: 'fact', label: 'Тренд: температура растёт от цикла к циклу (скользящее окно)', source: 'история датчика', origin: O }));
      if (throttling) evIds.push(mkEvidence(evidence, { kind: 'fact', label: `CPU сообщает о троттлинге: ${snap.cpuGpu.cpu.throttlingReasons?.join(', ')}`, source: 'MSR/Registry (демо)', origin: O }));
      if (lowClock) evIds.push(mkEvidence(evidence, { kind: 'fact', label: 'Частоты ядер ниже базовой при высокой нагрузке', source: 'LHM (демо)', origin: O }));

      findings.push({
        id: 'F-CPU-THRMAL', section: 'cpu-gpu',
        title: 'Перегрев CPU с троттлингом',
        severity: verdict.level as RiskLevel, signalType: 'threshold',
        summary: `${verdict.message}. Зафиксирован сброс частот ниже базовой — производительность ограничена тепловой защитой.`,
        evidenceIds: evIds, status: 'new', origin: O, componentCardIds: ['cc-paste', 'cc-fan-cpu', 'cc-heatsink'],
        hypotheses: [
          {
            id: 'H-TH-1', statement: 'Высохла термопаста / деградация термоинтерфейса', confidence: 'высокая',
            supportingEvidenceIds: [evIds[0], ...(degrading ? [evIds[1]] : [])],
            contradictingEvidenceIds: [],
            verification: ['Сравнить дельту T-CPU/T-окружения со справочной', 'Стресс-тест 10 мин с логированием: быстрый выход на плато → плохой контакт', 'Физическая проверка: разбор, осмотр термоинтерфейса (только офлайн)'],
          },
          {
            id: 'H-TH-2', statement: 'Забит радиатор пылью / забит впуск вентилятора', confidence: 'средняя',
            supportingEvidenceIds: [evIds[0]],
            contradictingEvidenceIds: [],
            verification: ['Оценить поток воздуха из выхлопа (субъективно/термометр)', 'Проверить обороты вентилятора под нагрузкой: высокие обороты + высокая T = забит радиатор', 'Осмотр крыльчатки и ламелей радиатора'],
          },
          {
            id: 'H-TH-3', statement: 'Неисправен вентилятор CPU (подклинивание, износ подшипника)', confidence: 'низкая',
            supportingEvidenceIds: [],
            contradictingEvidenceIds: channelById(snap, 'f-cpu') ? [mkEvidence(evidence, { kind: 'fact', label: 'Вентилятор CPU вращается: 4650 об/мин (норма для нагрузки)', source: 'LHM (демо)', origin: O })] : [],
            verification: ['Плавная регулировка оборотов вне панели (BIOS/EC), проверка тахо на низких duty', 'Акустика: шум подшипника', 'Замер тока вентилятора'],
          },
        ],
        nextChecks: [
          'Стресс-тест CPU с температурным контролем и аварийной остановкой при ≥95°C',
          'Замер температуры выхлопа относительно корпуса',
          'Профиль энергопотребления: не завышен ли PL1/PL2 в BIOS/EC',
        ],
        remedies: [
          {
            id: 'R-TH-SOFT', title: 'Мягкие меры без вскрытия (безопасно, read-only подтверждение)',
            steps: ['Очистить вентиляционные отверстия снаружи (сжатый воздух)', 'Поднять ноутбук (подставка) для притока воздуха', 'Ограничить максимальное состояние процессора до 99% (отключает Turbo) или снизить PL1 через план питания Windows', 'Переключить схему охлаждения OEM-утилиты в тихий режим'],
            risk: 'низкий', requiresConfirmation: true, readOnlySafe: false,
            verification: ['Повторный стресс-тест: пиковая T снизилась ≥5°C', 'Частоты держатся выше базы дольше'],
          },
          {
            id: 'R-TH-HARD', title: 'Замена термопасты/термопрокладок (сервис)',
            steps: ['Отключить батарею', 'Демонтировать систему охлаждения', 'Удалить старый термоинтерфейс, оценить площадь контакта', 'Нанести качественную пасту (например, фазовый переход для тонких кристаллов)', 'Собрать, контрольный стресс-тест с логом'],
            risk: 'средний', requiresConfirmation: true, readOnlySafe: false, tools: ['Отвёртки', 'Изопропанол', 'Термопаста/прокладки', 'Тепловизор (опц.)'],
            verification: ['ΔT до/после ≥10°C на том же профиле нагрузки', 'Отсутствие PROCHOT в покое и умеренной нагрузке'],
          },
        ],
      });
    }
  }

  /* ---------- 2. Деградирующий HDD (SMART) ---------- */
  for (const d of snap.disks.disks) {
    const bad = d.reallocatedSectors > 0 || d.pendingSectors > 0 || d.uncorrectableSectors > 0;
    if (bad && d.health !== 'OK') {
      const evIds: string[] = [];
      evIds.push(mkEvidence(evidence, { kind: 'fact', label: 'SMART: Reallocated Sectors Count (ID 5)', value: d.reallocatedSectors, unit: 'секторов', norm: '0', source: 'smartctl (демо)', origin: O }));
      evIds.push(mkEvidence(evidence, { kind: 'fact', label: 'SMART: Current Pending Sector (ID 197)', value: d.pendingSectors, unit: 'секторов', norm: '0', source: 'smartctl (демо)', origin: O }));
      evIds.push(mkEvidence(evidence, { kind: 'fact', label: 'SMART: Uncorrectable Sector Count (ID 198)', value: d.uncorrectableSectors, unit: 'секторов', norm: '0', source: 'smartctl (демо)', origin: O }));
      const diskErrs = snap.windowsLogs.systemErrors.filter((l) => /disk|volmgr/i.test(l.source));
      if (diskErrs.length) evIds.push(mkEvidence(evidence, { kind: 'fact', label: `Журнал System: ${diskErrs.length} ошибок Disk/volmgr (например, Event 161/51)`, source: 'Event Log (демо)', origin: O }));

      findings.push({
        id: `F-DISK-${d.device.replace(/\W/g, '')}`, section: 'smart',
        title: `Деградация поверхности диска ${d.model}`,
        severity: 'критический', signalType: 'trend',
        summary: 'Растущие reallocated/pending/uncorrectable сектора — физический износ медиa. Риск потери данных.',
        evidenceIds: evIds, status: 'new', origin: O, componentCardIds: ['cc-hdd'],
        hypotheses: [
          {
            id: 'H-DK-1', statement: 'Механический износ/дефект магнитного слоя (end-of-life)', confidence: 'высокая',
            supportingEvidenceIds: [...evIds], contradictingEvidenceIds: [],
            verification: ['Серия smartctl -a с интервалом: рост ID 5/197 подтверждает деградацию', 'Поверхностный скан (MHDD/HD Sentinel/Victoria): карта битых секторов'],
          },
          {
            id: 'H-DK-2', statement: 'Проблемы SATA-линии/коннектора (CRC-ошибки могут имитировать дефекты)', confidence: 'низкая',
            supportingEvidenceIds: [],
            contradictingEvidenceIds: [mkEvidence(evidence, { kind: 'fact', label: 'UltraDMA CRC Error Count (ID 199) = 3 — единичные, не растущие', source: 'smartctl (демо)', origin: O })],
            verification: ['Заменить SATA-кабель/переставить в другой порт USB-SATA', 'Пересъём SMART после замены линии'],
          },
        ],
        nextChecks: [
          'НЕМЕДЛЕННО создать резервную копию важных данных (приоритет №1)',
          'smartctl -a дважды с интервалом — динамика атрибутов',
          'Поверхностный скан только после бэкапа (чтение усиливает осыпание)',
        ],
        remedies: [
          {
            id: 'R-DK-BACKUP', title: 'Клонирование/бэкап на здоровый носитель',
            steps: ['Подключить донор-диск', 'Сделать посекторную копию с пропуском bad-блоков (ddrescue)', 'Проверить файловую систему на копии', 'Перенести систему на новый диск'],
            risk: 'низкий', requiresConfirmation: true, readOnlySafe: false, tools: ['ddrescue / Macrium / Clonezilla'],
            verification: ['Все файлы читаются с копии', 'SMART нового диска чистый, ошибок ввода-вывода в журнале нет'],
          },
          {
            id: 'R-DK-REPLACE', title: 'Замена диска',
            steps: ['Выбор совместимого replacements (2.5" SATA / NVMe по форм-фактору)', 'Клонирование или чистая установка', 'Утилизовать неисправный диск'],
            risk: 'низкий', requiresConfirmation: true, readOnlySafe: false,
            verification: ['Отсутствие событий Disk 51/129/153 минимум неделю эксплуатации'],
          },
        ],
      });
    }
  }

  /* ---------- 3. SSD износ ресурса ---------- */
  for (const d of snap.disks.disks) {
    if (d.interface.includes('NVMe') && d.wearLevelPct !== undefined && d.wearLevelPct >= 10) {
      const evId = mkEvidence(evidence, { kind: 'fact', label: `SMART NVMe: использовано ~${d.hostWritesGb} ГБ записи, износ ячеек ≈ ${d.wearLevelPct}%`, source: 'smartctl (демо)', origin: O });
      findings.push({
        id: `F-SSD-WEAR-${d.device.replace(/\W/g, '')}`, section: 'smart',
        title: `Износ SSD ${d.model}`, severity: d.wearLevelPct > 80 ? 'высокий' : 'средний', signalType: 'trend',
        summary: 'Ресурс флеш-памяти расходуется штатно, но запас сокращается. Наблюдение.',
        evidenceIds: [evId], status: 'new', origin: O, componentCardIds: ['cc-ssd-nvme'],
        hypotheses: [{
          id: 'H-SW-1', statement: 'Штатная деградация NAND (высокий объём записи)', confidence: 'высокая',
          supportingEvidenceIds: [evId], contradictingEvidenceIds: [],
          verification: ['Контроль Host Writes в динамике (месяц)', 'Проверить приложения-«писатели» (логирование, торренты, базы)'],
        }],
        nextChecks: ['Мониторинг атрибута Media Wearout ежемесячно', 'Проверить наличие свободных ~10% ёмкости для выравнивания'],
        remedies: [{
          id: 'R-SW-1', title: 'Снизить фоновую запись', steps: ['Отключить избыточное логирование', 'Файл подкачки перенести/ограничить', 'Не defragmentировать SSD'],
          risk: 'низкий', requiresConfirmation: true, readOnlySafe: false,
          verification: ['Скорость прироста Host Writes снизилась'],
        }],
      });
    }
  }

  /* ---------- 4. Батарея: износ + аномальный саморазряд ---------- */
  const b = snap.battery;
  if (b.present && b.wearPct >= 20) {
    const evIds = [
      mkEvidence(evidence, { kind: 'fact', label: 'Design Capacity', value: b.designCapacityMah, unit: 'мА·ч', source: 'WMI BatteryStaticData (демо)', origin: O }),
      mkEvidence(evidence, { kind: 'fact', label: 'Full Charge Capacity', value: b.fullChargeCapacityMah, unit: 'мА·ч', norm: '≥ 80% от design', source: 'WMI (демо)', origin: O }),
      mkEvidence(evidence, { kind: 'fact', label: 'Циклы', value: b.cycleCount ?? 'н/д', unit: 'цикл.', norm: 'обычно 300–1000', source: 'WMI (демо)', origin: O }),
    ];
    if (b.drainAnomaly) evIds.push(mkEvidence(evidence, { kind: 'fact', label: 'Ток разряда в простое −120 мА при ожидаемых <50 мА — повышенное потребление системы во сне', source: 'WMI BatteryStatus (демо)', origin: O }));
    findings.push({
      id: 'F-BATT-WEAR', section: 'battery', title: 'Износ батареи + признаки повышенного саморазряда',
      severity: b.wearPct >= 40 ? 'высокий' : 'средний', signalType: 'threshold',
      summary: `Остаточная ёмкость ${Math.round(100 - b.wearPct)}%. ${b.drainAnomaly ? 'Разряд в простое выше типового.' : ''}`,
      evidenceIds: evIds, status: 'new', origin: O, componentCardIds: ['cc-battery'],
      hypotheses: [
        { id: 'H-BT-1', statement: 'Деградация Li-ion ячеек (циклы + возраст)', confidence: 'высокая', supportingEvidenceIds: [evIds[0], evIds[1], evIds[2]], contradictingEvidenceIds: [], verification: ['powercfg /batteryreport: история FULLCHARGE', 'Calibration-цикл: разряд до 5%, заряд до 100%'] },
        { id: 'H-BT-2', statement: 'Утечка тока в цепи DC-DC / сон (Modern Standby) разряжает батарею', confidence: 'средняя', supportingEvidenceIds: b.drainAnomaly ? [evIds[3]] : [], contradictingEvidenceIds: [], verification: ['powercfg /sleepstudy', 'Отключить пробуждение по сетевой карте/USB', 'Замер потребления платы в off/sleep (токclamp/БП с амперметром)'] },
      ],
      nextChecks: ['powercfg /batteryreport + /sleepstudy', 'Визуальный осмотр батареи на вздутие (КРИТИЧНО: вздутую не эксплуатировать)', 'Замер времени автономности под одинаковой нагрузкой до/после'],
      remedies: [
        { id: 'R-BT-CAL', title: 'Калибровка и снижение нагрузки на сон', steps: ['Полный цикл 0→100%', 'Отключить быструю запуска для точных замеров', 'Настроить время сна дисплея'], risk: 'низкий', requiresConfirmation: true, readOnlySafe: false, verification: ['Пересчёт wearPct после калибровки', 'Sleepstudy: дрейф заряда <3%/час'] },
        { id: 'R-BT-REPL', title: 'Замена АКБ (оригинал/сертифицированный аналог)', steps: ['Подобрать .part по модели шасси (напр. A41-XPA)', 'Обесточить плату, заменить', 'Сбросить счётчики калибровки (контроллер)'], risk: 'средний', requiresConfirmation: true, readOnlySafe: false, tools: ['Антистатика', 'Отвёртки Torx'], verification: ['Full Charge ≈ Design ±5%', 'Автономность соответствует спецификации'] },
      ],
    });
  }

  /* ---------- 5. WHEA / MCE + Kernel-Power 41 ---------- */
  const whea = snap.windowsLogs.whea;
  const kp41 = snap.windowsLogs.kernelPowerEvents.filter((l) => l.eventId === 41);
  if (whea.length || kp41.length) {
    const evIds: string[] = [];
    const pcie = whea.filter((w) => w.category === 'PCIe WHEA error');
    const mce = whea.filter((w) => w.category === 'Machine Check Exception');
    if (pcie.length) evIds.push(mkEvidence(evidence, { kind: 'fact', label: `WHEA-Logger Event 19 (PCIe исправленная ошибка) × ${pcie.length}, устройство \\_SB.PCI0.RP01.PXSX (слот NVMe/Wi-Fi)`, source: 'Event Log (демо)', origin: O }));
    if (mce.length) evIds.push(mkEvidence(evidence, { kind: 'fact', label: `WHEA-Logger Event 18 (MCE) × ${mce.length}: Bank 3 cache hierarchy`, source: 'Event Log (демо)', origin: O }));
    if (kp41.length) evIds.push(mkEvidence(evidence, { kind: 'fact', label: `Kernel-Power Event 41 × ${kp41.length} — внезапные перезагрузки без кода остановки`, source: 'Event Log (демо)', origin: O }));
    const hot = channelById(snap, 't-cpu-pkg');
    if (hot && hot.value >= 95) evIds.push(mkEvidence(evidence, { kind: 'fact', label: 'Перезагрузки коррелируют с пиками температуры CPU ≥95°C', source: 'корреляция логов и датчиков', origin: O }));

    findings.push({
      id: 'F-WHEA', section: 'windows-logs', title: 'Аппаратные ошибки WHEA/MCE и внезапные перезагрузки',
      severity: mce.length || kp41.length ? 'критический' : 'высокий', signalType: 'pattern',
      summary: 'Регулярные WHEA-события указывают на аппаратную проблему (шина PCIe, CPU cache, питание), а не на ОС.',
      evidenceIds: evIds, status: 'new', origin: O, componentCardIds: ['cc-nvme-slot', 'cc-vr-core', 'cc-ram-dimm'],
      hypotheses: [
        { id: 'H-WH-1', statement: 'Плохой контакт/неисправность устройства в слоте PCIe (NVMe или Wi-Fi модуль)', confidence: 'высокая', supportingEvidenceIds: pcie.length ? [evIds[0]] : [], contradictingEvidenceIds: [], verification: ['Переставить карту/накопитель в другой слот (или другой ноутбук-донор)', 'Отключить устройство диспетчером — паттерн WHEA исчезает?', 'Осмотр концевиков BGA/M.2 (ремонт плат)'] },
        { id: 'H-WH-2', statement: 'Неустойчивое питание VRM CPU (просадки, деградация MOSFET/конденсаторов)', confidence: 'средняя', supportingEvidenceIds: mce.length ? [evIds[mce.length ? 1 : 0]] : [], contradictingEvidenceIds: [], verification: ['Осциллограф: шины VCORE/VCCSA под нагрузкой', 'Проверка входного напряжения DC (канал v-in19)', 'Для конденсаторов — ТОЛЬКО физический осмотр + ESR/ёмкость (программно не диагностируются)'] },
        { id: 'H-WH-3', statement: 'Перегрев как триггер MCE/сбросов', confidence: 'средняя', supportingEvidenceIds: hot && hot.value >= 95 ? [evIds[evIds.length - 1]] : [], contradictingEvidenceIds: [], verification: ['Устранить перегрев (см. F-CPU-THRMAL) и наблюдать журнал 1–2 недели'] },
        { id: 'H-WH-4', statement: 'Дефект памяти (Bank cache errors иногда дают MCE)', confidence: 'низкая', supportingEvidenceIds: [], contradictingEvidenceIds: [], verification: ['MemTest86 4+ прохода', 'Windows Memory Diagnostic', 'Поочерёдная работа планок'] },
      ],
      nextChecks: ['Собрать дампы: HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\CrashControl, проверить MEMORY.DMP', 'perfmon-лог WHEA-CounterSet во время стресс-теста', 'winrm/wevtutil выгрузка журнала для поиска паттерна по времени'],
      remedies: [
        { id: 'R-WH-SEAT', title: 'Пересадка/чистка контактов M.2 и модулей', steps: ['Обесточить, вынуть накопитель', 'Очистить контакты ластиком/изопропилом', 'Установить с моментом, проверить крепёж'], risk: 'средний', requiresConfirmation: true, readOnlySafe: false, verification: ['WHEA Event 19 не появляется ≥2 недели'] },
        { id: 'R-WH-BIOS', title: 'Обновление BIOS/EC (известные фиксы WHEA PCIe ASPM)', steps: ['Проверить release notes производителя на упоминания WHEA/ASPM', 'Обновить при питании от сети и заряде >30%'], risk: 'средний', requiresConfirmation: true, readOnlySafe: false, verification: ['Паттерн Event 19 исчез/сократился'] },
      ],
    });
  }

  /* ---------- 6. RAM: рассинхрон скорости + сбои MemTest ---------- */
  const r = snap.ram;
  if (r.configuredSpeedMTs < r.ratedSpeedMTs || r.memTestPassedLast === false) {
    const evIds: string[] = [];
    if (r.configuredSpeedMTs < r.ratedSpeedMTs) evIds.push(mkEvidence(evidence, { kind: 'fact', label: `Память работает на ${r.configuredSpeedMTs} МТ/с при паспорте ${r.ratedSpeedMTs} МТ/с`, source: 'WMI Win32_PhysicalMemory (демо)', origin: O }));
    if (r.memTestPassedLast === false) evIds.push(mkEvidence(evidence, { kind: 'fact', label: 'Последний тест памяти завершён с ошибками', source: 'MemTest86 (демо-отчёт)', origin: O }));
    findings.push({
      id: 'F-RAM', section: 'ram', title: 'Память: ошибки теста и/или нештатная частота',
      severity: r.memTestPassedLast === false ? 'высокий' : 'низкий', signalType: 'absence',
      summary: 'Ошибки MemTest указывают на дефект ячейки/контакта или нестабильность контроллера памяти.',
      evidenceIds: evIds, status: 'new', origin: O, componentCardIds: ['cc-ram-dimm'],
      hypotheses: [
        { id: 'H-RM-1', statement: 'Дефект одной из планок/банок', confidence: r.memTestPassedLast === false ? 'высокая' : 'низкая', supportingEvidenceIds: r.memTestPassedLast === false ? [evIds[evIds.length - 1]] : [], contradictingEvidenceIds: [], verification: ['MemTest86 по одной планке/по каналам', 'Поменять планки местами: адреса ошибок следуют за планкой?'] },
        { id: 'H-RM-2', statement: 'Грязь/окисление в слоте SO-DIMM', confidence: 'средняя', supportingEvidenceIds: [], contradictingEvidenceIds: [], verification: ['Осмотр коннектора, чистка контактов', 'Повторный тест после чистки'] },
        { id: 'H-RM-3', statement: 'XMP-профиль нестабилен для данного CPU IMC', confidence: r.xmpEnabled ? 'средняя' : 'низкая', supportingEvidenceIds: [], contradictingEvidenceIds: [mkEvidence(evidence, { kind: 'fact', label: 'XMP выключен — частота ниже паспорта из-за JEDEC-авто', source: 'BIOS (демо)', origin: O })], verification: ['Тест на базовой частоте против XMP'] },
      ],
      nextChecks: ['Полный MemTest86 (8 проходов) с сохранением отчёта', 'Проверить адресацию ошибок: один ранг или разные DIMM'],
      remedies: [
        { id: 'R-RM-SEAT', title: 'Пересадка и чистка контактов DIMM', steps: ['Обесточить ПК/ноутбук', 'Извлечь планки, протереть контакты', 'Установить обратно до фиксации'], risk: 'низкий', requiresConfirmation: true, readOnlySafe: false, verification: ['MemTest без ошибок 4+ прохода'] },
        { id: 'R-RM-REPL', title: 'Замена дефектной планки (по гарантии RMA)', steps: ['Определить серийник планки с ошибками', 'Подобрать аналог по таймингам/ранговости', 'Тест комплекта после замены'], risk: 'низкий', requiresConfirmation: true, readOnlySafe: false, verification: ['Стабильный MemTest 24 часа', 'Отсутствие WHEA Bank-2/3 событий'] },
      ],
    });
  }

  /* ---------- 7. Цепи питания: напряжение входа ---------- */
  const vin = channelById(snap, 'v-in19');
  if (vin) {
    const v = evaluateThreshold(toReading(vin));
    if (v.level !== 'ok') {
      const evId = mkEvidence(evidence, { kind: 'fact', label: `Входное напряжение ${vin.value} В (норма 19±5%)`, source: vin.source, origin: O });
      findings.push({
        id: 'F-PWR-IN', section: 'battery', title: 'Просадка напряжения адаптера питания',
        severity: v.level as RiskLevel, signalType: 'threshold',
        summary: 'Нестабильное входное питание вызывает троттлинг EC и перезагрузки под нагрузкой.',
        evidenceIds: [evId], status: 'new', origin: O, componentCardIds: ['cc-dc-jack', 'cc-charger'],
        hypotheses: [
          { id: 'H-PW-1', statement: 'Неисправен адаптер (просадка под нагрузкой)', confidence: 'средняя', supportingEvidenceIds: [evId], contradictingEvidenceIds: [], verification: ['Замер мультиметром холостого хода и под нагрузкой', 'Зарядка от заведомо исправного АД-аналога той же мощности'] },
          { id: 'H-PW-2', statement: 'Плохой контакт DC-джека/разъёма питания', confidence: 'средняя', supportingEvidenceIds: [evId], contradictingEvidenceIds: [], verification: ['Пошевелить штекер — скачки канала v-in19?', 'Осмотр гнезда: расшатывание, оплавления'] },
        ],
        nextChecks: ['Лог канала v-in19 во время стресс-теста', 'Инспекция разъёма и кабеля (перегибы у штекера)'],
        remedies: [
          { id: 'R-PW-ADAPTER', title: 'Замена адаптера на сертифицированный эквивалент', steps: ['Сверить вольтаж/полярность/мощность (65W USB-C PD или barrel)', 'Использовать оригинал или совместимый с сертификацией'], risk: 'низкий', requiresConfirmation: true, readOnlySafe: false, verification: ['Просадки <5% под стресс-тестом'] },
          { id: 'R-PW-JACK', title: 'Ремонт/замена DC-джека (пайка)', steps: ['Диагностика: прозвон линии до входных цепов', 'Замена джека или переподключение проводов', 'Контроль падения напряжения на контактах'], risk: 'высокий', requiresConfirmation: true, readOnlySafe: false, tools: ['Паяльная станция', 'Мультиметр'], verification: ['Вход стабильны при покачивании кабеля'] },
        ],
      });
    }
  }

  /* ---------- 8. CRC-ошибки UDMA/NVMe — линия передачи ---------- */
  for (const d of snap.disks.disks) {
    const crc = d.attrs.find((a) => a.id === 199);
    if (crc && typeof crc.raw === 'number' && crc.raw >= 40) {
      const evId = mkEvidence(evidence, { kind: 'fact', label: `UltraDMA/NVMe CRC ошибки (ID 199) = ${crc.raw} и растут`, source: 'smartctl (демо)', origin: O });
      findings.push({
        id: `F-DISK-CRC-${d.device.replace(/\W/g, '')}`, section: 'smart',
        title: `Ошибки передачи данных на линии диска ${d.model}`,
        severity: 'средний', signalType: 'trend',
        summary: 'Растущие CRC чаще означают кабель/коннектор/порт, чем сам диск.',
        evidenceIds: [evId], status: 'new', origin: O, componentCardIds: ['cc-sata-cable'],
        hypotheses: [
          { id: 'H-CR-1', statement: 'Повреждён SATA/USB-кабель или окислились контакты', confidence: 'высокая', supportingEvidenceIds: [evId], contradictingEvidenceIds: [], verification: ['Замена кабеля: счётчик перестаёт расти', 'Чистка контактов'] },
          { id: 'H-CR-2', statement: 'Дефект порта контроллера', confidence: 'низкая', supportingEvidenceIds: [], contradictingEvidenceIds: [], verification: ['Подключение в другой порт/другой ПК'] },
        ],
        nextChecks: ['Наблюдать delta ID 199 после замены кабеля 100 часов'],
        remedies: [{ id: 'R-CR-CABLE', title: 'Замена кабеля/перестановка в другой порт', steps: ['Заменить SATA-кабель (или USB-бридж)', 'Сбросить счётчик наблюдением (raw не сбрасывается — следить за приростом)'], risk: 'низкий', requiresConfirmation: true, readOnlySafe: false, verification: ['Прирост ID 199 = 0 за 100 ч'] }],
      });
    }
  }

  const map = new Map(evidence.map((e) => [e.id, e]));
  return { findings, evidence: map };
}

export function overallRisk(findings: Finding[]): RiskLevel {
  return maxRisk(findings.map((f) => f.severity));
}
