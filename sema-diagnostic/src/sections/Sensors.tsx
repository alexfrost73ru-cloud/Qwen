import type { SystemSnapshot } from '../adapters/types';
import { Sparkline, OriginTag } from '../components/ui';
import { evaluateThreshold, detectDegradation } from '../engine/anomaly';
import type { MetricReading } from '../engine/types';

export function Sensors({ snap }: { snap: SystemSnapshot }) {
  return (
    <div className="grid cols-2">
      {snap.sensors.channels.map((c) => {
        const reading: MetricReading = { id: c.id, name: c.name, value: c.value, unit: c.unit,
          threshold: { metric: c.id, warnAbove: c.warnAbove, critAbove: c.critAbove, warnBelow: c.warnBelow, critBelow: c.critBelow, unit: c.unit },
          history: c.history, origin: snap.origin, source: c.source, timestamp: '' };
        const v = evaluateThreshold(reading);
        const deg = detectDegradation(c.history, 0.3);
        const color = v.level === 'критический' ? 'var(--crit)' : v.level === 'высокий' ? 'var(--warn)' : 'var(--ok)';
        return (
          <div className="card" key={c.id}>
            <h3>{c.name} <OriginTag origin={snap.origin} /></h3>
            <div className="sub">источник: {c.source} · тренд: {deg === 'up' ? '↑ рост' : deg === 'down' ? '↓ снижение' : '→ стабилен'}</div>
            <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end' }}>
              <div className="num-big" style={{ color }}>{c.value}<span style={{ fontSize: 13 }}> {c.unit}</span></div>
              <Sparkline values={c.history} warn={c.warnAbove} crit={c.critAbove} unit={c.unit} />
            </div>
            <div className="bar"><i style={{ width: `${Math.min(100, Math.abs(c.value))}%`, background: color }} /></div>
            <p className="note" style={{ color }}>{v.message}</p>
          </div>
        );
      })}
    </div>
  );
}
