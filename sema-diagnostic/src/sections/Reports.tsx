import { useState } from 'react';
import type { SystemSnapshot } from '../adapters/types';
import type { Evidence, Finding } from '../engine/types';
import { overallRisk } from '../engine/diagnose';

function buildMarkdown(snap: SystemSnapshot, findings: Finding[], evidence: Map<string, Evidence>): string {
  const L: string[] = [];
  L.push('# SЁMA Diagnostic — отчёт');
  L.push('');
  L.push(`> ⚠️ **ДЕМО-РЕЖИМ**: все данные искусственные (origin=DEMO). Браузер не имеет доступа к датчикам.`);
  L.push('');
  L.push(`- Машина: ${snap.machine.model} / ${snap.machine.serial}`);
  L.push(`- ОС: ${snap.machine.os}`);
  L.push(`- Снимок: ${snap.collectedAt}`);
  L.push(`- Общий риск: **${overallRisk(findings)}**`);
  L.push('');
  for (const f of findings) {
    L.push(`## ${f.title} (\`${f.id}\`)`);
    L.push(`- Раздел: ${f.section} · Риск: **${f.severity}** · Тип сигнала: ${f.signalType} · Происхождение: ${f.origin}`);
    L.push(`- Вывод: ${f.summary}`);
    L.push('');
    L.push('### Доказательства');
    for (const id of f.evidenceIds) {
      const e = evidence.get(id);
      if (!e) continue;
      L.push(`- [${e.kind === 'fact' ? 'ФАКТ' : 'ГИПОТЕЗА'}] ${e.label}${e.value !== undefined ? `: ${e.value}${e.unit ?? ''}` : ''}${e.norm ? ` (норма: ${e.norm})` : ''} — ${e.source}`);
    }
    L.push('');
    L.push('### Гипотезы');
    for (const h of f.hypotheses) {
      L.push(`- (${h.confidence}) ${h.statement}`);
      for (const v of h.verification) L.push(`  - проверка: ${v}`);
    }
    L.push('');
    L.push('### Следующие шаги');
    for (const c of f.nextChecks) L.push(`- ${c}`);
    L.push('');
    L.push('### Исправления (только после подтверждения)');
    for (const r of f.remedies) {
      L.push(`- [риск: ${r.risk}] ${r.title}`);
      for (const s of r.steps) L.push(`  - ${s}`);
      L.push(`  - подтверждение: ${r.verification.join('; ')}`);
    }
    L.push('');
  }
  return L.join('\n');
}

function download(name: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

export function Reports({ snap, findings, evidence }: { snap: SystemSnapshot; findings: Finding[]; evidence: Map<string, Evidence> }) {
  const [preview, setPreview] = useState(true);
  const md = buildMarkdown(snap, findings, evidence);
  const json = JSON.stringify({ report: 'SEMA-DIAGNOSTIC', demo: snap.origin === 'DEMO', snapshot: snap, findings, evidence: [...evidence.values()] }, null, 2);
  return (
    <div>
      <div className="card">
        <h3>Экспорт заключения</h3>
        <p className="note">Отчёт включает факты, гипотезы, доказательства и план проверки — с явной маркировкой DEMO.</p>
        <div style={{ display: 'flex', gap: 10, margin: '10px 0' }}>
          <button className="primary" onClick={() => download('sema-report.md', md, 'text/markdown')}>Скачать Markdown</button>
          <button className="confirm-fix" onClick={() => download('sema-report.json', json, 'application/json')}>Скачать JSON</button>
          <label className="note"><input type="checkbox" checked={preview} onChange={(e) => setPreview(e.target.checked)} /> предпросмотр</label>
        </div>
        {preview && (
          <pre style={{ background: 'var(--bg-3)', padding: 14, borderRadius: 8, maxHeight: 520, overflow: 'auto', fontSize: 12, whiteSpace: 'pre-wrap' }}>
            {md}
          </pre>
        )}
      </div>
    </div>
  );
}
