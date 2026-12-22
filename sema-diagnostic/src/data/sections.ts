import type { SectionMeta } from '../engine/types';

export const SECTIONS: SectionMeta[] = [
  { id: 'overview', title: 'Обзор', icon: '⬡', description: 'Сводка состояния и главные риски' },
  { id: 'sensors', title: 'Датчики', icon: '🌡', description: 'Температуры, напряжения, вентиляторы' },
  { id: 'cpu-gpu', title: 'CPU / GPU', icon: '⚙', description: 'Нагрузка, частоты, троттлинг' },
  { id: 'ram', title: 'RAM', icon: '▤', description: 'Модули, частоты, ошибки тестов' },
  { id: 'smart', title: 'SMART-диски', icon: '⛁', description: 'Здоровье накопителей, сектора, износ' },
  { id: 'battery', title: 'Батарея / Питание', icon: '🔋', description: 'Износ АКБ, адаптер, потребление' },
  { id: 'windows-logs', title: 'Windows / WHEA / Логи', icon: '☰', description: 'Журналы ошибок и паттерны сбоев' },
  { id: 'tests', title: 'Тесты', icon: '▶', description: 'Стресс-тесты с защитой и аварийным стопом' },
  { id: 'board-repair', title: 'Ремонт плат', icon: '🛠', description: 'Методология Level-3 диагностики' },
  { id: 'components', title: 'База компонентов', icon: '◫', description: 'Карточки узлов: отказы, проверки, ремонт' },
  { id: 'reports', title: 'Отчёты', icon: '⇩', description: 'Экспорт заключения JSON/Markdown' },
];
