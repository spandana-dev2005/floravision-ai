import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RULES,
  detectRuleConflicts,
  exportRulesJson,
  importRulesJson,
  RuleCooldownTracker,
  validateRule,
} from '../../src/interaction/ruleEngine';

describe('Gesture Composer rule engine', () => {
  it('accepts valid default rules and detects conflicts', () => {
    for (const r of DEFAULT_RULES) {
      expect(validateRule(r).valid).toBe(true);
    }
    const dup = [
      ...DEFAULT_RULES,
      { id: 'r-dup', name: 'Duplicate palm', gesture: 'Open Palm' as const, action: 'petal_burst' as const, enabled: true, cooldownMs: 500 },
    ];
    expect(detectRuleConflicts(dup).some((c) => c.gesture === 'Open Palm')).toBe(true);
  });

  it('rejects unknown properties, invalid actions, bad cooldowns, and duplicate IDs', () => {
    expect(validateRule({ ...DEFAULT_RULES[0], eval: 'alert(1)' }).valid).toBe(false);
    expect(validateRule({ ...DEFAULT_RULES[0], action: 'exec_shell' }).valid).toBe(false);
    expect(validateRule({ ...DEFAULT_RULES[0], cooldownMs: 10 }).valid).toBe(false);

    const exported = exportRulesJson(DEFAULT_RULES);
    const imported = importRulesJson(exported);
    expect(imported.errors).toEqual([]);
    expect(imported.rules.length).toBe(DEFAULT_RULES.length);

    const dupJson = JSON.stringify([DEFAULT_RULES[0], DEFAULT_RULES[0]]);
    expect(importRulesJson(dupJson).errors.length).toBeGreaterThan(0);
    expect(importRulesJson('{bad json').errors.length).toBe(1);
  });

  it('enforces per-rule cooldowns accurately', () => {
    const tracker = new RuleCooldownTracker();
    const first = tracker.evaluate('Open Palm', DEFAULT_RULES, 1000);
    expect(first.length).toBe(1);
    expect(tracker.evaluate('Open Palm', DEFAULT_RULES, 1200).length).toBe(0);
    expect(tracker.evaluate('Open Palm', DEFAULT_RULES, 2100).length).toBe(1);
  });
});
