import { useEffect, useMemo, useState } from 'react';
import { diagnose } from './engine';
import { parseAgentHealth, parseAgentSnapshot } from './agent/contract';
import type { SystemSnapshot } from './domain';

const emptySnapshot: SystemSnapshot = { origin: 'IMPORTED', collectedAt: new Date().toISOString(), device: { manufacturer: 'Не подключено', model: 'Ожидание Windows Agent', os: 'Windows' }, metrics: [], notes: [] };

const nav = ['Обзор','Датчики','CPU / GPU','RAM','Накопители','Батарея','Журналы Windows','Тесты','Ремонт плат','База компонентов','Отчёт'];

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
      const healthResponse = await fetch(\`\${base}/health\`, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!healthResponse.ok) throw new Error(\`Windows Agent: HTTP \${healthResponse.status} на /health\`);
      const health = parseAgentHealth(await healthResponse.json());
      const snapshotResponse = await fetch(\`\${base}/snapshot\`, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!snapshotResponse.ok) throw new Error(\`Windows Agent: HTTP \${snapshotResponse.status} на /snapshot\`);
      const snapshot = parseAgentSnapshot(await snapshotResponse.json());
      setSnapshot(snapshot);
      setConnection(\`LIVE · Agent \${health.agentVersion}\`);
    } catch (error) {
      setSnapshot(emptySnapshot);
      setConnection(error instanceof Error ? error.message : String(error));
    } finally {
      setConnecting(false);
    }
  }
  useEffect(() => { void connectAgent(); }, []);

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="mark">SЁ</div><div><b>SЁMA Diagnostic</b><small>Сервисная диагностика · 2.0</small></div></div>
      <div className="caption">РАБОЧЕЕ МЕСТО</div>
      {nav.map(x => <button key={x} className={active === x ? 'nav active' : 'nav'} onClick={() => setActive(x)}>{x}</button>)}
      <div className="sidefoot">● Источник: {s.origin}<br/><small>{connection}</small></div>
    </aside>
    <main className="main">
      <header><div><div className="eyebrow">ДИАГНОСТИЧЕСКИЙ ЦЕНТР</div><h1>{active}</h1></div><div className="mode">READ-ONLY · {s.origin}</div></header>
      {s.origin !== 'LIVE' && <section className="warning"><b>АГЕНТ НЕ ПОДКЛЮЧЁН</b><p>Реальные данные ещё не получены. Приложение не подставляет вымышленные значения. Запустите локальный Windows Agent и нажмите «Проверить и подключить».</p></section>}
      <section className="device">
        <div><span>УСТРОЙСТВО</span><h2>{s.device.manufacturer} · {s.device.model}</h2><p>{s.device.os}</p></div>
        <div className="health"><span>ОБЩАЯ ОЦЕНКА</span><strong className={d.overall}>{d.overall === 'critical' ? 'Критично' : d.overall === 'warning' ? 'Есть отклонения' : 'Норма'}</strong></div>
      </section>
      <section className="finding">
        <div className="findinghead"><b>Подключение Windows Agent</b><span>{s.origin}</span></div>
        <p>Windows Agent собирает реальные аппаратные показания. До подключения данные не подменяются демонстрационными.</p>
        <div className="agentconnect">
          <input aria-label="Адрес Windows Agent" value={agentUrl} onChange={event => setAgentUrl(event.target.value)} />
          <button onClick={connectAgent} disabled={connecting}>{connecting ? 'Подключение…' : 'Проверить и подключить'}</button>
        </div>
        <small>{connection}</small>
      </section>
      <div className="sectiontitle"><h2>Показания</h2><span>{s.metrics.length} каналов</span></div>
      <section className="metrics">{s.metrics.map(m => <article className="metric" key={m.id}><span>{m.label}</span><strong>{m.value}<small> {m.unit}</small></strong><div className="bar"><i style={{ width: \`\${Math.min(100, Math.max(0, m.value))}%\` }}/></div><small>{m.source} · {m.origin}</small></article>)}</section>
      <div className="sectiontitle"><h2>Результаты диагностики</h2><span>{d.findings.length} находок</span></div>
      {d.findings.map(f => <article className="finding" key={f.id}><div className="findinghead"><b>{f.title}</b><span className={f.severity}>{f.severity === 'critical' ? 'КРИТИЧНО' : 'ПРЕДУПРЕЖДЕНИЕ'}</span></div><p>{f.summary}</p><div className="evidence"><b>Наблюдение</b><p>{f.evidence[0].statement} · {f.evidence[0].source} · {f.evidence[0].origin}</p></div><div className="evidence"><b>Гипотеза, не диагноз</b><p>{f.hypotheses[0].title}. Уверенность низкая. {f.hypotheses[0].rationale}</p></div><ul>{f.nextSteps.map(x => <li key={x}>{x}</li>)}</ul></article>)}
      <section className="principles"><h2>Правила диагностики</h2><p>Факт измерения отделён от гипотезы. Один сигнал не доказывает неисправность. Пороги должны соответствовать конкретной модели и спецификации. Любое действие, меняющее систему, требует предварительного просмотра, подтверждения, журнала и проверки результата.</p></section>
    </main>
  </div>;
}
