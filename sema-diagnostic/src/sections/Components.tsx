import { useState } from 'react';
import { COMPONENT_CARDS } from '../data/components';

const CAT_LABEL: Record<string, string> = {
  cooling: 'Охлаждение', power: 'Питание', memory: 'Память', storage: 'Накопители', board: 'Плата', battery: 'Батарея',
};

export function Components() {
  const [cat, setCat] = useState<string>('all');
  const list = COMPONENT_CARDS.filter((c) => cat === 'all' || c.category === cat);
  return (
    <div>
      <div style={{ marginBottom: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className={`nav-item ${cat === 'all' ? 'active' : ''}`} style={{ width: 'auto' }} onClick={() => setCat('all')}>Все</button>
        {Object.entries(CAT_LABEL).map(([k, v]) => (
          <button key={k} className={`nav-item ${cat === k ? 'active' : ''}`} style={{ width: 'auto' }} onClick={() => setCat(k)}>{v}</button>
        ))}
      </div>
      <div className="grid cols-2">
        {list.map((c) => (
          <div className="card" key={c.id}>
            <h3>{c.name} <span className="tag fact">{CAT_LABEL[c.category]}</span></h3>
            {!c.softwareDiagnosable && (
              <div className="warn-note">⛔ Программная диагностика невозможна: {c.physicalOnlyNote ?? 'требуется физический контроль и измерения'}</div>
            )}
            {c.softwareDiagnosable && c.physicalOnlyNote && (
              <p className="note">Косвенно программно; подтверждение офлайн: {c.physicalOnlyNote}</p>
            )}
            <div className="block-title">Назначение</div><p>{c.purpose}</p>
            <div className="block-title">Типовые отказы</div>
            <ul className="tight">{c.failureModes.map((f, i) => <li key={i}>{f}</li>)}</ul>
            <div className="block-title">Симптомы</div>
            <ul className="tight">{c.symptoms.map((f, i) => <li key={i}>{f}</li>)}</ul>
            <div className="block-title">Методы проверки</div>
            <ul className="tight">{c.checkMethods.map((f, i) => <li key={i}>{f}</li>)}</ul>
            <div className="block-title">Инструменты</div>
            <div>{c.tools.map((t) => <span key={t} className="src-chip" style={{ marginRight: 6 }}>{t}</span>)}</div>
            <div className="block-title">Ремонт / замена</div>
            <ul className="tight">{c.repair.map((f, i) => <li key={i}>{f}</li>)}</ul>
            <div className="block-title">Документация</div>
            <div className="note mono">
              {[c.docs.datasheet && `datasheet: ${c.docs.datasheet}`,
                c.docs.boardview && `boardview: ${c.docs.boardview}`,
                c.docs.schematic && `schematic: ${c.docs.schematic}`,
                c.docs.illustration && `иллюстрация: ${c.docs.illustration}`].filter(Boolean).join(' · ') || 'уточняется по модели платы'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
