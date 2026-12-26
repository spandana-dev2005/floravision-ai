import { create } from 'zustand';
import type { CharacterAnimState, CompanionId } from '../characters/stateMachine';
import { DEFAULT_CALIBRATION, type CalibrationProfile } from '../gestures/calibration';
import type { CustomGestureProfile } from '../gestures/customGestureTrainer';
import type { LandmarkRecording } from '../gestures/landmarkRecorder';
import type { StaticGesture, TrackedHand } from '../gestures/types';
import {
  DEFAULT_RULES,
  type GestureRule,
  type SafeActionId,
} from '../interaction/ruleEngine';
import { clearAllLocalData, idbGet, idbSet } from '../storage/localDb';
import type { FaceDetectionBox, PerformancePreset } from '../vision/browserHandEngine';
import type { CameraLifecycleState } from '../vision/cameraState';

export type AppRoute = 'landing' | 'studio';

export type StudioModuleId =
  | 'vision'
  | 'control'
  | 'creative'
  | 'ar'
  | 'automation'
  | 'intelligence';

export type ArSubMode =
  | 'flowers'
  | 'crown'
  | 'butterflies'
  | 'stars'
  | 'companions'
  | 'garden';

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
  lastTemporalGesture: string | null;
  trackIds: number[];
  inferenceLatencyMs: number | null;
  medianLatencyMs: number | null;
  p95LatencyMs: number | null;
  inferResolution: string;
  inferenceFps: number | null;
  renderLatencyMs: number | null;
  fps: number | null;
  landmarkJitter: number | null;
  droppedFrames: number;
  particleCount: number;
}

export const MAX_GARDEN_FLOWERS = 40;

const SPECIES_COLORS: Record<FlowerSpecies, string[]> = {
  lotus: ['#a78bfa', '#c4b5fd', '#e0d4ff'],
  tulip: ['#f472b6', '#fb7185', '#fbbf24'],
  blossom: ['#f9a8d4', '#e9d5ff', '#f1f5f9'],
  fern: ['#34d399', '#6ee7b7', '#10b981'],
};

export function createStarterGarden(): GardenFlower[] {
  return [
    { id: 'f-starter-1', species: 'lotus', x: 1.45, z: 0.72, scale: 1.05, bloomProgress: 0.96, hue: '#a78bfa', createdAtMs: 1 },
    { id: 'f-starter-2', species: 'tulip', x: -0.25, z: -1.35, scale: 1.0, bloomProgress: 0.92, hue: '#fb7185', createdAtMs: 2 },
    { id: 'f-starter-3', species: 'blossom', x: 1.85, z: -0.65, scale: 0.95, bloomProgress: 0.9, hue: '#f9a8d4', createdAtMs: 3 },
    { id: 'f-starter-4', species: 'fern', x: -2.05, z: 0.85, scale: 1.12, bloomProgress: 1.0, hue: '#34d399', createdAtMs: 4 },
    { id: 'f-starter-5', species: 'tulip', x: 0.85, z: 1.55, scale: 0.88, bloomProgress: 0.85, hue: '#fbbf24', createdAtMs: 5 },
    { id: 'f-starter-6', species: 'lotus', x: -0.95, z: 1.45, scale: 0.84, bloomProgress: 0.78, hue: '#c4b5fd', createdAtMs: 6 },
  ];
}

const RULES_KEY = 'gesture_rules_v5';
const GARDEN_KEY = 'garden_flowers_v5';
const PROFILES_KEY = 'custom_gesture_profiles_v5';
const CALIBRATION_KEY = 'calibration_profile_v5';
const RECORDINGS_KEY = 'landmark_recordings_v5';

interface FloraStoreState {
  route: AppRoute;
  activeModule: StudioModuleId;
  arSubMode: ArSubMode;
  sidebarCollapsed: boolean;
  motionPaused: boolean;
  quality: 'high' | 'balanced';

  cameraState: CameraLifecycleState;
  cameraDetail: string | null;
  videoDims: { w: number; h: number };

  smoothingEnabled: boolean;
  relaxedThumbMode: boolean;
  performancePreset: PerformancePreset;
  gestureControlArmed: boolean;
  automationArmed: boolean;
  calibration: CalibrationProfile;
  recordings: LandmarkRecording[];
  helpOpen: boolean;

  activeSlideIndex: number;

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

  setRoute: (route: AppRoute) => void;
  setActiveModule: (mod: StudioModuleId) => void;
  setArSubMode: (mode: ArSubMode) => void;
  setSidebarCollapsed: (c: boolean) => void;
  setMotionPaused: (paused: boolean) => void;
  setQuality: (q: 'high' | 'balanced') => void;
  setCameraState: (state: CameraLifecycleState, detail?: string | null) => void;
  setVideoDims: (w: number, h: number) => void;
  setSmoothingEnabled: (enabled: boolean) => void;
  setRelaxedThumbMode: (enabled: boolean) => void;
  setPerformancePreset: (preset: PerformancePreset) => void;
  setGestureControlArmed: (armed: boolean) => void;
  setAutomationArmed: (armed: boolean) => void;
  setCalibration: (profile: CalibrationProfile) => void;
  saveRecording: (rec: LandmarkRecording) => void;
  deleteRecording: (id: string) => void;
  setHelpOpen: (open: boolean) => void;
  nextSlide: () => void;
  prevSlide: () => void;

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
  lastTemporalGesture: null,
  trackIds: [],
  inferenceLatencyMs: null,
  medianLatencyMs: null,
  p95LatencyMs: null,
  inferResolution: 'N/A',
  inferenceFps: null,
  renderLatencyMs: null,
  fps: null,
  landmarkJitter: null,
  droppedFrames: 0,
  particleCount: 0,
};

let flowerCounter = 200;
export const SLIDE_COUNT = 5;

export const useFloraStore = create<FloraStoreState>((set, get) => ({
  route: 'landing',
  activeModule: 'vision',
  arSubMode: 'flowers',
  sidebarCollapsed: false,
  motionPaused: false,
  quality: 'high',

  cameraState: 'inactive',
  cameraDetail: null,
  videoDims: { w: 1280, h: 720 },

  smoothingEnabled: true,
  relaxedThumbMode: true,
  performancePreset: 'balanced',
  gestureControlArmed: false,
  automationArmed: false,
  calibration: DEFAULT_CALIBRATION,
  recordings: [],
  helpOpen: false,

  activeSlideIndex: 0,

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
  setActiveModule: (activeModule) => set({ activeModule }),
  setArSubMode: (arSubMode) => set({ arSubMode }),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  setMotionPaused: (motionPaused) => set({ motionPaused }),
  setQuality: (quality) => set({ quality }),
  setCameraState: (cameraState, detail = null) => set({ cameraState, cameraDetail: detail }),
  setVideoDims: (w, h) => set({ videoDims: { w: Math.max(1, w), h: Math.max(1, h) } }),
  setSmoothingEnabled: (smoothingEnabled) => set({ smoothingEnabled }),
  setRelaxedThumbMode: (relaxedThumbMode) => set({ relaxedThumbMode }),
  setPerformancePreset: (performancePreset) => set({ performancePreset }),
  setGestureControlArmed: (gestureControlArmed) => set({ gestureControlArmed }),
  setAutomationArmed: (automationArmed) => set({ automationArmed }),
  setCalibration: (calibration) => {
    set({ calibration });
    void idbSet(CALIBRATION_KEY, calibration);
  },
  saveRecording: (rec) => {
    const next = [rec, ...get().recordings].slice(0, 12);
    set({ recordings: next });
    void idbSet(RECORDINGS_KEY, next);
  },
  deleteRecording: (id) => {
    const next = get().recordings.filter((r) => r.id !== id);
    set({ recordings: next });
    void idbSet(RECORDINGS_KEY, next);
  },
  setHelpOpen: (helpOpen) => set({ helpOpen }),
  nextSlide: () => set((s) => ({ activeSlideIndex: (s.activeSlideIndex + 1) % SLIDE_COUNT, lastActionToast: `Slide ${((s.activeSlideIndex + 1) % SLIDE_COUNT) + 1} / ${SLIDE_COUNT}` })),
  prevSlide: () => set((s) => ({ activeSlideIndex: (s.activeSlideIndex - 1 + SLIDE_COUNT) % SLIDE_COUNT, lastActionToast: `Slide ${((s.activeSlideIndex - 1 + SLIDE_COUNT) % SLIDE_COUNT) + 1} / ${SLIDE_COUNT}` })),

  setSelectedCompanion: (selectedCompanion) => set({ selectedCompanion }),
  triggerCompanionState: (state) =>
    set((s) => ({ companionCommand: { state, nonce: (s.companionCommand?.nonce ?? 0) + 1 } })),
  setShowLandmarkOverlay: (showLandmarkOverlay) => set({ showLandmarkOverlay }),

  spawnFlower: (x, z, species) => {
    const state = get();
    if (state.flowers.length >= MAX_GARDEN_FLOWERS) {
      set({ lastActionToast: `Garden full (${MAX_GARDEN_FLOWERS} blooms)` });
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
    set({ flowers: next, selectedFlowerId: flower.id, lastActionToast: `Planted ${chosen}` });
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
    set({ flowers: next, selectedFlowerId: targetId, lastActionToast: 'Grew selected bloom' });
    void idbSet(GARDEN_KEY, next);
  },
  scaleSelectedFlower: (delta) => {
    const { flowers, selectedFlowerId } = get();
    if (!selectedFlowerId) return;
    const next = flowers.map((f) =>
      f.id === selectedFlowerId ? { ...f, scale: Math.max(0.55, Math.min(2.1, f.scale + delta)) } : f,
    );
    set({ flowers: next, lastActionToast: delta > 0 ? 'Scaled larger' : 'Scaled smaller' });
    void idbSet(GARDEN_KEY, next);
  },
  resetGarden: () => {
    const starter = createStarterGarden();
    set({ flowers: starter, selectedFlowerId: starter[0].id, effectsPaused: false, lastActionToast: 'Garden reset' });
    void idbSet(GARDEN_KEY, starter);
  },

  setEffectsPaused: (effectsPaused) => set({ effectsPaused, lastActionToast: effectsPaused ? 'Effects paused' : 'Effects resumed' }),
  triggerButterflyBurst: () => set((s) => ({ butterflyBurstNonce: s.butterflyBurstNonce + 1, effectsPaused: false, lastActionToast: 'Butterflies released' })),
  triggerPetalBurst: () => set((s) => ({ petalBurstNonce: s.petalBurstNonce + 1, effectsPaused: false, lastActionToast: 'Petal burst triggered' })),
  setLastActionToast: (lastActionToast) => set({ lastActionToast }),

  executeSafeAction: (action, source, gesture) => {
    const st = get();
    switch (action) {
      case 'next_slide':
        st.nextSlide();
        break;
      case 'prev_slide':
        st.prevSlide();
        break;
      case 'notify_ping':
        st.setLastActionToast(`Triggered by ${gesture}`);
        break;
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
        st.setLastActionToast('Companion celebrating');
        break;
      case 'companion_wave':
        st.triggerCompanionState('wave');
        st.setLastActionToast('Companion waving');
        break;
      case 'companion_jump':
        st.triggerCompanionState('jump');
        st.setLastActionToast('Companion jumped');
        break;
      case 'companion_dance':
        st.triggerCompanionState('dance');
        st.setLastActionToast('Companion dancing');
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
      return { eventLog: [entry, ...s.eventLog].slice(0, 32) };
    }),

  hydrateFromStorage: async () => {
    const [savedRules, savedFlowers, savedProfiles, savedCal, savedRecs] = await Promise.all([
      idbGet<GestureRule[]>(RULES_KEY),
      idbGet<GardenFlower[]>(GARDEN_KEY),
      idbGet<CustomGestureProfile[]>(PROFILES_KEY),
      idbGet<CalibrationProfile>(CALIBRATION_KEY),
      idbGet<LandmarkRecording[]>(RECORDINGS_KEY),
    ]);
    set((s) => ({
      rules: savedRules?.length ? savedRules : s.rules,
      flowers: savedFlowers?.length ? savedFlowers.slice(0, MAX_GARDEN_FLOWERS) : s.flowers,
      customProfiles: savedProfiles ?? s.customProfiles,
      calibration: savedCal ?? s.calibration,
      recordings: savedRecs ?? s.recordings,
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
      calibration: DEFAULT_CALIBRATION,
      recordings: [],
      eventLog: [],
    });
  },
}));
