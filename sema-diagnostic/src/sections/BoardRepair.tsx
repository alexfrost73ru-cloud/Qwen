import { BOARD_REPAIR_STAGES, MEASUREMENT_RULES } from '../data/boardRepair';

export function BoardRepair() {
  return (
    <div>
      <div className="warn-note">
        Раздел описывает методологию Level-3 ремонта. В DEMO-режиме это база знаний:
        панель не заменяет измерения приборов. <b>Высохший/деградировавший конденсатор программно
        не диагностируется</b> — только визуальный осмотр и замер ESR/ёмкости.
      </div>
      <div className="grid cols-2">
        {BOARD_REPAIR_STAGES.map((s) => (
          <div className="card" key={s.id}>
            <h3>{s.title}</h3>
            <ul className="tight">{s.steps.map((x, i) => <li key={i}>{x}</li>)}</ul>
            <div className="block-title">Инструменты</div>
            <div>{s.tools.map((t) => <span key={t} className="src-chip" style={{ marginRight: 6 }}>{t}</span>)}</div>
            <div className="block-title">Доказательства этапа</div>
            <ul className="tight">{s.evidence.map((e, i) => <li key={i}>{e}</li>)}</ul>
          </div>
        ))}
      </div>
      <div className="card" style={{ marginTop: 14 }}>
        <h3>Правила фиксации результатов</h3>
        <ul className="tight">{MEASUREMENT_RULES.map((r, i) => <li key={i}>{r}</li>)}</ul>
      </div>
    </div>
  );
}
