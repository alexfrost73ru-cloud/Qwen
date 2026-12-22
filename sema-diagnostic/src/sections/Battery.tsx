import type { SystemSnapshot } from '../adapters/types';
import type { Evidence, Finding } from '../engine/types';
import { OriginTag, FindingCard } from '../components/ui';

export function Battery({ snap, findings, evidence }: { snap: SystemSnapshot; findings: Finding[]; evidence: Map<string, Evidence> }) {
  const b = snap.battery;
  const healthPct = Math.max(0, 100 - b.wearPct);
  return (
    <div>
      <div className="grid cols-2">
        <div className="card">
          <h3>Батарея <OriginTag origin={snap.origin} /></h3>
          <div className="kv"><span className="k">Присутствует</span><span className="v">{b.present ? 'да' : 'нет'}</span></div>
          <div className="kv"><span className="k">Design Capacity</span><span className="v">{b.designCapacityMah} мА·ч</span></div>
          <div className="kv"><span className="k">Full Charge Capacity</span><span className="v">{b.fullChargeCapacityMah} мА·ч</span></div>
          <div className="kv"><span className="k">Циклы</span><span className="v">{b.cycleCount ?? 'н/д'}</span></div>
          <div className="kv"><span className="k">Статус</span><span className="v">{b.status}</span></div>
          <div className="kv"><span className="k">Напряжение / ток</span><span className="v">{b.voltage} В / {b.rateNowMa} мА</span></div>
          <div className="block-title">Остаточная ёмкость</div>
          <div className="num-big" style={{ color: healthPct < 60 ? 'var(--crit)' : healthPct < 80 ? 'var(--warn)' : 'var(--ok)' }}>{healthPct}%</div>
          <div className="bar"><i style={{ width: `${healthPct}%`, background: healthPct < 60 ? 'var(--crit)' : 'var(--accent)' }} /></div>
          <p className="warn-note">Программа НЕ может обнаружить вздутие/деградацию ячеек напрямую — только косвенно по ёмкости и саморазряду. Обязателен физический осмотр.</p>
        </div>
        <div className="card">
          <h3>Внешнее питание</h3>
          <div className="kv"><span className="k">Адаптер</span><span className="v">{b.adapterWatt} Вт</span></div>
          {snap.sensors.channels.filter(c => c.id.startsWith('v-') || c.id.startsWith('a-')).map((c) => (
            <div className="kv" key={c.id}><span className="k">{c.name}</span><span className="v">{c.value} {c.unit}</span></div>
          ))}
          <p className="note">Оценка качества контакта DC-джека и адаптера — мультиметром (см. карточки компонентов).</p>
        </div>
      </div>
      <div className="block-title" style={{ fontSize: 13, marginTop: 18 }}>Аномалии</div>
      {findings.filter((f) => f.section === 'battery').map((f) => <FindingCard key={f.id} f={f} evidence={evidence} />)}
    </div>
  );
}
