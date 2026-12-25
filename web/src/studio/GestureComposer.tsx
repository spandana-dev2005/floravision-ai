import { useState } from 'react';
import { AlertTriangle, ChevronDown, Download, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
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

  const [gesture, setGesture] = useState<RuleGesture>('Open Palm');
  const [action, setAction] = useState<SafeActionId>('petal_burst');
  const [cooldownMs, setCooldownMs] = useState(800);
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const conflicts = detectRuleConflicts(rules);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const newRule: GestureRule = {
      id: `rule-${Date.now().toString(36)}`,
      name: `${gesture} → ${ACTION_REGISTRY[action].label}`,
      gesture,
      action,
      enabled: true,
      cooldownMs: Math.max(100, Math.min(30000, Math.round(cooldownMs))),
    };
    setRules([...rules, newRule]);
    setFeedback({ text: `Saved "${newRule.name}".`, isError: false });
  };

  const handleExport = () => {
    const blob = new Blob([exportRulesJson(rules)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'floravision-gesture-rules.json';
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ text: 'Exported rules JSON.', isError: false });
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
    <div style={{ display: 'grid', gap: 18 }}>
      <div>
        <h3 style={{ fontSize: '1.35rem', marginBottom: 4 }}>Custom Gesture Actions</h3>
        <p style={{ fontSize: '0.9rem', color: 'var(--fv-ink-soft)' }}>
          Pick what happens whenever you make a hand gesture.
        </p>
      </div>

      {/* Friendly WHEN -> DO Visual Builder */}
      <form onSubmit={handleAdd} className="fv-surface" style={{ padding: 20, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--fv-botanical)' }}>WHEN</span>
        <select aria-label="Trigger gesture" value={gesture} onChange={(e) => setGesture(e.target.value as RuleGesture)} style={{ padding: '9px 14px', borderRadius: 999, border: '1px solid var(--fv-border-strong)', background: '#fff', fontWeight: 600 }}>
          {SUPPORTED_GESTURES.map((g) => (
            <option key={g} value={g}>{GESTURE_EMOJIS[g]} {g}</option>
          ))}
        </select>
        <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--fv-violet)' }}>DO</span>
        <select aria-label="Action to run" value={action} onChange={(e) => setAction(e.target.value as SafeActionId)} style={{ padding: '9px 14px', borderRadius: 999, border: '1px solid var(--fv-border-strong)', background: '#fff', fontWeight: 600 }}>
          {(Object.keys(ACTION_REGISTRY) as SafeActionId[]).map((id) => (
            <option key={id} value={id}>{ACTION_REGISTRY[id].label}</option>
          ))}
        </select>
        <button type="submit" className="fv-btn fv-btn-primary">
          <Plus size={16} /> Add Action
        </button>
      </form>

      {conflicts.length > 0 && (
        <div role="alert" style={{ padding: '10px 14px', borderRadius: 12, background: 'var(--fv-gold-soft)', border: '1px solid #e5b963', display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
          <AlertTriangle size={16} color="#8a5d10" />
          <span>Multiple actions share: {conflicts.map((c) => c.gesture).join(', ')}. Both will run.</span>
        </div>
      )}

      {feedback && (
        <div role={feedback.isError ? 'alert' : 'status'} style={{ padding: '10px 14px', borderRadius: 10, background: feedback.isError ? 'var(--fv-rose-soft)' : 'var(--fv-sage-soft)', color: feedback.isError ? '#8b2e26' : '#144332', fontSize: '0.88rem' }}>
          {feedback.text}
        </div>
      )}

      {/* Simple Cards Instead of Admin Table */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12 }}>
        {rules.map((r) => (
          <div key={r.id} className="fv-surface" style={{ padding: 16, display: 'grid', gap: 10, opacity: r.enabled ? 1 : 0.6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="fv-pill fv-pill-violet">{GESTURE_EMOJIS[r.gesture]} {r.gesture}</span>
              <input
                type="checkbox"
                aria-label={`Enable ${r.name}`}
                checked={r.enabled}
                onChange={(e) => setRules(rules.map((it) => (it.id === r.id ? { ...it, enabled: e.target.checked } : it)))}
              />
            </div>
            <div style={{ fontWeight: 700, fontSize: '1rem' }}>→ {ACTION_REGISTRY[r.action].label}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 32, padding: '4px 12px', fontSize: '0.8rem' }} onClick={() => { executeSafeAction(r.action, 'pointer', `Preview: ${r.gesture}`); setFeedback({ text: `Triggered ${ACTION_REGISTRY[r.action].label}`, isError: false }); }}>
                Try it
              </button>
              <button type="button" className="fv-btn fv-btn-ghost" aria-label={`Delete ${r.name}`} style={{ minBlockSize: 32, padding: '4px 8px' }} onClick={() => setRules(rules.filter((it) => it.id !== r.id))}>
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Expandable Advanced JSON & Table Tools */}
      <details className="fv-surface" style={{ padding: 16 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
          <ChevronDown size={16} /> Advanced table, cooldowns &amp; JSON import/export
        </summary>
        <div style={{ display: 'grid', gap: 14, marginTop: 14 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={{ fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              Default cooldown (ms):
              <input type="number" min={100} max={30000} step={100} value={cooldownMs} onChange={(e) => setCooldownMs(Number(e.target.value))} style={{ width: 92, padding: '6px 8px', borderRadius: 8, border: '1px solid var(--fv-border-strong)' }} />
            </label>
            <button type="button" className="fv-btn fv-btn-outline" onClick={handleExport}><Download size={14} /> Export JSON</button>
            <button type="button" className="fv-btn fv-btn-danger" onClick={() => { resetRules(); setFeedback({ text: 'Restored defaults.', isError: false }); }}><RotateCcw size={14} /> Reset Defaults</button>
          </div>
          <textarea
            id="import-json"
            aria-label="Import Validated Rule JSON"
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='{"rules":[{"id":"r1","name":"Custom","gesture":"Peace Sign","action":"petal_burst","enabled":true,"cooldownMs":600}]}'
            className="fv-mono"
            style={{ width: '100%', padding: 10, borderRadius: 10, border: '1px solid var(--fv-border-strong)', fontSize: '0.8rem' }}
          />
          <div>
            <button type="button" className="fv-btn fv-btn-outline" onClick={handleImport} disabled={!importText.trim()}>
              <Upload size={14} /> Validate &amp; Import Rules
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}
