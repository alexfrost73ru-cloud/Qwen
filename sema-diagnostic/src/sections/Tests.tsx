import { useState } from 'react';
import { STRESS_PLANS, guardDecision, planRisk } from '../data/stressPlans';
import { RiskTag } from '../components/ui';

/** Раздел «Тесты»: панель read-only формирует ПЛАН и симулирует
 *  работу аварийного стража. Реальный запуск — только Windows Agent. */
export function Tests() {
  const [simTemp, setSimTemp] = useState(88);
  const [simSecondsAtWarn, setSimSecondsAtWarn] = useState(0);
  const activePlan = STRESS_PLANS[0];
  const decision = guardDecision(simTemp, simSecondsAtWarn, activePlan);

  return (
    <div>
      <div className="warn-note">
        Браузерная версия НЕ запускает нагрузку. Ниже — правила стресс-тестов и работа
        защитного алгоритма (температурный контроль + аварийная остановка), который унаследует Windows Agent.
      </div>
      <div className="grid cols-2">
        {STRESS_PLANS.map((p) => (
          <div className="card" key={p.id}>
            <h3>{p.name} <RiskTag level={planRisk(p)} /></h3>
            <div className="sub">{p.description}</div>
            <div className="kv"><span className="k">Длительность</span><span className="v">{p.durationMin} мин</span></div>
            <div className="kv"><span className="k">Порог предупреждения</span><span className="v">{p.tempWarnC} °C</span></div>
            <div className="kv"><span className="k">Аварийный стоп</span><span className="v" style={{ color: 'var(--crit)' }}>{p.tempAbortC} °C</span></div>
            <div className="kv"><span className="k">Максимум в зоне warn</span><span className="v">{p.maxSecondsAtWarn} с</span></div>
            <div className="block-title">Предусловия</div>
            <ul className="tight">{p.prerequisites.map((s, i) => <li key={i}>{s}</li>)}</ul>
            <p className="note">{p.readOnlyNote}</p>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h3>Симулятор аварийной остановки (план: {activePlan.name})</h3>
        <div className="kv"><span className="k">Температура: <b className="mono">{simTemp} °C</b></span>
          <input type="range" min={60} max={105} value={simTemp} onChange={(e) => setSimTemp(Number(e.target.value))} style={{ width: 260 }} /></div>
        <div className="kv"><span className="k">Время в зоне warn: <b className="mono">{simSecondsAtWarn} с</b></span>
          <input type="range" min={0} max={120} value={simSecondsAtWarn} onChange={(e) => setSimSecondsAtWarn(Number(e.target.value))} style={{ width: 260 }} /></div>
        <div className="ev" style={{ marginTop: 10 }}>
          Решение стража:&nbsp;
          <b style={{ color: decision.action === 'abort' ? 'var(--crit)' : decision.action === 'warn' ? 'var(--warn)' : 'var(--ok)' }}>
            {decision.action === 'abort' ? '⛔ АВАРИЙНЫЙ СТОП' : decision.action === 'warn' ? '⚠ Предупреждение' : '✓ Продолжать'}
          </b>
          <div className="src">{decision.reason}</div>
        </div>
      </div>
    </div>
  );
}
