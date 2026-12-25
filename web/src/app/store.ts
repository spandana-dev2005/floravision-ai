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

export type AppRoute = 'landing' | 'studio';
export type StudioTab =
  | 'garden'
  | 'playground'
  | 'composer'
  | 'canvas'
  | 'trainer'
  | 'developer';

export type FlowerSpecies = 'lotus' | 'tulip' | 'blossom' | 'fern';

export interface GardenFlower {
  id: string;
  species: FlowerSpecies;
  x: number;
  z: number;
  scale: number;
  bloomProgress: number; // 0.25 -> 1.0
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
  lotus: ['#c4b5fd', '#a78bfa', '#e8c4f7'],
  tulip: ['#ea8272', '#f4a28c', '#e6b85c'],
  blossom: ['#f9d5e5', '#f2b5d4', '#fcfbf7'],
  fern: ['#76a88d', '#4f8f6f', '#9bc7ae'],
};

export function createStarterGarden(): GardenFlower[] {
  return [
    { id: 'f-starter-1', species: 'lotus', x: -1.45, z: 0.45, scale: 1.0, bloomProgress: 0.95, hue: '#a78bfa', createdAtMs: 1 },
    { id: 'f-starter-2', species: 'tulip', x: 1.35, z: -0.55, scale: 0.95, bloomProgress: 0.85, hue: '#ea8272', createdAtMs: 2 },
    { id: 'f-starter-3', species: 'blossom', x: 0.8, z: 1.15, scale: 0.85, bloomProgress: 0.78, hue: '#f2b5d4', createdAtMs: 3 },
    { id: 'f-starter-4', species: 'fern', x: -1.0, z: -1.15, scale: 1.05, bloomProgress: 1.0, hue: '#76a88d', createdAtMs: 4 },
  ];
}

const RULES_STORAGE_KEY = 'gesture_rules_v1';
const GARDEN_STORAGE_KEY = 'garden_flowers_v1';
const PROFILES_STORAGE_KEY = 'custom_gesture_profiles_v1';

interface FloraStoreState {
  route: AppRoute;
  studioTab: StudioTab;
  motionPaused: boolean;
  cameraStatus: string;
  cameraError: string | null;
  isLiveCamera: boolean;

  selectedCompanion: CompanionId;
  companionCommand: { state: CharacterAnimState; nonce: number } | null;

  flowers: GardenFlower[];
  selectedFlowerId: string | null;
  effectsPaused: boolean;
  butterflyBurstNonce: number;
  petalBurstNonce: number;

  rules: GestureRule[];
  customProfiles: CustomGestureProfile[];
  eventLog: TelemetryEvent[];
  latestHands: TrackedHand[];
  showLandmarkOverlay: boolean;

  metrics: DeveloperMetrics;

  // Actions
  setRoute: (route: AppRoute) => void;
  setStudioTab: (tab: StudioTab) => void;
  setMotionPaused: (paused: boolean) => void;
  setCameraStatus: (status: string, isError?: boolean) => void;
  setIsLiveCamera: (active: boolean) => void;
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
  executeSafeAction: (action: SafeActionId, source: TelemetryEvent['source'], gesture: string) => void;

  setRules: (rules: GestureRule[]) => void;
  resetRules: () => void;
  saveCustomProfile: (profile: CustomGestureProfile) => void;
  deleteCustomProfile: (id: string) => void;
  updateMetrics: (partial: Partial<DeveloperMetrics>) => void;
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
  landmarkCount: 0,
  gestureState: 'None',
  trackIds: [],
  inferenceLatencyMs: null,
  renderLatencyMs: null,
  fps: null,
  droppedFrames: 0,
  particleCount: 96,
};

let flowerCounter = 100;

export const useFloraStore = create<FloraStoreState>((set, get) => ({
  route: 'landing',
  studioTab: 'garden',
  motionPaused: false,
  cameraStatus: 'Camera-free Demo Mode active. Enable Live Camera anytime.',
  cameraError: null,
  isLiveCamera: false,

  selectedCompanion: 'bloom',
  companionCommand: null,

  flowers: createStarterGarden(),
  selectedFlowerId: 'f-starter-1',
  effectsPaused: false,
  butterflyBurstNonce: 0,
  petalBurstNonce: 0,

  rules: DEFAULT_RULES,
  customProfiles: [],
  eventLog: [],
  latestHands: [],
  showLandmarkOverlay: true,
  metrics: DEFAULT_METRICS,

  setRoute: (route) => {
    set({ route });
    if (typeof window !== 'undefined') {
      const nextHash = route === 'studio' ? '#/studio' : '#/';
      if (window.location.hash !== nextHash) window.location.hash = nextHash;
    }
  },
  setStudioTab: (studioTab) => set({ studioTab }),
  setMotionPaused: (motionPaused) => set({ motionPaused }),
  setCameraStatus: (cameraStatus, isError = false) =>
    set({ cameraStatus, cameraError: isError ? cameraStatus : null }),
  setIsLiveCamera: (isLiveCamera) => set({ isLiveCamera }),
  setSelectedCompanion: (selectedCompanion) => set({ selectedCompanion }),
  triggerCompanionState: (state) =>
    set((s) => ({ companionCommand: { state, nonce: (s.companionCommand?.nonce ?? 0) + 1 } })),
  setShowLandmarkOverlay: (showLandmarkOverlay) => set({ showLandmarkOverlay }),

  spawnFlower: (x, z, species) => {
    const state = get();
    if (state.flowers.length >= MAX_GARDEN_FLOWERS) {
      return null;
    }
    const allSpecies: FlowerSpecies[] = ['lotus', 'tulip', 'blossom', 'fern'];
    const chosen = species ?? allSpecies[flowerCounter % allSpecies.length];
    const palette = SPECIES_COLORS[chosen];
    const hue = palette[flowerCounter % palette.length];
    const angle = (flowerCounter * 2.39996) % (Math.PI * 2);
    const radius = 0.65 + ((flowerCounter * 0.41) % 1.95);
    const fx = x ?? Math.cos(angle) * radius;
    const fz = z ?? Math.sin(angle) * radius;
    const clampedR = Math.hypot(fx, fz);
    const safeX = clampedR > 2.85 ? (fx / clampedR) * 2.85 : fx;
    const safeZ = clampedR > 2.85 ? (fz / clampedR) * 2.85 : fz;

    const flower: GardenFlower = {
      id: `f-${++flowerCounter}-${Date.now().toString(36)}`,
      species: chosen,
      x: safeX,
      z: safeZ,
      scale: 0.75 + (flowerCounter % 4) * 0.12,
      bloomProgress: 0.45,
      hue,
      createdAtMs: Date.now(),
    };
    const next = [...state.flowers, flower];
    set({ flowers: next, selectedFlowerId: flower.id });
    void idbSet(GARDEN_STORAGE_KEY, next);
    return flower;
  },

  selectFlower: (selectedFlowerId) => set({ selectedFlowerId }),

  moveFlower: (id, x, z) => {
    const r = Math.hypot(x, z);
    const safeX = r > 2.85 ? (x / r) * 2.85 : x;
    const safeZ = r > 2.85 ? (z / r) * 2.85 : z;
    const next = get().flowers.map((f) => (f.id === id ? { ...f, x: safeX, z: safeZ } : f));
    set({ flowers: next });
    void idbSet(GARDEN_STORAGE_KEY, next);
  },

  growSelectedFlower: (amount = 0.25) => {
    const { flowers, selectedFlowerId } = get();
    if (!flowers.length) return;
    const targetId = selectedFlowerId ?? flowers[flowers.length - 1].id;
    const next = flowers.map((f) =>
      f.id === targetId
        ? {
            ...f,
            bloomProgress: Math.min(1.0, f.bloomProgress + amount),
            scale: Math.min(1.85, f.scale + amount * 0.45),
          }
        : f,
    );
    set({ flowers: next, selectedFlowerId: targetId });
    void idbSet(GARDEN_STORAGE_KEY, next);
  },

  scaleSelectedFlower: (delta) => {
    const { flowers, selectedFlowerId } = get();
    if (!selectedFlowerId) return;
    const next = flowers.map((f) =>
      f.id === selectedFlowerId
        ? { ...f, scale: Math.max(0.5, Math.min(2.1, f.scale + delta)) }
        : f,
    );
    set({ flowers: next });
    void idbSet(GARDEN_STORAGE_KEY, next);
  },

  resetGarden: () => {
    const starter = createStarterGarden();
    set({ flowers: starter, selectedFlowerId: starter[0].id, effectsPaused: false });
    void idbSet(GARDEN_STORAGE_KEY, starter);
  },

  setEffectsPaused: (effectsPaused) => set({ effectsPaused }),
  triggerButterflyBurst: () => set((s) => ({ butterflyBurstNonce: s.butterflyBurstNonce + 1, effectsPaused: false })),
  triggerPetalBurst: () => set((s) => ({ petalBurstNonce: s.petalBurstNonce + 1, effectsPaused: false })),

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
        break;
      case 'companion_wave':
        st.triggerCompanionState('wave');
        break;
      case 'companion_jump':
        st.triggerCompanionState('jump');
        break;
      case 'companion_dance':
        st.triggerCompanionState('dance');
        break;
      case 'pause_effects':
        st.setEffectsPaused(!st.effectsPaused);
        break;
      case 'select_object':
        if (st.flowers.length) {
          const idx = st.flowers.findIndex((f) => f.id === st.selectedFlowerId);
          const next = st.flowers[(idx + 1) % st.flowers.length];
          st.selectFlower(next.id);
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
    void idbSet(RULES_STORAGE_KEY, rules);
  },
  resetRules: () => {
    set({ rules: DEFAULT_RULES });
    void idbSet(RULES_STORAGE_KEY, DEFAULT_RULES);
  },
  saveCustomProfile: (profile) => {
    const next = [...get().customProfiles.filter((p) => p.id !== profile.id), profile];
    set({ customProfiles: next });
    void idbSet(PROFILES_STORAGE_KEY, next);
  },
  deleteCustomProfile: (id) => {
    const next = get().customProfiles.filter((p) => p.id !== id);
    set({ customProfiles: next });
    void idbSet(PROFILES_STORAGE_KEY, next);
  },
  updateMetrics: (partial) => set((s) => ({ metrics: { ...s.metrics, ...partial } })),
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
    const [savedRules, savedFlowers, savedProfiles] = await Promise.all([
      idbGet<GestureRule[]>(RULES_STORAGE_KEY),
      idbGet<GardenFlower[]>(GARDEN_STORAGE_KEY),
      idbGet<CustomGestureProfile[]>(PROFILES_STORAGE_KEY),
    ]);
    set((s) => ({
      rules: savedRules?.length ? savedRules : s.rules,
      flowers: savedFlowers?.length ? savedFlowers.slice(0, MAX_GARDEN_FLOWERS) : s.flowers,
      customProfiles: savedProfiles ?? s.customProfiles,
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
    });
  },
}));
