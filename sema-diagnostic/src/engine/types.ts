/* ============================================================
   SЁMA Diagnostic — базовые типы доменной модели
   Ключевой принцип: строгое разделение ФАКТОВ и ГИПОТЕЗ.
   ============================================================ */

/** Источник данных: демо-данные или реальный Windows Agent (в будущем). */
export type DataOrigin = 'DEMO' | 'AGENT';

/** Уровень достоверности утверждения. */
export type EvidenceKind = 'fact' | 'hypothesis';

/** Уверенность гипотезы (для фактов не используется). */
export type Confidence = 'низкая' | 'средняя' | 'высокая';

/** Оценка риска для устройства/пользователя. */
export type RiskLevel = 'низкий' | 'средний' | 'высокий' | 'критический';

/** Статус аномалии. */
export type FindingStatus = 'new' | 'confirmed' | 'refuted' | 'mitigated';

/** Тип признака (аномалии). */
export type SignalType =
  | 'threshold'      // выход за нормативный порог
  | 'trend'          // деградация по времени
  | 'pattern'        // характерный паттерн (например, WHEA-события)
  | 'absence'        // отсутствие ожидаемых данных
  | 'correlation';   // корреляция нескольких источников

/** Одно доказательство (замер, запись лога, SMART-атрибут…). */
export interface Evidence {
  id: string;
  kind: EvidenceKind;
  /** Человекочитаемое описание доказательства. */
  label: string;
  /** Значение (число/строка). */
  value?: string | number;
  unit?: string;
  /** Норматив / ожидаемый диапазон. */
  norm?: string;
  /** Откуда получено (датчик, лог, SMART…). */
  source: string;
  origin: DataOrigin;
  timestamp?: string;
}

/** Причина/гипотеза, объясняющая признак. */
export interface Hypothesis {
  id: string;
  statement: string;
  confidence: Confidence;
  /** Ссылки на id доказательств, поддерживающих гипотезу. */
  supportingEvidenceIds: string[];
  /** Ссылки на доказательства, противоречащие гипотезе. */
  contradictingEvidenceIds: string[];
  /** Как проверить/подтвердить гипотезу. */
  verification: string[];
}

/** Безопасный способ исправления. */
export interface Remedy {
  id: string;
  title: string;
  /** Пошаговое описание. */
  steps: string[];
  risk: RiskLevel;
  /** Требуется ли подтверждение пользователя перед применением. */
  requiresConfirmation: boolean;
  /** read-only панель никогда не применяет исправления автоматически. */
  readOnlySafe: boolean;
  tools?: string[];
  /** Как подтвердить, что исправление сработало. */
  verification: string[];
}

/** Аномалия / диагностический признак с полным пакетом вывода. */
export interface Finding {
  id: string;
  section: SectionId;
  title: string;
  severity: RiskLevel;
  signalType: SignalType;
  summary: string;
  evidenceIds: string[];
  hypotheses: Hypothesis[];
  nextChecks: string[];
  remedies: Remedy[];
  status: FindingStatus;
  origin: DataOrigin;
  componentCardIds?: string[];
}

export type SectionId =
  | 'overview'
  | 'sensors'
  | 'cpu-gpu'
  | 'ram'
  | 'smart'
  | 'battery'
  | 'windows-logs'
  | 'tests'
  | 'board-repair'
  | 'components'
  | 'reports';

/** Профиль порога для нормализации показателей. */
export interface ThresholdProfile {
  metric: string;
  warnAbove?: number;
  critAbove?: number;
  warnBelow?: number;
  critBelow?: number;
  unit: string;
  note?: string;
}

/** Показатель датчика. */
export interface MetricReading {
  id: string;
  name: string;
  value: number;
  unit: string;
  threshold?: ThresholdProfile;
  history?: number[];
  origin: DataOrigin;
  source: string;
  timestamp: string;
}

/** Результат работы адаптера. */
export interface AdapterResult<T> {
  adapter: string;
  available: boolean;
  origin: DataOrigin;
  error?: string;
  data: T;
  collectedAt: string;
}

export interface SectionMeta {
  id: SectionId;
  title: string;
  icon: string;
  description: string;
}
