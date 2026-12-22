import type { SystemSnapshot } from '../adapters/types';
import { OriginTag, FindingCard } from '../components/ui';
import type { Evidence, Finding } from '../engine/types';

export function CpuGpu({ snap, findings, evidence }: { snap: SystemSnapshot; findings: Finding[]; evidence: Map<string, Evidence> }) {
  const { cpu, cpuCores, gpus } = snap.cpuGpu;
  return (
    <div>
      <div className="grid cols-2">
        <div className="card">
          <h3>{cpu.name} <OriginTag origin={snap.origin} /></h3>
          <div className="kv"><span className="k">Ядра / потоки</span><span className="v">{cpu.cores} / {cpu.threads}</span></div>
          <div className="kv"><span className="k">Базовая частота</span><span className="v">{cpu.baseClockMHz} МГц</span></div>
          <div className="kv"><span className="k">Пакетная мощность</span><span className="v">{cpu.packagePowerW} Вт</span></div>
          <div className="kv"><span className="k">Троттлинг</span><span className="v" style={{ color: 'var(--crit)' }}>{cpu.throttlingReasons?.join(', ') || 'нет'}</span></div>
          <table className="tbl" style={{ marginTop: 10 }}>
            <thead><tr><th>Ядро</th><th>Нагр.</th><th>T °C</th><th>МГц</th></tr></thead>
            <tbody>{cpuCores.map((c) => (
              <tr key={c.core}><td>{c.core}</td><td>{c.loadPct}%</td>
                <td style={{ color: c.tempC >= 95 ? 'var(--crit)' : c.tempC >= 85 ? 'var(--warn)' : 'inherit' }}>{c.tempC}</td>
                <td style={{ color: c.clockMHz < cpu.baseClockMHz ? 'var(--warn)' : 'inherit' }}>{c.clockMHz}</td></tr>))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h3>GPU <OriginTag origin={snap.origin} /></h3>
          {gpus.map((g) => (
            <div key={g.name} style={{ marginBottom: 14 }}>
              <b>{g.name}</b>
              <div className="kv"><span className="k">Загрузка</span><span className="v">{g.utilizationPct}%</span></div>
              <div className="kv"><span className="k">Температура</span><span className="v">{g.tempC} °C</span></div>
              <div className="kv"><span className="k">VRAM</span><span className="v">{g.vramMb} МБ</span></div>
              <div className="kv"><span className="k">Частота / мощность</span><span className="v">{g.clockMHz} МГц / {g.powerW} Вт</span></div>
            </div>
          ))}
        </div>
      </div>
      <div className="block-title" style={{ fontSize: 13, marginTop: 18 }}>Аномалии подсистемы</div>
      {findings.filter((f) => f.section === 'cpu-gpu').map((f) => <FindingCard key={f.id} f={f} evidence={evidence} />)}
    </div>
  );
}
