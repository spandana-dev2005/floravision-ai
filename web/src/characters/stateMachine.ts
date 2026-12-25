export type CompanionId = 'bloom' | 'sprout' | 'lumi' | 'nimbus';

export type CharacterAnimState =
  | 'idle'
  | 'look_around'
  | 'walk'
  | 'run'
  | 'jump'
  | 'wave'
  | 'dance'
  | 'celebrate'
  | 'follow'
  | 'picked_up'
  | 'released'
  | 'sleep';

export interface CompanionMeta {
  id: CompanionId;
  name: string;
  tagline: string;
  personality: string;
  primaryColor: string;
  accentColor: string;
}

export const COMPANIONS: Record<CompanionId, CompanionMeta> = {
  bloom: {
    id: 'bloom',
    name: 'Bloom',
    tagline: 'Botanical Spirit',
    personality: 'Curious, gentle, and playful — floats among petals and waves hello with lavender buds.',
    primaryColor: '#fcfbf7',
    accentColor: '#a78bfa',
  },
  sprout: {
    id: 'sprout',
    name: 'Sprout',
    tagline: 'Seedling Sprite',
    personality: 'Energetic leaf creature who bounces eagerly whenever you plant or grow flowers.',
    primaryColor: '#3f8f68',
    accentColor: '#d9a441',
  },
  lumi: {
    id: 'lumi',
    name: 'Lumi',
    tagline: 'Luminous Moth-Butterfly',
    personality: 'Gentle winged luminary leaving soft golden trails along figure-eight flight paths.',
    primaryColor: '#f5d78e',
    accentColor: '#a78bfa',
  },
  nimbus: {
    id: 'nimbus',
    name: 'Nimbus',
    tagline: 'Dew Cloud Spirit',
    personality: 'Calm floating cloud friend who drifts smoothly and releases shimmering dew-sparks.',
    primaryColor: '#e8eef5',
    accentColor: '#76a88d',
  },
};

export interface CharacterMotion {
  state: CharacterAnimState;
  stateTime: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  rotationY: number;
  targetX: number;
  targetZ: number;
  blinkTimer: number;
  isBlinking: boolean;
}

const TRANSIENT_DURATIONS: Partial<Record<CharacterAnimState, number>> = {
  jump: 0.9,
  wave: 1.8,
  celebrate: 2.2,
  dance: 2.8,
  look_around: 2.4,
  released: 0.65,
};

export function createInitialMotion(x = 0, z = 0): CharacterMotion {
  return {
    state: 'idle',
    stateTime: 0,
    x,
    y: 0,
    z,
    vy: 0,
    rotationY: 0,
    targetX: x,
    targetZ: z,
    blinkTimer: 2.4,
    isBlinking: false,
  };
}

export function transitionCharacterState(
  motion: CharacterMotion,
  nextState: CharacterAnimState,
): CharacterMotion {
  if (motion.state === nextState && nextState !== 'jump' && nextState !== 'celebrate') {
    return motion;
  }
  const updated: CharacterMotion = {
    ...motion,
    state: nextState,
    stateTime: 0,
  };
  if (nextState === 'jump' || nextState === 'celebrate') {
    updated.vy = nextState === 'celebrate' ? 5.2 : 4.2;
  }
  return updated;
}

export function stepCharacterMotion(
  motion: CharacterMotion,
  dtRaw: number,
  boundaryRadius = 3.1,
): CharacterMotion {
  const dt = Math.max(0, Math.min(0.06, dtRaw));
  const m: CharacterMotion = { ...motion, stateTime: motion.stateTime + dt };

  // Blinking cadence
  m.blinkTimer -= dt;
  if (m.blinkTimer <= 0) {
    m.isBlinking = !m.isBlinking;
    m.blinkTimer = m.isBlinking ? 0.14 : 2.6 + (Math.sin(m.stateTime * 13.7 + m.x) * 0.5 + 0.5) * 1.6;
  }

  // Horizontal pursuit for walk / run / follow
  if (m.state === 'follow' || m.state === 'walk' || m.state === 'run') {
    const dx = m.targetX - m.x;
    const dz = m.targetZ - m.z;
    const dist = Math.hypot(dx, dz);
    const speed = m.state === 'run' ? 4.2 : m.state === 'follow' ? 2.8 : 1.7;
    if (dist > 0.08) {
      const step = Math.min(dist, speed * dt);
      m.x += (dx / dist) * step;
      m.z += (dz / dist) * step;
      const desiredYaw = Math.atan2(dx, dz);
      m.rotationY = lerpAngle(m.rotationY, desiredYaw, Math.min(1, dt * 8));
    } else if (m.state !== 'follow') {
      m.state = 'idle';
      m.stateTime = 0;
    }
  }

  // Gravity & bounce for jump / celebrate / released
  if (m.state === 'jump' || m.state === 'celebrate' || m.state === 'released') {
    m.vy -= 12.5 * dt;
    m.y += m.vy * dt;
    if (m.y <= 0) {
      m.y = 0;
      if (m.state === 'celebrate' && m.stateTime < 1.8) {
        m.vy = 3.8;
      } else {
        m.vy = 0;
      }
    }
    if (m.state === 'celebrate') {
      m.rotationY += dt * 4.5;
    }
  } else if (m.state === 'dance') {
    m.rotationY += dt * 3.8;
    m.y = Math.abs(Math.sin(m.stateTime * 6)) * 0.25;
  } else if (m.state === 'picked_up') {
    m.y += (1.1 - m.y) * Math.min(1, dt * 9);
  } else {
    m.y += (0 - m.y) * Math.min(1, dt * 8);
    if (m.state === 'look_around') {
      m.rotationY = Math.sin(m.stateTime * 2.1) * 0.55;
    }
  }

  // Keep companion inside the visible floating island boundary
  const radial = Math.hypot(m.x, m.z);
  if (radial > boundaryRadius) {
    const scale = boundaryRadius / radial;
    m.x *= scale;
    m.z *= scale;
  }

  // Return transient states to idle smoothly
  const duration = TRANSIENT_DURATIONS[m.state];
  if (duration && m.stateTime >= duration && m.y <= 0.02) {
    m.state = 'idle';
    m.stateTime = 0;
    m.y = 0;
    m.vy = 0;
  }

  return m;
}

function lerpAngle(from: number, to: number, t: number): number {
  let diff = ((to - from + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * t;
}
