import type { SystemSnapshot } from '../adapters/types';
import type { Evidence, Finding } from '../engine/types';
import { OriginTag, FindingCard } from '../components/ui';

export function Ram({ snap, findings, evidence }: { snap: SystemSnapshot; findings: Finding[]; evidence: Map<string, Evidence> }) {
  const r = snap.ram;
  const usedPct = Math.round((r.usedGb / r.totalGb) * 100);
  return (
    <div>
      <div className="grid cols-2">
        <div className="card">
          <h3>Память в целом <OriginTag origin={snap.origin} /></h3>
          <div className="kv"><span className="k">Установлено</span><span className="v">{r.totalGb} ГБ</span></div>
          <div className="kv"><span className="k">Использовано</span><span className="v">{r.usedGb} ГБ ({usedPct}%)</span></div>
          <div className="bar"><i style={{ width: `${usedPct}%`, background: usedPct > 90 ? 'var(--crit)' : 'var(--accent)' }} /></div>
          <div className="kv"><span className="k">Текущая частота</span><span className="v" style={{ color: r.configuredSpeedMTs < r.ratedSpeedMTs ? 'var(--warn)' : 'inherit' }}>{r.configuredSpeedMTs} МТ/с (паспорт {r.ratedSpeedMTs})</span></div>
          <div className="kv"><span className="k">XMP</span><span className="v">{r.xmpEnabled ? 'вкл' : 'выкл'}</span></div>
          <div className="kv"><span className="k">Последний MemTest</span><span className="v" style={{ color: r.memTestPassedLast === false ? 'var(--crit)' : 'inherit' }}>{r.memTestPassedLast === false ? 'ошибки' : r.memTestPassedLast ? 'без ошибок' : 'нет данных'}</span></div>
          <div className="kv"><span className="k">Page faults/с</span><span className="v">{r.pageFaultsPerSec}</span></div>
        </div>
        <div className="card">
          <h3>Модули</h3>
          <table className="tbl">
            <thead><tr><th>Слот</th><th>Произв.</th><th>Объём</th><th>Частота</th><th>Тайминги</th><th>В</th></tr></thead>
            <tbody>{r.sticks.map((s) => (
              <tr key={s.slot}><td>{s.slot}</td><td>{s.manufacturer}</td><td>{s.capacityGb} ГБ</td><td>{s.speedMTs}</td><td>{s.timings}</td><td>{s.voltage}</td></tr>))}
            </tbody>
          </table>
          <p className="note">Распаянные модули не заменяются штатно — учитывайте при подборе ремонта.</p>
        </div>
      </div>
      <div className="block-title" style={{ fontSize: 13, marginTop: 18 }}>Аномалии</div>
      {findings.filter((f) => f.section === 'ram').map((f) => <FindingCard key={f.id} f={f} evidence={evidence} />)}
    </div>
  );
}
