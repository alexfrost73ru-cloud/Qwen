import { useMemo, useState } from 'react';
import { demoSnapshot } from './demo';
import { diagnose } from './engine';
import { HttpAgentClient } from './agent/httpAgent';
import type { SystemSnapshot } from './domain';

const nav = ['Обзор','Датчики','CPU / GPU','RAM','Накопители','Батарея','Журналы Windows','Тесты','Ремонт плат','База компонентов','Отчёт'];

export default function App() {
  const [active, setActive] = useState(nav[0]);
  const [snapshot, setSnapshot] = useState<SystemSnapshot>(demoSnapshot);
  const [agentUrl, setAgentUrl] = useState('http://127.0.0.1:8765');
  const [connection, setConnection] = useState('Windows Agent не подключён');
  const [connecting, setConnecting] = useState(false);
  const s = snapshot;
  const d = useMemo(() => diagnose(s), [s]);

  async function connectAgent() {
    setConnecting(true);
    setConnection('Проверка Windows Agent…');
    try {
      const result = await new HttpAgentClient({ baseUrl: agentUrl }).connect();
      setSnapshot(result.snapshot);
      setConnection(`LIVE · Agent ${result.health.agentVersion}`);
    } catch (error) {
      setSnapshot(demoSnapshot);
      setConnection(error instanceof Error ? error.message : 'Не удалось подключиться к Windows Agent.');
    } finally {
      setConnecting(false);
    }
  }

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="mark">SЁ</div><div><b>SЁMA Diagnostic</b><small>Сервисная диагностика · 2.0</small></div></div>
      <div className="caption">РАБОЧЕЕ МЕСТО</div>
      {nav.map(x => <button key={x} className={active === x ? 'nav active' : 'nav'} onClick={() => setActive(x)}>{x}</button>)}
      <div className="sidefoot">● Источник: {s.origin}<br/><small>{connection}</small></div>
    </aside>
    <main className="main">
      <header><div><div className="eyebrow">ДИАГНОСТИЧЕСКИЙ ЦЕНТР</div><h1>{active}</h1></div><div className="mode">READ-ONLY · {s.origin}</div></header>
      {s.origin === 'DEMO' && <section className="warning"><b>ДЕМОНСТРАЦИОННЫЕ ДАННЫЕ</b><p>Все показания синтетические. Они показывают работу интерфейса и диагностического ядра, а не состояние подключённого ПК.</p></section>}
      <section className="device">
        <div><span>УСТРОЙСТВО</span><h2>{s.device.manufacturer} · {s.device.model}</h2><p>{s.device.os}</p></div>
        <div className="health"><span>ОБЩАЯ ОЦЕНКА</span><strong className={d.overall}>{d.overall === 'critical' ? 'Критично' : d.overall === 'warning' ? 'Есть отклонения' : 'Норма'}</strong></div>
      </section>
      <section className="finding">
        <div className="findinghead"><b>Подключение Windows Agent</b><span>{s.origin}</span></div>
        <p>Локальный агент предоставляет аппаратные показания. Пока он не подключён, приложение использует только DEMO-данные.</p>
        <div className="agentconnect">
          <input aria-label="Адрес Windows Agent" value={agentUrl} onChange={event => setAgentUrl(event.target.value)} />
          <button onClick={connectAgent} disabled={connecting}>{connecting ? 'Подключение…' : 'Проверить и подключить'}</button>
        </div>
        <small>{connection}</small>
      </section>
      <div className="sectiontitle"><h2>Показания</h2><span>{s.metrics.length} каналов</span></div>
      <section className="metrics">{s.metrics.map(m => <article className="metric" key={m.id}><span>{m.label}</span><strong>{m.value}<small> {m.unit}</small></strong><div className="bar"><i style={{ width: `${Math.min(100, Math.max(0, m.value))}%` }}/></div><small>{m.source} · {m.origin}</small></article>)}</section>
      <div className="sectiontitle"><h2>Результаты диагностики</h2><span>{d.findings.length} находок</span></div>
      {d.findings.map(f => <article className="finding" key={f.id}><div className="findinghead"><b>{f.title}</b><span className={f.severity}>{f.severity === 'critical' ? 'КРИТИЧНО' : 'ПРЕДУПРЕЖДЕНИЕ'}</span></div><p>{f.summary}</p><div className="evidence"><b>Наблюдение</b><p>{f.evidence[0].statement} · {f.evidence[0].source} · {f.evidence[0].origin}</p></div><div className="evidence"><b>Гипотеза, не диагноз</b><p>{f.hypotheses[0].title}. Уверенность низкая. {f.hypotheses[0].rationale}</p></div><ul>{f.nextSteps.map(x => <li key={x}>{x}</li>)}</ul></article>)}
      <section className="principles"><h2>Правила диагностики</h2><p>Факт измерения отделён от гипотезы. Один сигнал не доказывает неисправность. Пороги должны соответствовать конкретной модели и спецификации. Любое действие, меняющее систему, требует предварительного просмотра, подтверждения, журнала и проверки результата.</p></section>
    </main>
  </div>;
}
