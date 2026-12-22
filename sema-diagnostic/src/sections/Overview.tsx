import type { SystemSnapshot } from '../adapters/types';
import type { Evidence, Finding } from '../engine/types';
import { overallRisk } from '../engine/diagnose';
import { OriginTag, RiskTag, FindingCard } from '../components/ui';

export function Overview({ snap, findings, evidence }: { snap: SystemSnapshot; findings: Finding[]; evidence: Map<string, Evidence> }) {
  const risk = overallRisk(findings);
  const crit = findings.filter((f) => f.severity === 'критический').length;
  return (
    <div>
      <div className="grid cols-3">
        <div className="card">
          <h3>Общий риск системы</h3>
          <div className="num-big"><RiskTag level={risk} /></div>
          <p className="note">Найдено аномалий: {findings.length}, критических: {crit}. Оценка по DEMO-данным — см. баннер.</p>
        </div>
        <div className="card">
          <h3>Машина <OriginTag origin={snap.origin} /></h3>
          <div className="kv"><span className="k">Модель</span><span className="v">{snap.machine.model}</span></div>
          <div className="kv"><span className="k">Серийный</span><span className="v">{snap.machine.serial}</span></div>
          <div className="kv"><span className="k">ОС</span><span className="v">{snap.machine.os}</span></div>
          <div className="kv"><span className="k">BIOS</span><span className="v">{snap.machine.bios}</span></div>
          <div className="kv"><span className="k">Аптайм</span><span className="v">{snap.machine.uptimeHours} ч</span></div>
        </div>
        <div className="card">
          <h3>Ключевые показатели</h3>
          <div className="kv"><span className="k">CPU Package</span><span className="v" style={{ color: 'var(--crit)' }}>{snap.sensors.channels.find(c=>c.id==='t-cpu-pkg')?.value} °C</span></div>
          <div className="kv"><span className="k">Заряд/износ АКБ</span><span className="v">{Math.round(100 - snap.battery.wearPct)} % остаток</span></div>
          <div className="kv"><span className="k">Диски с WARNING/BAD</span><span className="v">{snap.disks.disks.filter(d=>d.health!=='OK').length} из {snap.disks.disks.length}</span></div>
          <div className="kv"><span className="k">WHEA-события</span><span className="v">{snap.windowsLogs.whea.length}</span></div>
          <div className="kv"><span className="k">Kernel-Power 41</span><span className="v">{snap.windowsLogs.kernelPowerEvents.filter(l=>l.eventId===41).length}</span></div>
        </div>
      </div>
      <div className="block-title" style={{ fontSize: 13, marginTop: 22 }}>Главные находки (по убыванию риска)</div>
      {[...findings].sort((a,b)=>rank(b.severity)-rank(a.severity)).slice(0,4).map(f=> <FindingCard key={f.id} f={f} evidence={evidence} />)}
      <div className="footer">Принцип панели: сначала резервное копирование данных, затем диагностика, затем вмешательство. Любое исправление — только после подтверждения результата следующего шага.</div>
    </div>
  );
}
function rank(r: string): number { return { 'низкий':1, 'средний':2, 'высокий':3, 'критический':4 }[r as 'низкий'] ?? 0; }
