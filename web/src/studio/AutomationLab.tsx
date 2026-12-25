import { useState } from 'react';
import { AlertTriangle, Download, Play, Plus, RotateCcw, Shield, Trash2, Upload } from 'lucide-react';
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

export function AutomationLab() {
  const rules = useFloraStore((s) => s.rules);
  const setRules = useFloraStore((s) => s.setRules);
  const resetRules = useFloraStore((s) => s.resetRules);
  const automationArmed = useFloraStore((s) => s.automationArmed);
  const setAutomationArmed = useFloraStore((s) => s.setAutomationArmed);
  const executeSafeAction = useFloraStore((s) => s.executeSafeAction);
  const eventLog = useFloraStore((s) => s.eventLog);

  const [gesture, setGesture] = useState<RuleGesture>('Swipe Right');
  const [action, setAction] = useState<SafeActionId>('next_slide');
  const [cooldownMs, setCooldownMs] = useState(700);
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
    setFeedback({ text: `Added "${newRule.name}".`, isError: false });
  };

  const handleExport = () => {
    const blob = new Blob([exportRulesJson(rules)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'floravision-automation-rules.json';
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ text: 'Exported validated rule JSON.', isError: false });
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
    <div className="fv-module-grid">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
        {/* Armed Safety Banner */}
        <section className="fv-panel" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 7 }}>
              <Shield size={16} color={automationArmed ? '#10b981' : '#f59e0b'} />
              Gesture Automation Workflow
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--fv-text-muted)' }}>
              Rules are <strong>disarmed by default</strong> so background hand movements never spawn objects unexpectedly. Discrete triggers require pose release before re-firing.
            </p>
          </div>
          <button
            type="button"
            aria-pressed={automationArmed}
            className={`fv-btn ${automationArmed ? 'fv-btn-emerald' : 'fv-btn-outline'}`}
            onClick={() => setAutomationArmed(!automationArmed)}
          >
            {automationArmed ? 'Automation Armed' : 'Enable Live Rules'}
          </button>
        </section>

        {/* Visual WHEN -> DO Builder */}
        <form onSubmit={handleAdd} className="fv-panel" style={{ padding: 14, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span className="fv-badge fv-badge-cyan">WHEN</span>
          <select aria-label="Trigger gesture" className="fv-select" value={gesture} onChange={(e) => setGesture(e.target.value as RuleGesture)}>
            {SUPPORTED_GESTURES.map((g) => (
              <option key={g} value={g}>{GESTURE_EMOJIS[g]} {g}</option>
            ))}
          </select>
          <span className="fv-badge fv-badge-violet">DO</span>
          <select aria-label="Action to execute" className="fv-select" value={action} onChange={(e) => setAction(e.target.value as SafeActionId)}>
            {(Object.keys(ACTION_REGISTRY) as SafeActionId[]).map((id) => (
              <option key={id} value={id}>{ACTION_REGISTRY[id].label}</option>
            ))}
          </select>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', color: 'var(--fv-text-muted)' }}>
            Cooldown
            <input type="number" className="fv-input fv-mono" style={{ width: 76 }} min={100} max={30000} step={100} value={cooldownMs} onChange={(e) => setCooldownMs(Number(e.target.value))} />
            ms
          </label>
          <button type="submit" className="fv-btn fv-btn-primary">
            <Plus size={14} /> Add Rule
          </button>
        </form>

        {conflicts.length > 0 && (
          <div role="alert" className="fv-badge-busy" style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid rgba(245,158,11,0.4)', display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.82rem' }}>
            <AlertTriangle size={14} /> Conflict detected: {conflicts.map((c) => c.gesture).join(', ')} mapped to multiple enabled rules.
          </div>
        )}

        {feedback && (
          <div role={feedback.isError ? 'alert' : 'status'} style={{ padding: '8px 12px', borderRadius: 8, fontSize: '0.82rem', background: feedback.isError ? 'var(--fv-rose-soft)' : 'var(--fv-emerald-soft)', color: feedback.isError ? '#fda4af' : '#6ee7b7' }}>
            {feedback.text}
          </div>
        )}

        {/* Rule Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 8 }}>
          {rules.map((r) => (
            <div key={r.id} className="fv-panel" style={{ padding: 12, display: 'grid', gap: 8, opacity: r.enabled ? 1 : 0.55 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="fv-badge fv-badge-violet">{GESTURE_EMOJIS[r.gesture]} {r.gesture}</span>
                <input
                  type="checkbox"
                  aria-label={`Enable ${r.name}`}
                  checked={r.enabled}
                  onChange={(e) => setRules(rules.map((it) => (it.id === r.id ? { ...it, enabled: e.target.checked } : it)))}
                />
              </div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>→ {ACTION_REGISTRY[r.action].label}</div>
              <div className="fv-mono" style={{ fontSize: '0.7rem', color: 'var(--fv-text-muted)' }}>cooldown: {r.cooldownMs} ms</div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 28, fontSize: '0.75rem' }} onClick={() => { executeSafeAction(r.action, 'pointer', `Test: ${r.gesture}`); setFeedback({ text: `Executed ${ACTION_REGISTRY[r.action].label}`, isError: false }); }}>
                  <Play size={11} /> Test
                </button>
                <button type="button" className="fv-btn fv-btn-ghost" aria-label={`Delete ${r.name}`} style={{ minBlockSize: 28, padding: '0 7px' }} onClick={() => setRules(rules.filter((it) => it.id !== r.id))}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right Rail: Schema Import/Export & Live Execution History */}
      <aside className="fv-right-rail">
        <section className="fv-panel" style={{ padding: 12, display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fv-text-muted)' }}>
            JSON Schema I/O
          </h3>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="fv-btn fv-btn-outline" style={{ flex: 1, fontSize: '0.76rem' }} onClick={handleExport}>
              <Download size={12} /> Export
            </button>
            <button type="button" className="fv-btn fv-btn-danger" style={{ flex: 1, fontSize: '0.76rem' }} onClick={() => { resetRules(); setFeedback({ text: 'Restored defaults.', isError: false }); }}>
              <RotateCcw size={12} /> Reset
            </button>
          </div>
          <textarea
            aria-label="Import Validated Rule JSON"
            className="fv-textarea fv-mono"
            rows={4}
            style={{ width: '100%', fontSize: '0.72rem' }}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='{"rules":[{"id":"r1","name":"Custom","gesture":"Swipe Right","action":"next_slide","enabled":true,"cooldownMs":600}]}'
          />
          <button type="button" className="fv-btn fv-btn-outline" disabled={!importText.trim()} onClick={handleImport}>
            <Upload size={12} /> Validate &amp; Import
          </button>
        </section>

        <section className="fv-panel" style={{ padding: 12, display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fv-text-muted)' }}>
            Execution History
          </h3>
          {!eventLog.length ? (
            <p style={{ fontSize: '0.78rem', color: 'var(--fv-text-muted)' }}>No actions executed yet.</p>
          ) : (
            <ul className="fv-mono" style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 4, maxHeight: 240, overflowY: 'auto', fontSize: '0.7rem' }}>
              {eventLog.map((ev) => (
                <li key={ev.id} className="fv-panel-alt" style={{ padding: '4px 7px' }}>
                  [{ev.time}] [{ev.source.toUpperCase()}] {ev.gesture} → {ev.action}
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
