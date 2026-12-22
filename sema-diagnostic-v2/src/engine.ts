import type { Diagnosis, Metric, SystemSnapshot, Severity } from './domain';

const rank: Record<Severity, number> = {
  info: 0,
  warning: 1,
  critical: 2
};

function level(metric: Metric): Severity {
  if (metric.criticalAbove != null && metric.value >= metric.criticalAbove) return 'critical';
  if (metric.criticalBelow != null && metric.value <= metric.criticalBelow) return 'critical';
  if (metric.warningAbove != null && metric.value >= metric.warningAbove) return 'warning';
  if (metric.warningBelow != null && metric.value <= metric.warningBelow) return 'warning';
  return 'info';
}

export function diagnose(snapshot: SystemSnapshot): Diagnosis {
  const findings = snapshot.metrics.flatMap((metric) => {
    const severity = level(metric);
    if (severity === 'info') return [];

    return [{
      id: 'metric-' + metric.id,
      title: 'Отклонение: ' + metric.label,
      severity,
      summary: severity === 'critical'
        ? 'Достигнут критический порог. Нужна проверка до продолжения нагрузки.'
        : 'Показание вышло за предупредительный порог. Нужна повторная проверка.',
      evidence: [{
        id: 'ev-' + metric.id,
        statement: metric.label + ': ' + metric.value + ' ' + metric.unit,
        source: metric.source,
        origin: metric.origin,
        observedAt: metric.observedAt
      }],
      hypotheses: [{
        id: 'h-' + metric.id,
        title: 'Причина пока не установлена',
        confidence: 'low' as const,
        rationale: 'Одного измерения недостаточно для подтверждения неисправности.',
        verification: [
          'Повторить измерение из независимого источника',
          'Сопоставить с нагрузкой и спецификацией конкретной модели'
        ]
      }],
      nextSteps: [
        'Сохранить показания и условия измерения',
        'Проверить датчик и источник данных',
        'Не выполнять автоматическое исправление'
      ]
    }];
  });

  return {
    findings,
    overall: findings.reduce<Severity>(
      (best, finding) => rank[finding.severity] > rank[best] ? finding.severity : best,
      'info'
    )
  };
}
