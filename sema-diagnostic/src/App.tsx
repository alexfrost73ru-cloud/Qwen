import { useEffect, useMemo, useState } from 'react';
import { SECTIONS } from './data/sections';
import { DemoAdapter } from './adapters/demo';
import { ALL_AGENT_ADAPTERS } from './adapters/agentStubs';
import type { SystemSnapshot } from './adapters/types';
import { diagnose } from './engine/diagnose';
import { Overview } from './sections/Overview';
import { Sensors } from './sections/Sensors';
import { CpuGpu } from './sections/CpuGpu';
import { Ram } from './sections/Ram';
import { Smart } from './sections/Smart';
import { Battery } from './sections/Battery';
import { WindowsLogs } from './sections/WindowsLogs';
import { Tests } from './sections/Tests';
import { BoardRepair } from './sections/BoardRepair';
import { Components } from './sections/Components';
import { Reports } from './sections/Reports';
import type { SectionId } from './engine/types';

export default function App() {
  const [section, setSection] = useState<SectionId>('overview');
  const [snap, setSnap] = useState<SystemSnapshot | null>(null);

  useEffect(() => {
    // Единственный доступный источник в браузере — демо. Агент появится позже.
    new DemoAdapter().collect().then((r) => setSnap(r.data));
  }, []);

  const diag = useMemo(() => (snap ? diagnose(snap) : null), [snap]);

  if (!snap || !diag) return <div className="app"><div className="content">Загрузка снимка…</div></div>;

  const meta = SECTIONS.find((s) => s.id === section)!;
  const countFor = (id: SectionId) => diag.findings.filter((f) => f.section === id).length;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo">
          <h1>S<span className="yo">Ё</span>MA Diagnostic</h1>
          <p>панель диагностики ноутбуков и ПК · v0.1.0</p>
        </div>
        {SECTIONS.map((s) => {
          const n = countFor(s.id);
          return (
            <button key={s.id} className={`nav-item ${section === s.id ? 'active' : ''}`} onClick={() => setSection(s.id)}>
              <span className="ico">{s.icon}</span>
              <span>{s.title}</span>
              {n > 0 && <span className={`nav-badge ${diag.findings.some((f) => f.section === s.id && f.severity === 'критический') ? 'crit' : ''}`}>{n}</span>}
            </button>
          );
        })}
        <div className="src-status">
          <span className="src-chip on">DemoAdapter ✓</span>
          {ALL_AGENT_ADAPTERS.map((a) => <span key={a.name} className="src-chip" title="Windows Agent не подключён">{a.name.split(' ')[0]} ✗</span>)}
        </div>
      </aside>

      <main className="content">
        <div className="demo-banner">
          🔬 <b>ДЕМО-ДАННЫЕ.</b> Браузер не имеет доступа к аппаратным датчикам. Все значения на экране
          синтетические и служат для демонстрации логики диагностики. Реальные данные появятся после
          подключения Windows Agent (WMI / LibreHardwareMonitor / smartmontools / WHEA / Event Logs / Battery report).
        </div>
        <div className="topbar">
          <h2>{meta.icon} {meta.title}</h2>
          <span className="desc">{meta.description}</span>
          <span className="readonly-pill">READ-ONLY режим</span>
        </div>

        {section === 'overview' && <Overview snap={snap} findings={diag.findings} evidence={diag.evidence} />}
        {section === 'sensors' && <Sensors snap={snap} />}
        {section === 'cpu-gpu' && <CpuGpu snap={snap} findings={diag.findings} evidence={diag.evidence} />}
        {section === 'ram' && <Ram snap={snap} findings={diag.findings} evidence={diag.evidence} />}
        {section === 'smart' && <Smart snap={snap} findings={diag.findings} evidence={diag.evidence} />}
        {section === 'battery' && <Battery snap={snap} findings={diag.findings} evidence={diag.evidence} />}
        {section === 'windows-logs' && <WindowsLogs snap={snap} findings={diag.findings} evidence={diag.evidence} />}
        {section === 'tests' && <Tests />}
        {section === 'board-repair' && <BoardRepair />}
        {section === 'components' && <Components />}
        {section === 'reports' && <Reports snap={snap} findings={diag.findings} evidence={diag.evidence} />}
      </main>
    </div>
  );
}
