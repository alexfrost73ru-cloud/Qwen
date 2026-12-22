import type { DataOrigin, Evidence, Finding, RiskLevel } from '../engine/types';
import { cardById } from '../data/components';

/** Метка происхождения данных: ДЕМО никогда не выдаётся за реальность. */
export function OriginTag({ origin }: { origin: DataOrigin }) {
  return origin === 'DEMO'
    ? <span className="tag demo" title="Искусственные демо-данные: браузер не имеет доступа к датчикам">ДЕМО-ДАННЫЕ</span>
    : <span className="tag fact">АГЕНТ</span>;
}

export function RiskTag({ level }: { level: RiskLevel }) {
  return <span className={`tag risk-${level}`}>риск: {level}</span>;
}

export function Sparkline({ values, warn, crit, unit }: { values: number[]; warn?: number; crit?: number; unit: string }) {
  const w = 220, h = 46, pad = 3;
  const min = Math.min(...values, warn ?? Infinity) - 2;
  const max = Math.max(...values, crit ?? -Infinity) + 2;
  const x = (i: number) => pad + (i / (values.length - 1)) * (w - pad * 2);
  const y = (v: number) => h - pad - ((v - min) / (max - min)) * (h - pad * 2);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = values[values.length - 1];
  const color = crit !== undefined && last >= crit ? 'var(--crit)' : warn !== undefined && last >= warn ? 'var(--warn)' : 'var(--accent)';
  return (
    <svg className="spark" width={w} height={h} role="img" aria-label={`график ${unit}`}>
      {warn !== undefined && <line x1={0} x2={w} y1={y(warn)} y2={y(warn)} stroke="var(--warn)" strokeDasharray="3 3" strokeWidth="1" opacity=".6" />}
      {crit !== undefined && <line x1={0} x2={w} y1={y(crit)} y2={y(crit)} stroke="var(--crit)" strokeDasharray="3 3" strokeWidth="1" opacity=".6" />}
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" />
    </svg>
  );
}

export function EvidenceRow({ e }: { e: Evidence }) {
  return (
    <div className="ev">
      <span className={`tag ${e.kind === 'fact' ? 'fact' : 'hyp'}`}>{e.kind === 'fact' ? 'ФАКТ' : 'ГИПОТЕЗА'}</span>
      {e.label}{e.value !== undefined && <> — <b className="mono">{e.value}{e.unit ?? ''}</b></>}
      {e.norm && <> <span className="note">(норма: {e.norm})</span></>}
      <div className="src">источник: {e.source} · {e.origin === 'DEMO' ? 'демо-значения' : 'агент'} {e.timestamp ? `· ${e.timestamp}` : ''}</div>
    </div>
  );
}

/** Карточка аномалии: доказательства → гипотезы → проверки → исправления → подтверждение. */
export function FindingCard({ f, evidence }: { f: Finding; evidence: Map<string, Evidence> }) {
  return (
    <details className={`finding sev-${f.severity}`} data-testid={`finding-${f.id}`}>
      <summary>
        <RiskTag level={f.severity} />
        <OriginTag origin={f.origin} />
        <b>{f.title}</b>
        <span className="note mono">{f.id}</span>
      </summary>
      <div className="finding-body">
        <p>{f.summary}</p>

        <div className="block-title">Доказательства ({f.evidenceIds.length})</div>
        {f.evidenceIds.map((id) => { const e = evidence.get(id); return e ? <EvidenceRow key={id} e={e} /> : null; })}

        <div className="block-title">Вероятные причины (гипотезы — не факты)</div>
        {f.hypotheses.map((h) => (
          <div className="hyp-card" key={h.id}>
            <span className="tag hyp conf">уверенность: {h.confidence}</span>
            <b>{h.statement}</b>
            <div className="block-title" style={{ marginTop: 8 }}>Как проверить</div>
            <ul className="tight">{h.verification.map((v, i) => <li key={i}>{v}</li>)}</ul>
            {h.contradictingEvidenceIds.length > 0 && (
              <div className="note">⚠ Противоречащие данные: {h.contradictingEvidenceIds.map((id) => evidence.get(id)?.label).filter(Boolean).join('; ')}</div>
            )}
          </div>
        ))}

        <div className="block-title">Следующие проверки</div>
        <ul className="tight">{f.nextChecks.map((c, i) => <li key={i}>{c}</li>)}</ul>

        <div className="block-title">Безопасные способы исправления (только после подтверждения)</div>
        {f.remedies.map((r) => <RemedyBlock key={r.id} r={r} />)}

        {f.componentCardIds && f.componentCardIds.length > 0 && (
          <>
            <div className="block-title">Связанные компоненты</div>
            {f.componentCardIds.map((id) => {
              const c = cardById(id);
              return c ? <span key={id} className="src-chip" style={{ marginRight: 6 }}>{c.name}{!c.softwareDiagnosable && ' ⛔не программно'}</span> : null;
            })}
          </>
        )}
      </div>
    </details>
  );
}

import { useState } from 'react';
import type { Remedy } from '../engine/types';

function RemedyBlock({ r }: { r: Remedy }) {
  const [confirmed, setConfirmed] = useState(false);
  return (
    <div className="hyp-card">
      <RiskTag level={r.risk} /> <b>{r.title}</b>
      <ul className="tight">{r.steps.map((s, i) => <li key={i}>{s}</li>)}</ul>
      {r.tools && <div className="note">Инструменты: {r.tools.join(', ')}</div>}
      <div className="block-title">Подтверждение результата</div>
      <ul className="tight">{r.verification.map((v, i) => <li key={i}>{v}</li>)}</ul>
      {!confirmed ? (
        <button className="confirm-fix" onClick={() => setConfirmed(true)}>
          Подтверждаю понимание рисков → показать порядок действий
        </button>
      ) : (
        <div className="warn-note">
          Панель работает в режиме <b>read-only</b>: применение возможно только Windows Agent
          с явным согласием оператора. Чек-лист для ручного выполнения открыт.
        </div>
      )}
    </div>
  );
}
