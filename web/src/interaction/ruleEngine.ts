import type { RuleGesture } from '../gestures/types';

export type SafeActionId =
  | 'spawn_flower'
  | 'grow_selected'
  | 'release_butterflies'
  | 'companion_celebrate'
  | 'companion_wave'
  | 'companion_jump'
  | 'companion_dance'
  | 'pause_effects'
  | 'select_object'
  | 'petal_burst'
  | 'reset_garden'
  | 'next_slide'
  | 'prev_slide'
  | 'notify_ping';

export interface GestureRule {
  id: string;
  name: string;
  gesture: RuleGesture;
  action: SafeActionId;
  enabled: boolean;
  cooldownMs: number;
}

export const SUPPORTED_GESTURES: RuleGesture[] = [
  'Open Palm',
  'One Finger',
  'Peace Sign',
  'Pinch',
  'Thumbs Up',
  'Fist',
  'Rock Sign',
  'Swipe Left',
  'Swipe Right',
  'Swipe Up',
  'Swipe Down',
  'Pinch & Release',
];

export const ACTION_REGISTRY: Record<SafeActionId, { label: string; description: string }> = {
  next_slide: { label: 'Next Slide', description: 'Advance Gesture Control presentation deck forward.' },
  prev_slide: { label: 'Previous Slide', description: 'Return Gesture Control presentation deck backward.' },
  notify_ping: { label: 'Log Notification', description: 'Emit an audible-free visual toast confirmation.' },
  spawn_flower: { label: 'Spawn Flower (Garden)', description: 'Plant a flower only when AR Garden is open.' },
  grow_selected: { label: 'Grow Selected (Garden)', description: 'Advance bloom size of active garden flower.' },
  release_butterflies: { label: 'Release Butterflies', description: 'Trigger butterfly swarm in AR Experiences.' },
  companion_celebrate: { label: 'Companion Celebrate', description: 'Selected companion leaps & celebrates.' },
  companion_wave: { label: 'Companion Wave', description: 'Selected companion waves hello.' },
  companion_jump: { label: 'Companion Jump', description: 'Selected companion performs a jump.' },
  companion_dance: { label: 'Companion Dance', description: 'Selected companion spins & dances.' },
  pause_effects: { label: 'Pause Effects', description: 'Pause drifting ambient effects temporarily.' },
  select_object: { label: 'Select Object', description: 'Focus the nearest flower or sandbox card.' },
  petal_burst: { label: 'Petal Burst', description: 'Emit a botanical wave of floating petals.' },
  reset_garden: { label: 'Reset Garden', description: 'Restore optional garden back to starter flowers.' },
};

export const DEFAULT_RULES: GestureRule[] = [
  { id: 'r-swipe-next', name: 'Next Slide on Swipe Right', gesture: 'Swipe Right', action: 'next_slide', enabled: true, cooldownMs: 650 },
  { id: 'r-swipe-prev', name: 'Prev Slide on Swipe Left', gesture: 'Swipe Left', action: 'prev_slide', enabled: true, cooldownMs: 650 },
  { id: 'r-pinch-select', name: 'Select on Pinch', gesture: 'Pinch', action: 'select_object', enabled: true, cooldownMs: 400 },
  { id: 'r-peace-butterflies', name: 'Butterflies on Peace', gesture: 'Peace Sign', action: 'release_butterflies', enabled: true, cooldownMs: 1200 },
  { id: 'r-thumb-celebrate', name: 'Celebrate on Thumbs Up', gesture: 'Thumbs Up', action: 'companion_celebrate', enabled: true, cooldownMs: 1400 },
  { id: 'r-palm-ping', name: 'Notify on Open Palm', gesture: 'Open Palm', action: 'notify_ping', enabled: true, cooldownMs: 1000 },
  { id: 'r-fist-pause', name: 'Pause on Fist', gesture: 'Fist', action: 'pause_effects', enabled: true, cooldownMs: 800 },
];

const GESTURE_SET = new Set<string>(SUPPORTED_GESTURES);
const ACTION_SET = new Set<string>(Object.keys(ACTION_REGISTRY));

export interface RuleValidationResult {
  valid: boolean;
  errors: string[];
  rule?: GestureRule;
}

/** Strict runtime validator matching `shared/schemas/gesture-rule.schema.json`. */
export function validateRule(raw: unknown): RuleValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['Rule must be a JSON object.'] };
  }
  const obj = raw as Record<string, unknown>;
  const allowedKeys = new Set(['id', 'name', 'gesture', 'action', 'enabled', 'cooldownMs']);
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) errors.push(`Unexpected property "${key}".`);
  }
  if (typeof obj.id !== 'string' || !obj.id.trim() || obj.id.length > 64) {
    errors.push('Field "id" must be a non-empty string (<= 64 chars).');
  }
  if (typeof obj.name !== 'string' || !obj.name.trim() || obj.name.length > 80) {
    errors.push('Field "name" must be a non-empty string (<= 80 chars).');
  }
  if (typeof obj.gesture !== 'string' || !GESTURE_SET.has(obj.gesture)) {
    errors.push(`Unsupported gesture "${String(obj.gesture)}".`);
  }
  if (typeof obj.action !== 'string' || !ACTION_SET.has(obj.action)) {
    errors.push(`Unsupported action "${String(obj.action)}".`);
  }
  if (typeof obj.enabled !== 'boolean') {
    errors.push('Field "enabled" must be a boolean.');
  }
  if (
    typeof obj.cooldownMs !== 'number' ||
    !Number.isInteger(obj.cooldownMs) ||
    obj.cooldownMs < 100 ||
    obj.cooldownMs > 30000
  ) {
    errors.push('Field "cooldownMs" must be an integer between 100 and 30000.');
  }

  if (errors.length) return { valid: false, errors };
  return {
    valid: true,
    errors: [],
    rule: {
      id: (obj.id as string).trim(),
      name: (obj.name as string).trim(),
      gesture: obj.gesture as RuleGesture,
      action: obj.action as SafeActionId,
      enabled: obj.enabled as boolean,
      cooldownMs: obj.cooldownMs as number,
    },
  };
}

export function detectRuleConflicts(rules: GestureRule[]): Array<{ gesture: RuleGesture; ruleIds: string[] }> {
  const byGesture = new Map<RuleGesture, string[]>();
  for (const r of rules) {
    if (!r.enabled) continue;
    const list = byGesture.get(r.gesture) ?? [];
    list.push(r.id);
    byGesture.set(r.gesture, list);
  }
  const conflicts: Array<{ gesture: RuleGesture; ruleIds: string[] }> = [];
  for (const [gesture, ruleIds] of byGesture.entries()) {
    if (ruleIds.length > 1) conflicts.push({ gesture, ruleIds });
  }
  return conflicts;
}

export function exportRulesJson(rules: GestureRule[]): string {
  return JSON.stringify(
    {
      schema: 'https://floravision.ai/schemas/gesture-rule.schema.json',
      version: '1.0.0',
      rules,
    },
    null,
    2,
  );
}

export function importRulesJson(jsonText: string): { rules: GestureRule[]; errors: string[] } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    return { rules: [], errors: [`Invalid JSON: ${(err as Error).message}`] };
  }

  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { rules?: unknown }).rules)
      ? (parsed as { rules: unknown[] }).rules
      : null;

  if (!list) return { rules: [], errors: ['Expected a JSON array or an object with a "rules" array.'] };
  if (list.length > 64) return { rules: [], errors: ['Rule set exceeds maximum limit of 64 rules.'] };

  const validRules: GestureRule[] = [];
  const errors: string[] = [];
  const seenIds = new Set<string>();

  list.forEach((item, idx) => {
    const res = validateRule(item);
    if (!res.valid || !res.rule) {
      errors.push(`Rule #${idx + 1}: ${res.errors.join(' ')}`);
    } else if (seenIds.has(res.rule.id)) {
      errors.push(`Rule #${idx + 1}: duplicate id "${res.rule.id}".`);
    } else {
      seenIds.add(res.rule.id);
      validRules.push(res.rule);
    }
  });

  return { rules: errors.length ? [] : validRules, errors };
}

export class RuleCooldownTracker {
  private lastFired = new Map<string, number>();

  evaluate(gesture: RuleGesture, rules: GestureRule[], nowMs: number): GestureRule[] {
    const matched: GestureRule[] = [];
    for (const rule of rules) {
      if (!rule.enabled || rule.gesture !== gesture) continue;
      const last = this.lastFired.get(rule.id) ?? -Infinity;
      if (nowMs - last >= rule.cooldownMs) {
        this.lastFired.set(rule.id, nowMs);
        matched.push(rule);
      }
    }
    return matched;
  }

  reset(): void {
    this.lastFired.clear();
  }
}
