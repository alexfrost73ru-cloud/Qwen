import type { SystemSnapshot } from '../adapters/types';
import type { Evidence, Finding } from '../engine/types';
import { OriginTag, FindingCard } from '../components/ui';

const LEVEL_COLOR: Record<string, string> = {
  info: 'var(--txt-2)', warning: 'var(--warn)', error: 'var(--high)', critical: 'var(--crit)',
};

export function WindowsLogs({ snap, findings, evidence }: { snap: SystemSnapshot; findings: Finding[]; evidence: Map<string, Evidence> }) {
  const L = snap.windowsLogs;
  return (
    <div>
      <LogTable title={`WHEA-Logger (${L.whea.length})`} rows={L.whea} origin={snap.origin}
        hint="Event 18 — неисправимые MCE; Event 19 — исправленные ошибки шины. Регулярные повторы = аппаратная проблема." />
      <LogTable title={`Системные ошибки (${L.systemErrors.length})`} rows={L.systemErrors} origin={snap.origin}
        hint="Kernel-Power, Disk, volmgr, nvme — связываются с событиями WHEA по времени." />
      <LogTable title={`Kernel-Power / незапланированные перезагрузки (${L.kernelPowerEvents.length})`} rows={L.kernelPowerEvents} origin={snap.origin}
        hint="Event 41 без кода багчека часто означает мгновенное отключение питания (VRM/защита), а не BSOD." />
      <div className="block-title" style={{ fontSize: 13, marginTop: 16 }}>Вывод движка по журналам</div>
      {findings.filter((f) => f.section === 'windows-logs').map((f) => <FindingCard key={f.id} f={f} evidence={evidence} />)}
    </div>
  );
}

function LogTable({ title, rows, origin, hint }: { title: string; rows: SystemSnapshot['windowsLogs']['whea']; origin: SystemSnapshot['origin']; hint: string }) {
  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <h3>{title} <OriginTag origin={origin} /></h3>
      <p className="note">{hint}</p>
      <table className="tbl">
        <thead><tr><th>Время</th><th>Источник</th><th>ID</th><th>Уровень</th><th>Сообщение</th></tr></thead>
        <tbody>{rows.map((l, i) => (
          <tr key={i}>
            <td>{l.time.replace('T', ' ')}</td>
            <td>{l.source.split('.').pop()}{l.category ? ` [${l.category}]` : ''}</td>
            <td>{l.eventId}</td>
            <td style={{ color: LEVEL_COLOR[l.level] }}>{l.level}</td>
            <td style={{ fontFamily: 'inherit' }}>{l.message}</td>
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}
