import { useEffect, useMemo, useState } from 'react';
import { diagnose } from './engine';
import { parseAgentHealth, parseAgentSnapshot } from './agent/contract';
import type { Metric, SystemSnapshot } from './domain';

const emptySnapshot: SystemSnapshot = { origin: 'IMPORTED', collectedAt: new Date().toISOString(), device: { manufacturer: 'Не подключено', model: 'Ожидание Windows Agent', os: 'Windows' }, metrics: [], notes: [] };
const nav = ['Обзор','Датчики','CPU / GPU','RAM','Накопители','Батарея','Журналы Windows','Тесты','Ремонт плат','База компонентов','Отчёт'];
const metricGroups: Record<string, (metric: Metric) => boolean> = {
  'Датчики': () => true,
  'CPU / GPU': m => /(CPU|GPU|Intel|NVIDIA|AMD|Radeon|GeForce|Core i\d)/i.test(m.label),
  'RAM': m => /(memory|ram|памят)/i.test(m.label),
  'Накопители': m => /(WDC|TOSHIBA|SSD|HDD|NVMe|Drive|Disk|Storage)/i.test(m.label),
  'Батарея': m => m.id.startsWith('battery.')
};
const unavailable = new Set(['Журналы Windows','Тесты','Ремонт плат','База компонентов']);

function MetricGrid({ metrics }: { metrics: Metric[] }) {
  if (!metrics.length) return <section className="finding"><b>Нет доступных показаний</b><p>Этот компьютер не предоставляет данные для выбранного раздела либо соответствующий сборщик ещё не подключён.</p></section>;
  return <section className="metrics">{metrics.map(m => <article className="metric" key={m.id}><span>{m.label}</span><strong>{m.value}<small> {m.unit}</small></strong><div className="bar"><i style={{ width: String(Math.min(100, Math.max(0, m.value))) + '%' }}/></div><small>{m.source} · {m.origin}</small></article>)}</section>;
}

export default function App() {
  const [active, setActive] = useState(nav[0]);
  const [snapshot, setSnapshot] = useState<SystemSnapshot>(emptySnapshot);
  const [agentUrl, setAgentUrl] = useState(window.location.origin);
  const [connection, setConnection] = useState('Автоматическое подключение к локальному агенту...');
  const [connecting, setConnecting] = useState(false);
  const s = snapshot;
  const d = useMemo(() => diagnose(s), [s]);

  async function connectAgent() {
    setConnecting(true);
    setConnection('Подключение к Windows Agent...');
    const base = agentUrl.replace(/\/+$/, '');
    try {
      const healthResponse = await fetch(base + '/health', { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!healthResponse.ok) throw new Error('Windows Agent: HTTP ' + healthResponse.status + ' на /health');
      const health = parseAgentHealth(await healthResponse.json());
      const snapshotResponse = await fetch(base + '/snapshot', { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!snapshotResponse.ok) throw new Error('Windows Agent: HTTP ' + snapshotResponse.status + ' на /snapshot');
      const liveSnapshot = parseAgentSnapshot(await snapshotResponse.json());
      setSnapshot(liveSnapshot);
      setConnection('LIVE · Agent ' + health.agentVersion);
    } catch (error) {
      setSnapshot(emptySnapshot);
      setConnection(error instanceof Error ? error.message : String(error));
    } finally {
      setConnecting(false);
    }
  }
  useEffect(() => { void connectAgent(); }, []);

  const selectedMetrics = metricGroups[active] ? s.metrics.filter(metricGroups[active]) : [];
  const overview = active === 'Обзор';
  const report = active === 'Отчёт';
  const battery = active === 'Батарея';

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="mark">SЁ</div><div><b>SЁMA Diagnostic</b><small>Сервисная диагностика · 2.0</small></div></div>
      <div className="caption">РАБОЧЕЕ МЕСТО</div>
      {nav.map(x => <button key={x} className={active === x ? 'nav active' : 'nav'} onClick={() => setActive(x)}>{x}</button>)}
      <div className="sidefoot">● Источник: {s.origin}<br/><small>{connection}</small></div>
    </aside>
    <main className="main">
      <header><div><div className="eyebrow">ДИАГНОСТИЧЕСКИЙ ЦЕНТР</div><h1>{active}</h1></div><div className="mode">READ-ONLY · {s.origin}</div></header>
      {overview && s.origin !== 'LIVE' && <section className="warning"><b>АГЕНТ НЕ ПОДКЛЮЧЁН</b><p>Реальные данные ещё не получены. Приложение не подставляет вымышленные значения. Запустите локальный Windows Agent и нажмите «Проверить и подключить».</p></section>}
      {(overview || report || battery) && <section className="device"><div><span>УСТРОЙСТВО</span><h2>{s.device.manufacturer} · {s.device.model}</h2><p>{s.device.os}</p></div><div className="health"><span>ОБЩАЯ ОЦЕНКА</span><strong className={d.overall}>{d.overall === 'critical' ? 'Критично' : d.overall === 'warning' ? 'Есть отклонения' : 'Норма'}</strong></div></section>}
      {overview && <section className="finding"><div className="findinghead"><b>Подключение Windows Agent</b><span>{s.origin}</span></div><p>Windows Agent собирает реальные аппаратные показания. До подключения данные не подменяются демонстрационными.</p><div className="agentconnect"><input aria-label="Адрес Windows Agent" value={agentUrl} onChange={event => setAgentUrl(event.target.value)} /><button onClick={connectAgent} disabled={connecting}>{connecting ? 'Подключение…' : 'Проверить и обновить'}</button></div><small>{connection}</small></section>}
      {overview && <><div className="sectiontitle"><h2>Ключевые показания</h2><span>{s.metrics.length} каналов получено</span></div><MetricGrid metrics={s.metrics.slice(0, 6)}/><div className="sectiontitle"><h2>Результаты диагностики</h2><span>{d.findings.length} находок</span></div>{d.findings.length ? d.findings.map(f => <article className="finding" key={f.id}><div className="findinghead"><b>{f.title}</b><span className={f.severity}>{f.severity === 'critical' ? 'КРИТИЧНО' : 'ПРЕДУПРЕЖДЕНИЕ'}</span></div><p>{f.summary}</p><p>{f.evidence[0].statement} · {f.evidence[0].source}</p></article>) : <section className="finding"><b>Пороговых отклонений не обнаружено</b><p>Это не исключает неисправности, которые требуют отдельных тестов или анализа журналов.</p></section>}</>}
      {metricGroups[active] && <><div className="sectiontitle"><h2>Показания · {active}</h2><span>{selectedMetrics.length} каналов</span></div><MetricGrid metrics={selectedMetrics}/></>}
      {battery && <><div className="sectiontitle"><h2>Состояние аккумулятора</h2><span>{(s.batteries ?? []).filter(x => x.present).length} батарей</span></div>{(s.batteries ?? []).filter(x => x.present).map((b,i) => <section className="finding" key={i}><div className="findinghead"><b>{b.manufacturer || 'Аккумулятор'}</b><span>{b.status || 'Статус не определён'}</span></div><p>Проектная ёмкость: {b.designCapacityMwh ?? 'нет данных'} mWh</p><p>Полная ёмкость: {b.fullChargeCapacityMwh ?? 'нет данных'} mWh</p><p>Износ: {b.wearPercent ?? 'нет данных'}%</p><p>Напряжение: {b.voltageV ?? 'нет данных'} V · Циклы: {b.cycleCount ?? 'нет данных'}</p></section>)}<MetricGrid metrics={selectedMetrics}/></>}
      {report && <><div className="sectiontitle"><h2>Сводка диагностики</h2><span>{d.findings.length} находок</span></div>{d.findings.length ? d.findings.map(f => <article className="finding" key={f.id}><div className="findinghead"><b>{f.title}</b><span className={f.severity}>{f.severity}</span></div><p>{f.summary}</p><p>{f.evidence[0].statement}</p><ul>{f.nextSteps.map(x => <li key={x}>{x}</li>)}</ul></article>) : <section className="finding"><b>Отклонений по доступным порогам нет</b><p>Отчёт ограничен реально собранными данными. Не подключённые модули не имитируются.</p></section>}<section className="principles"><h2>Примечания сборщика</h2>{s.notes.map((note,i)=><p key={i}>{note}</p>)}</section></>}
      {unavailable.has(active) && <section className="finding"><div className="findinghead"><b>Модуль ещё не реализован</b><span>НЕ ПОДКЛЮЧЁН</span></div><p>Этот раздел предусмотрен архитектурой проекта, но его сборщик и проверочные сценарии пока не входят в текущую рабочую сборку. Программа не показывает здесь фиктивные результаты.</p></section>}
      <section className="principles"><h2>Режим безопасности</h2><p>Текущая сборка только читает данные. Она не меняет настройки Windows, не запускает стресс-тесты и не выполняет ремонт автоматически.</p></section>
    </main>
  </div>;
}