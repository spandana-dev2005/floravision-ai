import { create } from 'zustand';
import type { CharacterAnimState, CompanionId } from '../characters/stateMachine';
import type { CustomGestureProfile } from '../gestures/customGestureTrainer';
import type { StaticGesture, TrackedHand } from '../gestures/types';
import {
  DEFAULT_RULES,
  type GestureRule,
  type SafeActionId,
} from '../interaction/ruleEngine';
import { clearAllLocalData, idbGet, idbSet } from '../storage/localDb';
import type { CameraLifecycleState } from '../vision/cameraState';
import type { FaceDetectionBox } from '../vision/browserHandEngine';

export type AppRoute = 'landing' | 'studio';
export type PrimaryMode = 'magic' | 'create' | 'explore' | 'advanced';
export type AdvancedTab = 'rules' | 'trainer' | 'inspector';

export type MagicEffectId =
  | 'flowers'
  | 'butterflies'
  | 'stars'
  | 'companions'
  | 'crown'
  | 'skeleton'
  | 'fingers';

export type FlowerSpecies = 'lotus' | 'tulip' | 'blossom' | 'fern';

export interface GardenFlower {
  id: string;
  species: FlowerSpecies;
  x: number;
  z: number;
  scale: number;
  bloomProgress: number;
  hue: string;
  createdAtMs: number;
}

export interface TelemetryEvent {
  id: string;
  time: string;
  source: 'live' | 'synthetic' | 'pointer';
  gesture: string;
  action: string;
}

export interface DeveloperMetrics {
  source: 'live' | 'synthetic' | 'none';
  cameraResolution: string;
  activeModel: string;
  activeDelegate: 'GPU' | 'CPU' | 'N/A';
  handCount: number;
  faceCount: number;
  landmarkCount: number;
  gestureState: StaticGesture | 'Pinch' | 'None';
  trackIds: number[];
  inferenceLatencyMs: number | null;
  renderLatencyMs: number | null;
  fps: number | null;
  droppedFrames: number;
  particleCount: number;
}

export const MAX_GARDEN_FLOWERS = 40;

const SPECIES_COLORS: Record<FlowerSpecies, string[]> = {
  lotus: ['#b79eff', '#d4c3ff', '#e7c8ea'],
  tulip: ['#d98982', '#e8a898', '#e5b963'],
  blossom: ['#f2c4d4', '#f9dce7', '#faf6ed'],
  fern: ['#5e9b79', '#7bb093', '#3e775a'],
};

export function createStarterGarden(): GardenFlower[] {
  return [
    { id: 'f-starter-1', species: 'lotus', x: 1.45, z: 0.72, scale: 1.05, bloomProgress: 0.96, hue: '#b79eff', createdAtMs: 1 },
    { id: 'f-starter-2', species: 'tulip', x: -0.25, z: -1.35, scale: 1.0, bloomProgress: 0.92, hue: '#d98982', createdAtMs: 2 },
    { id: 'f-starter-3', species: 'blossom', x: 1.85, z: -0.65, scale: 0.95, bloomProgress: 0.9, hue: '#f2c4d4', createdAtMs: 3 },
    { id: 'f-starter-4', species: 'fern', x: -2.05, z: 0.85, scale: 1.12, bloomProgress: 1.0, hue: '#5e9b79', createdAtMs: 4 },
    { id: 'f-starter-5', species: 'tulip', x: 0.85, z: 1.55, scale: 0.88, bloomProgress: 0.85, hue: '#e5b963', createdAtMs: 5 },
    { id: 'f-starter-6', species: 'lotus', x: -0.95, z: 1.45, scale: 0.84, bloomProgress: 0.78, hue: '#d4c3ff', createdAtMs: 6 },
  ];
}

const RULES_KEY = 'gesture_rules_v1';
const GARDEN_KEY = 'garden_flowers_v1';
const PROFILES_KEY = 'custom_gesture_profiles_v2';
const ONBOARDING_KEY = 'onboarding_done_v4';

interface FloraStoreState {
  route: AppRoute;
  primaryMode: PrimaryMode;
  advancedTab: AdvancedTab;
  magicEffect: MagicEffectId;
  showTrackingOverlay: boolean;
  motionPaused: boolean;
  quality: 'high' | 'balanced';

  cameraState: CameraLifecycleState;
  cameraDetail: string | null;

  onboardingDone: boolean;
  onboardingOpen: boolean;
  helpOpen: boolean;

  selectedCompanion: CompanionId;
  companionCommand: { state: CharacterAnimState; nonce: number } | null;

  flowers: GardenFlower[];
  selectedFlowerId: string | null;
  effectsPaused: boolean;
  butterflyBurstNonce: number;
  petalBurstNonce: number;
  lastActionToast: string | null;

  rules: GestureRule[];
  customProfiles: CustomGestureProfile[];
  eventLog: TelemetryEvent[];
  latestHands: TrackedHand[];
  latestFaces: FaceDetectionBox[];
  showLandmarkOverlay: boolean;

  metrics: DeveloperMetrics;

  // Navigation & UI actions
  setRoute: (route: AppRoute) => void;
  setPrimaryMode: (mode: PrimaryMode) => void;
  setAdvancedTab: (tab: AdvancedTab) => void;
  setMagicEffect: (effect: MagicEffectId) => void;
  setShowTrackingOverlay: (show: boolean) => void;
  setMotionPaused: (paused: boolean) => void;
  setQuality: (q: 'high' | 'balanced') => void;
  setCameraState: (state: CameraLifecycleState, detail?: string | null) => void;
  setOnboardingDone: (done: boolean) => void;
  setOnboardingOpen: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;

  setSelectedCompanion: (id: CompanionId) => void;
  triggerCompanionState: (state: CharacterAnimState) => void;
  setShowLandmarkOverlay: (show: boolean) => void;

  spawnFlower: (x?: number, z?: number, species?: FlowerSpecies) => GardenFlower | null;
  selectFlower: (id: string | null) => void;
  moveFlower: (id: string, x: number, z: number) => void;
  growSelectedFlower: (amount?: number) => void;
  scaleSelectedFlower: (delta: number) => void;
  resetGarden: () => void;

  setEffectsPaused: (paused: boolean) => void;
  triggerButterflyBurst: () => void;
  triggerPetalBurst: () => void;
  setLastActionToast: (msg: string | null) => void;
  executeSafeAction: (action: SafeActionId, source: TelemetryEvent['source'], gesture: string) => void;

  setRules: (rules: GestureRule[]) => void;
  resetRules: () => void;
  saveCustomProfile: (profile: CustomGestureProfile) => void;
  deleteCustomProfile: (id: string) => void;
  updateMetrics: (partial: Partial<DeveloperMetrics>) => void;
  setLatestPerception: (hands: TrackedHand[], faces: FaceDetectionBox[]) => void;
  setLatestHands: (hands: TrackedHand[]) => void;
  pushEvent: (source: TelemetryEvent['source'], gesture: string, action: string) => void;

  hydrateFromStorage: () => Promise<void>;
  clearAllSavedData: () => Promise<void>;
}

const DEFAULT_METRICS: DeveloperMetrics = {
  source: 'none',
  cameraResolution: 'N/A',
  activeModel: 'Not loaded (lazy)',
  activeDelegate: 'N/A',
  handCount: 0,
  faceCount: 0,
  landmarkCount: 0,
  gestureState: 'None',
  trackIds: [],
  inferenceLatencyMs: null,
  renderLatencyMs: null,
  fps: null,
  droppedFrames: 0,
  particleCount: 54,
};

let flowerCounter = 200;

export const useFloraStore = create<FloraStoreState>((set, get) => ({
  route: 'landing',
  primaryMode: 'magic',
  advancedTab: 'rules',
  magicEffect: 'flowers',
  showTrackingOverlay: false,
  motionPaused: false,
  quality: 'high',

  cameraState: 'inactive',
  cameraDetail: null,

  onboardingDone: false,
  onboardingOpen: false,
  helpOpen: false,

  selectedCompanion: 'bloom',
  companionCommand: null,

  flowers: createStarterGarden(),
  selectedFlowerId: 'f-starter-1',
  effectsPaused: false,
  butterflyBurstNonce: 0,
  petalBurstNonce: 0,
  lastActionToast: null,

  rules: DEFAULT_RULES,
  customProfiles: [],
  eventLog: [],
  latestHands: [],
  latestFaces: [],
  showLandmarkOverlay: true,
  metrics: DEFAULT_METRICS,

  setRoute: (route) => {
    set({ route });
    if (typeof window !== 'undefined') {
      const nextHash = route === 'studio' ? '#/studio' : '#/';
      if (window.location.hash !== nextHash) window.location.hash = nextHash;
    }
  },
  setPrimaryMode: (primaryMode) => set({ primaryMode }),
  setAdvancedTab: (advancedTab) => set({ advancedTab }),
  setMagicEffect: (magicEffect) => set({ magicEffect }),
  setShowTrackingOverlay: (showTrackingOverlay) => set({ showTrackingOverlay }),
  setMotionPaused: (motionPaused) => set({ motionPaused }),
  setQuality: (quality) => set({ quality }),
  setCameraState: (cameraState, detail = null) => set({ cameraState, cameraDetail: detail }),
  setOnboardingDone: (done) => {
    set({ onboardingDone: done, onboardingOpen: false });
    void idbSet(ONBOARDING_KEY, done);
  },
  setOnboardingOpen: (onboardingOpen) => set({ onboardingOpen }),
  setHelpOpen: (helpOpen) => set({ helpOpen }),

  setSelectedCompanion: (selectedCompanion) => set({ selectedCompanion }),
  triggerCompanionState: (state) =>
    set((s) => ({ companionCommand: { state, nonce: (s.companionCommand?.nonce ?? 0) + 1 } })),
  setShowLandmarkOverlay: (showLandmarkOverlay) => set({ showLandmarkOverlay }),

  spawnFlower: (x, z, species) => {
    const state = get();
    if (state.flowers.length >= MAX_GARDEN_FLOWERS) {
      set({ lastActionToast: `Garden is full (${MAX_GARDEN_FLOWERS} blooms)` });
      return null;
    }
    const allSpecies: FlowerSpecies[] = ['lotus', 'tulip', 'blossom', 'fern'];
    const chosen = species ?? allSpecies[flowerCounter % allSpecies.length];
    const palette = SPECIES_COLORS[chosen];
    const hue = palette[flowerCounter % palette.length];
    const angle = (flowerCounter * 2.39996) % (Math.PI * 2);
    const radius = 0.75 + ((flowerCounter * 0.43) % 2.15);
    let fx = x ?? Math.cos(angle) * radius;
    let fz = z ?? Math.sin(angle) * radius;
    // Avoid planting inside pond basin near (-1.35, -0.45)
    if (x === undefined && Math.hypot(fx + 1.35, fz + 0.45) < 1.1) {
      fx = Math.abs(fx) + 0.6;
      fz = Math.abs(fz) + 0.5;
    }
    const clampedR = Math.hypot(fx, fz);
    if (clampedR > 2.95) {
      fx = (fx / clampedR) * 2.95;
      fz = (fz / clampedR) * 2.95;
    }

    const flower: GardenFlower = {
      id: `f-${++flowerCounter}-${Date.now().toString(36)}`,
      species: chosen,
      x: fx,
      z: fz,
      scale: 0.78 + (flowerCounter % 4) * 0.12,
      bloomProgress: 0.55,
      hue,
      createdAtMs: Date.now(),
    };
    const next = [...state.flowers, flower];
    set({ flowers: next, selectedFlowerId: flower.id, lastActionToast: `Planted a ${chosen} bloom` });
    void idbSet(GARDEN_KEY, next);
    return flower;
  },

  selectFlower: (selectedFlowerId) => set({ selectedFlowerId }),

  moveFlower: (id, x, z) => {
    const r = Math.hypot(x, z);
    const safeX = r > 2.95 ? (x / r) * 2.95 : x;
    const safeZ = r > 2.95 ? (z / r) * 2.95 : z;
    const next = get().flowers.map((f) => (f.id === id ? { ...f, x: safeX, z: safeZ } : f));
    set({ flowers: next });
    void idbSet(GARDEN_KEY, next);
  },

  growSelectedFlower: (amount = 0.22) => {
    const { flowers, selectedFlowerId } = get();
    if (!flowers.length) return;
    const targetId = selectedFlowerId ?? flowers[flowers.length - 1].id;
    const next = flowers.map((f) =>
      f.id === targetId
        ? { ...f, bloomProgress: Math.min(1.0, f.bloomProgress + amount), scale: Math.min(1.85, f.scale + amount * 0.42) }
        : f,
    );
    set({ flowers: next, selectedFlowerId: targetId, lastActionToast: 'Grew your selected flower' });
    void idbSet(GARDEN_KEY, next);
  },

  scaleSelectedFlower: (delta) => {
    const { flowers, selectedFlowerId } = get();
    if (!selectedFlowerId) return;
    const next = flowers.map((f) =>
      f.id === selectedFlowerId ? { ...f, scale: Math.max(0.55, Math.min(2.1, f.scale + delta)) } : f,
    );
    set({ flowers: next, lastActionToast: delta > 0 ? 'Scaled bloom larger' : 'Scaled bloom smaller' });
    void idbSet(GARDEN_KEY, next);
  },

  resetGarden: () => {
    const starter = createStarterGarden();
    set({ flowers: starter, selectedFlowerId: starter[0].id, effectsPaused: false, lastActionToast: 'Garden reset to starter sanctuary' });
    void idbSet(GARDEN_KEY, starter);
  },

  setEffectsPaused: (effectsPaused) => set({ effectsPaused, lastActionToast: effectsPaused ? 'Effects paused' : 'Effects resumed' }),
  triggerButterflyBurst: () => set((s) => ({ butterflyBurstNonce: s.butterflyBurstNonce + 1, effectsPaused: false, lastActionToast: 'Butterflies released' })),
  triggerPetalBurst: () => set((s) => ({ petalBurstNonce: s.petalBurstNonce + 1, effectsPaused: false, lastActionToast: 'Petal swirl triggered' })),
  setLastActionToast: (lastActionToast) => set({ lastActionToast }),

  executeSafeAction: (action, source, gesture) => {
    const st = get();
    switch (action) {
      case 'spawn_flower':
        st.spawnFlower();
        break;
      case 'grow_selected':
        st.growSelectedFlower();
        break;
      case 'release_butterflies':
        st.triggerButterflyBurst();
        break;
      case 'companion_celebrate':
        st.triggerCompanionState('celebrate');
        st.setLastActionToast('Companion is celebrating');
        break;
      case 'companion_wave':
        st.triggerCompanionState('wave');
        st.setLastActionToast('Companion waved hello');
        break;
      case 'companion_jump':
        st.triggerCompanionState('jump');
        st.setLastActionToast('Companion jumped');
        break;
      case 'companion_dance':
        st.triggerCompanionState('dance');
        st.setLastActionToast('Companion danced');
        break;
      case 'pause_effects':
        st.setEffectsPaused(!st.effectsPaused);
        break;
      case 'select_object':
        if (st.flowers.length) {
          const idx = st.flowers.findIndex((f) => f.id === st.selectedFlowerId);
          const next = st.flowers[(idx + 1) % st.flowers.length];
          st.selectFlower(next.id);
          st.setLastActionToast(`Selected ${next.species}`);
        }
        break;
      case 'petal_burst':
        st.triggerPetalBurst();
        break;
      case 'reset_garden':
        st.resetGarden();
        break;
    }
    st.pushEvent(source, gesture, action);
  },

  setRules: (rules) => {
    set({ rules });
    void idbSet(RULES_KEY, rules);
  },
  resetRules: () => {
    set({ rules: DEFAULT_RULES });
    void idbSet(RULES_KEY, DEFAULT_RULES);
  },
  saveCustomProfile: (profile) => {
    const next = [...get().customProfiles.filter((p) => p.id !== profile.id), profile];
    set({ customProfiles: next });
    void idbSet(PROFILES_KEY, next);
  },
  deleteCustomProfile: (id) => {
    const next = get().customProfiles.filter((p) => p.id !== id);
    set({ customProfiles: next });
    void idbSet(PROFILES_KEY, next);
  },
  updateMetrics: (partial) => set((s) => ({ metrics: { ...s.metrics, ...partial } })),
  setLatestPerception: (latestHands, latestFaces) => set({ latestHands, latestFaces }),
  setLatestHands: (latestHands) => set({ latestHands }),
  pushEvent: (source, gesture, action) =>
    set((s) => {
      const entry: TelemetryEvent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: new Date().toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }),
        source,
        gesture,
        action,
      };
      return { eventLog: [entry, ...s.eventLog].slice(0, 24) };
    }),

  hydrateFromStorage: async () => {
    const [savedRules, savedFlowers, savedProfiles, onboardingDone] = await Promise.all([
      idbGet<GestureRule[]>(RULES_KEY),
      idbGet<GardenFlower[]>(GARDEN_KEY),
      idbGet<CustomGestureProfile[]>(PROFILES_KEY),
      idbGet<boolean>(ONBOARDING_KEY),
    ]);
    set((s) => ({
      rules: savedRules?.length ? savedRules : s.rules,
      flowers: savedFlowers?.length ? savedFlowers.slice(0, MAX_GARDEN_FLOWERS) : s.flowers,
      customProfiles: savedProfiles ?? s.customProfiles,
      onboardingDone: Boolean(onboardingDone),
    }));
  },

  clearAllSavedData: async () => {
    await clearAllLocalData();
    const starter = createStarterGarden();
    set({
      rules: DEFAULT_RULES,
      flowers: starter,
      selectedFlowerId: starter[0].id,
      customProfiles: [],
      eventLog: [],
      onboardingDone: false,
    });
  },
}));
