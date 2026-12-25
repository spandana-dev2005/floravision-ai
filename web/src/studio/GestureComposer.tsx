import { useState } from 'react';
import { AlertTriangle, Download, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useFloraStore } from '../app/store';
import { GESTURE_EMOJIS, type RuleGesture } from '../gestures/types';
import {
  ACTION_REGISTRY,
  detectRuleConflicts,
  exportRulesJson,
  importRulesJson,
  SUPPORTED_GESTURES,
  type GestureRule,
  type SafeActionId,
} from '../interaction/ruleEngine';

export function GestureComposer() {
  const rules = useFloraStore((s) => s.rules);
  const setRules = useFloraStore((s) => s.setRules);
  const resetRules = useFloraStore((s) => s.resetRules);
  const executeSafeAction = useFloraStore((s) => s.executeSafeAction);

  const [name, setName] = useState('');
  const [gesture, setGesture] = useState<RuleGesture>('Open Palm');
  const [action, setAction] = useState<SafeActionId>('petal_burst');
  const [cooldownMs, setCooldownMs] = useState(800);
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const conflicts = detectRuleConflicts(rules);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const safeName = name.trim() || `${gesture} → ${ACTION_REGISTRY[action].label}`;
    const newRule: GestureRule = {
      id: `rule-${Date.now().toString(36)}`,
      name: safeName.slice(0, 80),
      gesture,
      action,
      enabled: true,
      cooldownMs: Math.max(100, Math.min(30000, Math.round(cooldownMs))),
    };
    setRules([...rules, newRule]);
    setName('');
    setFeedback({ text: `Added rule "${newRule.name}". Saved locally.`, isError: false });
  };

  const handleExport = () => {
    const json = exportRulesJson(rules);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'floravision-gesture-rules.json';
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ text: 'Exported rules to floravision-gesture-rules.json.', isError: false });
  };

  const handleImport = () => {
    const res = importRulesJson(importText);
    if (res.errors.length) {
      setFeedback({ text: `Import rejected: ${res.errors.join(' | ')}`, isError: true });
      return;
    }
    setRules(res.rules);
    setImportText('');
    setFeedback({ text: `Imported ${res.rules.length} validated rules.`, isError: false });
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: '1.5rem' }}>Gesture Composer</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--fv-ink-soft)' }}>
            Configure declarative <strong>WHEN gesture DO safe action</strong> rules. Schema-validated, persisted locally, zero arbitrary code execution.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="fv-btn fv-btn-outline" onClick={handleExport}>
            <Download size={15} /> Export JSON
          </button>
          <button type="button" className="fv-btn fv-btn-danger" onClick={() => { resetRules(); setFeedback({ text: 'Restored default rule set.', isError: false }); }}>
            <RotateCcw size={15} /> Reset Defaults
          </button>
        </div>
      </div>

      {conflicts.length > 0 && (
        <div role="alert" style={{ padding: '12px 16px', borderRadius: 12, background: 'var(--fv-gold-soft)', border: '1px solid #e6b85c', display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.9rem' }}>
          <AlertTriangle size={18} color="#7c5610" />
          <span>
            Multiple enabled rules share a gesture ({conflicts.map((c) => c.gesture).join(', ')}). Both actions will fire when cooldowns allow.
          </span>
        </div>
      )}

      {feedback && (
        <div role={feedback.isError ? 'alert' : 'status'} style={{ padding: '10px 14px', borderRadius: 10, background: feedback.isError ? 'var(--fv-coral-soft)' : 'var(--fv-sage-soft)', color: feedback.isError ? '#9e2f20' : '#144332', fontSize: '0.88rem' }}>
          {feedback.text}
        </div>
      )}

      {/* Add Rule Form */}
      <form onSubmit={handleAdd} className="fv-surface" style={{ padding: 18, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, alignItems: 'end' }}>
        <div>
          <label htmlFor="rule-name" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }}>Rule Name</label>
          <input id="rule-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Joy Wave" style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid var(--fv-border-strong)' }} />
        </div>
        <div>
          <label htmlFor="rule-gesture" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }}>WHEN Gesture</label>
          <select id="rule-gesture" value={gesture} onChange={(e) => setGesture(e.target.value as RuleGesture)} style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid var(--fv-border-strong)', background: '#fff' }}>
            {SUPPORTED_GESTURES.map((g) => (
              <option key={g} value={g}>{GESTURE_EMOJIS[g]} {g}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="rule-action" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }}>DO Action</label>
          <select id="rule-action" value={action} onChange={(e) => setAction(e.target.value as SafeActionId)} style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid var(--fv-border-strong)', background: '#fff' }}>
            {(Object.keys(ACTION_REGISTRY) as SafeActionId[]).map((id) => (
              <option key={id} value={id}>{ACTION_REGISTRY[id].label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="rule-cooldown" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }}>Cooldown (ms)</label>
          <input id="rule-cooldown" type="number" min={100} max={30000} step={100} value={cooldownMs} onChange={(e) => setCooldownMs(Number(e.target.value))} style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid var(--fv-border-strong)' }} />
        </div>
        <button type="submit" className="fv-btn fv-btn-primary">
          <Plus size={16} /> Add Rule
        </button>
      </form>

      {/* Active Rules Table */}
      <div className="fv-surface" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
          <caption className="visually-hidden">Configured Gesture Composer Rules</caption>
          <thead>
            <tr style={{ background: 'var(--fv-cream)', textAlign: 'left' }}>
              <th scope="col" style={{ padding: '10px 14px' }}>Active</th>
              <th scope="col" style={{ padding: '10px 14px' }}>Rule</th>
              <th scope="col" style={{ padding: '10px 14px' }}>WHEN</th>
              <th scope="col" style={{ padding: '10px 14px' }}>DO</th>
              <th scope="col" style={{ padding: '10px 14px' }}>Cooldown</th>
              <th scope="col" style={{ padding: '10px 14px' }}>Controls</th>
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id} style={{ borderTop: '1px solid var(--fv-border)' }}>
                <td style={{ padding: '10px 14px' }}>
                  <input
                    type="checkbox"
                    aria-label={`Enable rule ${r.name}`}
                    checked={r.enabled}
                    onChange={(e) =>
                      setRules(rules.map((item) => (item.id === r.id ? { ...item, enabled: e.target.checked } : item)))
                    }
                  />
                </td>
                <td style={{ padding: '10px 14px', fontWeight: 600 }}>{r.name}</td>
                <td style={{ padding: '10px 14px' }}>
                  <span className="fv-pill fv-pill-violet">{GESTURE_EMOJIS[r.gesture]} {r.gesture}</span>
                </td>
                <td style={{ padding: '10px 14px' }}>{ACTION_REGISTRY[r.action].label}</td>
                <td className="fv-mono" style={{ padding: '10px 14px', fontSize: '0.82rem' }}>{r.cooldownMs} ms</td>
                <td style={{ padding: '10px 14px', display: 'flex', gap: 6 }}>
                  <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 32, padding: '4px 10px', fontSize: '0.8rem' }} onClick={() => { executeSafeAction(r.action, 'pointer', `Test: ${r.gesture}`); setFeedback({ text: `Triggered "${ACTION_REGISTRY[r.action].label}".`, isError: false }); }}>
                    Test
                  </button>
                  <button type="button" className="fv-btn fv-btn-danger" style={{ minBlockSize: 32, padding: '4px 10px' }} aria-label={`Delete rule ${r.name}`} onClick={() => setRules(rules.filter((item) => item.id !== r.id))}>
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* JSON Import */}
      <div className="fv-surface" style={{ padding: 16, display: 'grid', gap: 10 }}>
        <label htmlFor="import-json" style={{ fontSize: '0.86rem', fontWeight: 700 }}>Import Validated Rule JSON</label>
        <textarea
          id="import-json"
          rows={4}
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder='{"rules":[{"id":"r1","name":"Custom","gesture":"Peace Sign","action":"petal_burst","enabled":true,"cooldownMs":600}]}'
          className="fv-mono"
          style={{ width: '100%', padding: 10, borderRadius: 10, border: '1px solid var(--fv-border-strong)', fontSize: '0.8rem' }}
        />
        <div>
          <button type="button" className="fv-btn fv-btn-outline" onClick={handleImport} disabled={!importText.trim()}>
            <Upload size={15} /> Validate &amp; Import Rules
          </button>
        </div>
      </div>
    </div>
  );
}
