/* ============================================================
   Планировщик стресс-тестов (read-only панель сама НЕ запускает
   нагрузку — она формирует план и правила аварийной остановки.
   В будущем Windows Agent выполнит план под температурным
   контролем; здесь заложена логика safety-guard, покрытая тестами.
   ============================================================ */
import type { RiskLevel } from '../engine/types';

export interface StressTestPlan {
  id: string;
  name: string;
  target: 'cpu' | 'gpu' | 'memory' | 'disk' | 'power';
  durationMin: number;
  /** Температурные пороги: warn — предупреждение, abort — немедленный стоп. */
  tempWarnC: number;
  tempAbortC: number;
  /** Максимальное время на уровне warn до автоматического стопа. */
  maxSecondsAtWarn: number;
  description: string;
  prerequisites: string[];
  readOnlyNote: string;
}

export const STRESS_PLANS: StressTestPlan[] = [
  {
    id: 'st-cpu-short', name: 'CPU: короткий прогрев (10 мин)', target: 'cpu',
    durationMin: 10, tempWarnC: 85, tempAbortC: 95, maxSecondsAtWarn: 60,
    description: 'Линейная нагрузка (Prime95 Small FFT / OCCT CPU) для оценки теплопакета и троттлинга.',
    prerequisites: ['Бэкап важных данных', 'Питание от сети', 'Исправный датчик температуры CPU'],
    readOnlyNote: 'Запуск возможен только Windows Agent по явному подтверждению оператора.',
  },
  {
    id: 'st-gpu', name: 'GPU: 3D-нагрузка (15 мин)', target: 'gpu',
    durationMin: 15, tempWarnC: 83, tempAbortC: 90, maxSecondsAtWarn: 45,
    description: 'OCCT GPU / 3DMark stress: проверка VRM видеопамяти и стабильности тактов.',
    prerequisites: ['Тихое помещение (шум)', 'Контроль hot-spot памяти (если доступен)'],
    readOnlyNote: 'Агент останавливает тест при WHEA Event 18/19 в реальном времени.',
  },
  {
    id: 'st-mem', name: 'Память: MemTest86 (4+ прохода)', target: 'memory',
    durationMin: 240, tempWarnC: 95, tempAbortC: 100, maxSecondsAtWarn: 120,
    description: 'Загрузочный тест — вне Windows; панель формирует USB-загрузчик (будущий режим агента).',
    prerequisites: ['USB-флешка ≥ 4 ГБ', 'Сохранённая работа (перезагрузка)'],
    readOnlyNote: 'Панель не перезагружает машину без подтверждения.',
  },
  {
    id: 'st-disk-ro', name: 'Диск: read-сканирование поверхности', target: 'disk',
    durationMin: 90, tempWarnC: 65, tempAbortC: 73, maxSecondsAtWarn: 30,
    description: 'Чтение LBA-диапазонов (smartctl long self-test / Victoria read scan).',
    prerequisites: ['СНАЧАЛА бэкап: сканирование ускоряет деградацию умирающего HDD'],
    readOnlyNote: 'Только операции чтения; запись/ремап не выполняются.',
  },
  {
    id: 'st-power', name: 'Питание: ступенчатая нагрузка 5×2 мин', target: 'power',
    durationMin: 10, tempWarnC: 90, tempAbortC: 97, maxSecondsAtWarn: 30,
    description: 'Чередование простоя/пики (OCCT Power) — выявление просадок VCORE и сбросов EC.',
    prerequisites: ['Логирование Vin/Iin (если доступны)', 'Контроль Kernel-Power 41 во время теста'],
    readOnlyNote: 'Аварийный стоп при пропадании канала питания или MCE.',
  },
];

export interface GuardDecision {
  action: 'continue' | 'warn' | 'abort';
  reason: string;
}

/** Ядро аварийной остановки: решение по текущей температуре и времени на warn. */
export function guardDecision(tempC: number, secondsAtWarn: number, plan: StressTestPlan): GuardDecision {
  if (tempC >= plan.tempAbortC) {
    return { action: 'abort', reason: `Температура ${tempC}°C ≥ аварийного порога ${plan.tempAbortC}°C — немедленная остановка` };
  }
  if (tempC >= plan.tempWarnC) {
    if (secondsAtWarn >= plan.maxSecondsAtWarn) {
      return { action: 'abort', reason: `Температура ≥ ${plan.tempWarnC}°C дольше ${plan.maxSecondsAtWarn} с — стоп по правилу удержания` };
    }
    return { action: 'warn', reason: `Температура ${tempC}°C в предупредительной зоне (${plan.tempWarnC}–${plan.tempAbortC}°C)` };
  }
  return { action: 'continue', reason: 'Температура в безопасной зоне' };
}

export function planRisk(plan: StressTestPlan): RiskLevel {
  if (plan.target === 'disk') return 'высокий'; // риск для деградирующего HDD
  if (plan.target === 'power') return 'средний';
  return 'низкий';
}
