import type { SystemSnapshot } from '../adapters/types';
import type { Evidence, Finding } from '../engine/types';
import { OriginTag, FindingCard } from '../components/ui';

export function Smart({ snap, findings, evidence }: { snap: SystemSnapshot; findings: Finding[]; evidence: Map<string, Evidence> }) {
  return (
    <div>
      {snap.disks.disks.map((d) => (
        <div className="card" key={d.device} style={{ marginBottom: 14 }}>
          <h3>{d.model} <span className={`health-${d.health}`}>[{d.health}]</span> <OriginTag origin={snap.origin} /></h3>
          <div className="sub">{d.device} · {d.interface} · {d.capacityGb} ГБ · серийный {d.serial}</div>
          <div className="grid cols-3">
            <div>
              <div className="kv"><span className="k">Наработка</span><span className="v">{d.powerOnHours} ч</span></div>
              <div className="kv"><span className="k">Циклы питания</span><span className="v">{d.powerCycles}</span></div>
              <div className="kv"><span className="k">Температура</span><span className="v">{d.temperatureC} °C</span></div>
            </div>
            <div>
              <div className="kv"><span className="k">Reallocated (5)</span><span className="v" style={{ color: d.reallocatedSectors > 0 ? 'var(--crit)' : 'var(--ok)' }}>{d.reallocatedSectors}</span></div>
              <div className="kv"><span className="k">Pending (197)</span><span className="v" style={{ color: d.pendingSectors > 0 ? 'var(--crit)' : 'var(--ok)' }}>{d.pendingSectors}</span></div>
              <div className="kv"><span className="k">Uncorrectable (198)</span><span className="v" style={{ color: d.uncorrectableSectors > 0 ? 'var(--crit)' : 'var(--ok)' }}>{d.uncorrectableSectors}</span></div>
            </div>
            <div>
              {d.wearLevelPct !== undefined && <div className="kv"><span className="k">Износ NAND</span><span className="v">{d.wearLevelPct}%</span></div>}
              {d.hostWritesGb !== undefined && <div className="kv"><span className="k">Host Writes</span><span className="v">{d.hostWritesGb} ГБ</span></div>}
              {d.hostReadsGb !== undefined && <div className="kv"><span className="k">Host Reads</span><span className="v">{d.hostReadsGb} ГБ</span></div>}
            </div>
          </div>
          <table className="tbl" style={{ marginTop: 10 }}>
            <thead><tr><th>ID</th><th>Атрибут</th><th>Raw</th><th>Норм.</th><th>Порог</th><th>Худшеет</th><th>Prefail</th></tr></thead>
            <tbody>{d.attrs.map((a) => (
              <tr key={a.id}><td>{a.id}</td><td>{a.name}</td>
                <td style={{ color: a.worsening && Number(a.raw) > 0 ? 'var(--warn)' : 'inherit' }}>{a.raw}</td>
                <td>{a.normalized}</td><td>{a.threshold}</td>
                <td>{a.worsening ? '↑' : '—'}</td><td>{a.prefail ? 'да' : 'нет'}</td></tr>))}
            </tbody>
          </table>
        </div>
      ))}
      <div className="block-title" style={{ fontSize: 13 }}>Аномалии накопителей</div>
      {findings.filter((f) => f.section === 'smart').map((f) => <FindingCard key={f.id} f={f} evidence={evidence} />)}
    </div>
  );
}
