import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  CameraOff,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Hand,
  HelpCircle,
  Home,
  Paintbrush,
  Sparkles,
  Workflow,
  X,
} from 'lucide-react';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import { useFloraStore, type StudioModuleId } from '../app/store';
import { GestureEventEngine } from '../gestures/gestureEventEngine';
import { extractNormalizedSample, predictCustomGesture } from '../gestures/customGestureTrainer';
import { classifyGesture, type Handedness, type LandmarkPoint } from '../gestures/types';
import { RuleCooldownTracker, type SafeActionId } from '../interaction/ruleEngine';
import { BrowserHandEngine } from '../vision/browserHandEngine';
import { perceptionBus } from '../vision/perceptionBus';
import { getCameraUiMeta } from '../vision/cameraState';
import { ArExperiences } from './ArExperiences';
import { AutomationLab } from './AutomationLab';
import { CreativeStudio } from './CreativeStudio';
import { GestureControlModule } from './GestureControlModule';
import { IntelligenceLab } from './IntelligenceLab';
import { VisionStudio } from './VisionStudio';

const NAV_ITEMS: Array<{ id: StudioModuleId; label: string; icon: typeof Activity; hint: string }> = [
  { id: 'vision', label: 'Vision Studio', icon: Activity, hint: 'Tracking, fingers, face & calibration' },
  { id: 'control', label: 'Gesture Control', icon: Hand, hint: 'Pointer sandbox, slides & desktop bridge' },
  { id: 'creative', label: 'Creative Studio', icon: Paintbrush, hint: 'Air Canvas & arc-length brushes' },
  { id: 'ar', label: 'AR Experiences', icon: Sparkles, hint: 'Flowers, crown, particles & optional garden' },
  { id: 'automation', label: 'Automation Lab', icon: Workflow, hint: 'WHEN → DO rules & JSON schema' },
  { id: 'intelligence', label: 'Intelligence Lab', icon: Cpu, hint: 'k-NN / Centroid poses & recordings' },
];

export function StudioShell() {
  const activeModule = useFloraStore((s) => s.activeModule);
  const setActiveModule = useFloraStore((s) => s.setActiveModule);
  const arSubMode = useFloraStore((s) => s.arSubMode);
  const sidebarCollapsed = useFloraStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useFloraStore((s) => s.setSidebarCollapsed);
  const setRoute = useFloraStore((s) => s.setRoute);
  const cameraState = useFloraStore((s) => s.cameraState);
  const cameraDetail = useFloraStore((s) => s.cameraDetail);
  const setCameraState = useFloraStore((s) => s.setCameraState);
  const setVideoDims = useFloraStore((s) => s.setVideoDims);
  const smoothingEnabled = useFloraStore((s) => s.smoothingEnabled);
  const performancePreset = useFloraStore((s) => s.performancePreset);
  const gestureControlArmed = useFloraStore((s) => s.gestureControlArmed);
  const calibration = useFloraStore((s) => s.calibration);
  const automationArmed = useFloraStore((s) => s.automationArmed);
  const helpOpen = useFloraStore((s) => s.helpOpen);
  const setHelpOpen = useFloraStore((s) => s.setHelpOpen);
  const rules = useFloraStore((s) => s.rules);
  const customProfiles = useFloraStore((s) => s.customProfiles);
  const recordings = useFloraStore((s) => s.recordings);
  const metrics = useFloraStore((s) => s.metrics);
  const setGestureControlArmed = useFloraStore((s) => s.setGestureControlArmed);
  const lastActionToast = useFloraStore((s) => s.lastActionToast);
  const setLastActionToast = useFloraStore((s) => s.setLastActionToast);
  const updateMetrics = useFloraStore((s) => s.updateMetrics);
  const setLatestPerception = useFloraStore((s) => s.setLatestPerception);
  const executeSafeAction = useFloraStore((s) => s.executeSafeAction);
  const scaleSelectedFlower = useFloraStore((s) => s.scaleSelectedFlower);

  const sharedVideoRef = useRef<HTMLVideoElement>(null);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const [faceTrackingOn, setFaceTrackingOn] = useState(false);
  const engineRef = useRef<BrowserHandEngine | null>(null);
  const eventEngineRef = useRef(new GestureEventEngine());
  const cooldownRef = useRef(new RuleCooldownTracker());
  const helpDialogRef = useRef<HTMLDialogElement>(null);
  const replayTimerRef = useRef<number | null>(null);

  const rulesRef = useRef(rules);
  rulesRef.current = rules;
  const profilesRef = useRef(customProfiles);
  profilesRef.current = customProfiles;
  const customCooldownRef = useRef<Map<string, number>>(new Map());
  const armedRef = useRef(automationArmed);
  armedRef.current = automationArmed;
  const gcArmedRef = useRef(gestureControlArmed);
  gcArmedRef.current = gestureControlArmed;
  const moduleRef = useRef(activeModule);
  moduleRef.current = activeModule;
  const arModeRef = useRef(arSubMode);
  arModeRef.current = arSubMode;
  const lastUiSyncRef = useRef(0);

  const camMeta = getCameraUiMeta(cameraState, cameraDetail);
  const activeNav = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  // Auto-fade action toast
  useEffect(() => {
    if (!lastActionToast) return;
    const t = window.setTimeout(() => setLastActionToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [lastActionToast, setLastActionToast]);

  // Sync FaceDetector toggle (only active when explicitly requested or in AR Floral Crown)
  useEffect(() => {
    const needFace = faceTrackingOn || (activeModule === 'ar' && arSubMode === 'crown');
    engineRef.current?.setFaceDetectionEnabled(needFace);
  }, [faceTrackingOn, activeModule, arSubMode]);

  useEffect(() => {
    engineRef.current?.setSmoothingEnabled(smoothingEnabled);
  }, [smoothingEnabled]);

  useEffect(() => {
    engineRef.current?.setPreset(performancePreset);
  }, [performancePreset]);

  useEffect(() => {
    eventEngineRef.current.setCalibration(calibration);
  }, [calibration]);

  // Native help dialog control
  useEffect(() => {
    const dlg = helpDialogRef.current;
    if (!dlg) return;
    if (helpOpen && !dlg.open) dlg.showModal();
    if (!helpOpen && dlg.open) dlg.close();
  }, [helpOpen]);

  // Cleanup camera, perception bus & replay timers cleanly on unmount
  useEffect(() => {
    const evEng = eventEngineRef.current;
    return () => {
      if (replayTimerRef.current !== null) window.clearInterval(replayTimerRef.current);
      engineRef.current?.dispose();
      engineRef.current = null;
      evEng.reset();
      perceptionBus.clear();
      setGestureControlArmed(false);
      setCameraState('inactive');
    };
  }, [setCameraState, setGestureControlArmed]);

  const handleToggleCamera = async () => {
    if (camMeta.canStop && engineRef.current) {
      engineRef.current.stopCamera();
      eventEngineRef.current.reset();
      perceptionBus.clear();
      setGestureControlArmed(false);
      setLatestPerception([], []);
      return;
    }
    if (!sharedVideoRef.current) return;
    if (!engineRef.current) {
      engineRef.current = new BrowserHandEngine({
        basePath: './',
        preset: performancePreset,
        onStateChange: (state, detail) => setCameraState(state, detail ?? null),
        onStreamChange: (stream) => setMediaStream(stream),
        onSnapshot: (snap) => {
          // 1. Always publish immediately to zero-render perception bus for silky canvas drawing
          perceptionBus.publish({
            source: snap.source,
            hands: snap.hands,
            faces: snap.faces,
            videoWidth: snap.videoWidth,
            videoHeight: snap.videoHeight,
            timestampMs: snap.timestampMs,
            isTrackingLost: snap.source === 'live' && snap.hands.length === 0,
          });

          const events = snap.source === 'live'
            ? eventEngineRef.current.processHands(snap.hands, snap.timestampMs, false)
            : [];
          const swipeEv = events.find((e) => e.type === 'temporal_swipe');

          // 2. Direct Gesture Control slide navigation (when explicitly armed inside Gesture Control!)
          if (swipeEv && moduleRef.current === 'control' && gcArmedRef.current) {
            if (swipeEv.gesture === 'Swipe Right') executeSafeAction('next_slide', 'live', 'Swipe Right');
            else if (swipeEv.gesture === 'Swipe Left') executeSafeAction('prev_slide', 'live', 'Swipe Left');
          }

          // 3. Throttle React store updates to ~5 Hz (200 ms) so UI stays responsive on low-end laptops
          const now = performance.now();
          if (snap.source !== 'live' || swipeEv || now - lastUiSyncRef.current >= 200) {
            lastUiSyncRef.current = now;
            if (snap.videoWidth > 0 && snap.videoHeight > 0) {
              setVideoDims(snap.videoWidth, snap.videoHeight);
            }
            setLatestPerception(snap.hands, snap.faces);
            updateMetrics({
              source: snap.source,
              cameraResolution: snap.cameraResolution,
              inferResolution: snap.inferResolution,
              activeModel: snap.activeModel,
              activeDelegate: snap.activeDelegate,
              handCount: snap.hands.length,
              faceCount: snap.faces.length,
              landmarkCount: snap.hands.reduce((sum, h) => sum + h.landmarks.length, 0),
              gestureState: snap.hands.length ? snap.primaryGesture : 'None',
              lastTemporalGesture: swipeEv ? swipeEv.gesture : undefined,
              trackIds: snap.hands.map((h) => h.trackId),
              inferenceLatencyMs: snap.inferenceLatencyMs,
              medianLatencyMs: snap.medianLatencyMs,
              p95LatencyMs: snap.p95LatencyMs,
              inferenceFps: snap.inferenceFps,
              landmarkJitter: snap.landmarkJitter,
              droppedFrames: snap.droppedFrames,
            });
          }

          // 4. Scoped Automation Lab rules + saved personalized pose profiles (never fire when disarmed)
          for (const ev of events) {
            if (ev.type === 'two_hand_scale' && ev.scaleDelta && moduleRef.current === 'ar' && arModeRef.current === 'garden') {
              scaleSelectedFlower(ev.scaleDelta * 2.5);
              continue;
            }
            if (!armedRef.current) continue;
            if (ev.type === 'gesture_started' || ev.type === 'pinch_started' || ev.type === 'temporal_swipe') {
              if (ev.gesture === 'Unknown') continue;
              const fired = cooldownRef.current.evaluate(ev.gesture, rulesRef.current, ev.timestampMs);
              for (const r of fired) {
                if ((r.action === 'spawn_flower' || r.action === 'grow_selected' || r.action === 'reset_garden') && !(moduleRef.current === 'ar' && arModeRef.current === 'garden')) {
                  continue;
                }
                executeSafeAction(r.action, 'live', r.gesture);
              }
            }
          }
          if (armedRef.current && snap.source === 'live' && snap.hands.length && profilesRef.current.length) {
            const h = snap.hands[0];
            const sample = extractNormalizedSample(h.landmarks, h.handedness, snap.timestampMs, 'live');
            if (sample) {
              const pred = predictCustomGesture(sample.features, profilesRef.current);
              if (pred.accepted && pred.profileId) {
                const lastFire = customCooldownRef.current.get(pred.profileId) ?? -Infinity;
                if (snap.timestampMs - lastFire >= 1200) {
                  const prof = profilesRef.current.find((p) => p.id === pred.profileId);
                  if (prof) {
                    customCooldownRef.current.set(pred.profileId, snap.timestampMs);
                    executeSafeAction(prof.action as SafeActionId, 'live', `Custom: ${prof.name}`);
                  }
                }
              }
            }
          }
        },
      });
    }
    engineRef.current.setPreset(performancePreset);
    engineRef.current.setSmoothingEnabled(smoothingEnabled);
    engineRef.current.setFaceDetectionEnabled(faceTrackingOn || (activeModule === 'ar' && arSubMode === 'crown'));
    await engineRef.current.startCamera(sharedVideoRef.current);
  };

  const handleReplayFixture = (fixtureIdx: number) => {
    const item = sharedFixtures.cases[fixtureIdx];
    const lms = item.landmarks as LandmarkPoint[];
    const handedness = item.handedness as Handedness;
    const classified = classifyGesture(lms, handedness);
    const hands = [{ trackId: 99, handedness, confidence: 1, landmarks: lms }];
    perceptionBus.publish({
      source: 'synthetic',
      hands,
      faces: [],
      videoWidth: 1280,
      videoHeight: 720,
      timestampMs: performance.now(),
      isTrackingLost: false,
    });
    setLatestPerception(hands, []);
    updateMetrics({
      source: 'synthetic',
      handCount: 1,
      landmarkCount: 21,
      gestureState: classified,
      trackIds: [99],
      inferenceLatencyMs: null,
      medianLatencyMs: null,
      p95LatencyMs: null,
      inferenceFps: null,
      landmarkJitter: null,
    });
    setLastActionToast(`SYNTHETIC fixture "${item.name}" → ${classified}`);
  };

  const handleReplaySequence = (recId: string) => {
    const rec = recordings.find((r) => r.id === recId);
    if (!rec || !rec.frames.length) return;
    if (replayTimerRef.current !== null) window.clearInterval(replayTimerRef.current);
    setActiveModule('vision');
    let i = 0;
    replayTimerRef.current = window.setInterval(() => {
      const f = rec.frames[i];
      if (!f) {
        if (replayTimerRef.current !== null) window.clearInterval(replayTimerRef.current);
        replayTimerRef.current = null;
        return;
      }
      perceptionBus.publish({
        source: 'synthetic',
        hands: f.hands,
        faces: [],
        videoWidth: 1280,
        videoHeight: 720,
        timestampMs: performance.now(),
        isTrackingLost: false,
      });
      setLatestPerception(f.hands, []);
      updateMetrics({
        source: rec.source === 'live' ? 'synthetic' : 'synthetic',
        handCount: f.hands.length,
        landmarkCount: f.hands.reduce((s, h) => s + h.landmarks.length, 0),
        gestureState: f.hands.length ? classifyGesture(f.hands[0].landmarks, f.hands[0].handedness) : 'None',
        trackIds: f.hands.map((h) => h.trackId),
      });
      i += 1;
      if (i >= rec.frames.length) {
        if (replayTimerRef.current !== null) window.clearInterval(replayTimerRef.current);
        replayTimerRef.current = null;
      }
    }, 50);
  };

  return (
    <div className="fv-shell">
      {/* Persistent off-flow camera source video (never unmounted on module switch!) */}
      <video
        ref={sharedVideoRef}
        autoPlay
        playsInline
        muted
        aria-hidden="true"
        style={{ position: 'fixed', width: 1, height: 1, opacity: 0, pointerEvents: 'none', top: -10, left: -10 }}
      />

      {/* Compact Dark Studio Top Header */}
      <header className="fv-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className="fv-btn fv-btn-ghost"
            style={{ padding: '4px 8px' }}
            onClick={() => {
              engineRef.current?.stopCamera();
              setRoute('landing');
            }}
            aria-label="Back to overview"
          >
            <Home size={15} />
          </button>
          <img src="./icons/floravision-logo.svg" alt="" width="24" height="24" />
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontWeight: 700, fontSize: '0.96rem' }}>FloraVision AI</span>
            <span style={{ fontSize: '0.74rem', color: 'var(--fv-text-muted)' }}>| {activeNav.label}</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span
            role="status"
            aria-live="polite"
            className={`fv-badge ${
              camMeta.tone === 'active'
                ? 'fv-badge-live'
                : camMeta.tone === 'busy'
                  ? 'fv-badge-busy'
                  : camMeta.tone === 'error'
                    ? 'fv-badge-error'
                    : ''
            }`}
          >
            {camMeta.isLive && <span className="fv-live-dot" aria-hidden="true" />}
            {camMeta.badgeLabel}
          </span>
          <button
            type="button"
            disabled={camMeta.buttonDisabled}
            className={`fv-btn ${camMeta.isLive ? 'fv-btn-danger' : 'fv-btn-primary'}`}
            style={{ minBlockSize: 32, padding: '4px 12px', fontSize: '0.8rem' }}
            onClick={() => void handleToggleCamera()}
          >
            {camMeta.isLive ? <CameraOff size={13} /> : <Camera size={13} />}
            {camMeta.buttonLabel}
          </button>
          <button
            type="button"
            className="fv-btn fv-btn-ghost"
            style={{ minBlockSize: 32, padding: '4px 8px' }}
            aria-label="Gesture guide"
            onClick={() => setHelpOpen(true)}
          >
            <HelpCircle size={16} />
          </button>
        </div>
      </header>

      <div className="fv-shell-body">
        {/* Collapsible 6-Module Navigation Sidebar */}
        <nav aria-label="Studio modules" className={`fv-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
          {NAV_ITEMS.map(({ id, label, icon: Icon, hint }) => {
            const active = activeModule === id;
            return (
              <button
                key={id}
                type="button"
                title={hint}
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveModule(id)}
                className={`fv-nav-item ${active ? 'active' : ''}`}
              >
                <Icon size={17} style={{ flexShrink: 0 }} />
                {!sidebarCollapsed && <span>{label}</span>}
              </button>
            );
          })}
          <button
            type="button"
            className="fv-btn fv-btn-ghost"
            style={{ marginTop: 'auto', justifyContent: 'center', fontSize: '0.74rem' }}
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <ChevronRight size={15} /> : <><ChevronLeft size={15} /> Collapse</>}
          </button>
        </nav>

        {/* Central Workspace */}
        <main id="main-content" className="fv-workspace">
          {lastActionToast && (
            <div role="status" className="fv-badge fv-badge-cyan" style={{ alignSelf: 'flex-start' }}>
              {lastActionToast}
            </div>
          )}

          {activeModule === 'vision' && (
            <VisionStudio
              mediaStream={mediaStream}
              onToggleCamera={() => void handleToggleCamera()}
              faceTrackingOn={faceTrackingOn}
              onToggleFaceTracking={setFaceTrackingOn}
              onReplayFixture={handleReplayFixture}
            />
          )}
          {activeModule === 'control' && <GestureControlModule />}
          {activeModule === 'creative' && <CreativeStudio mediaStream={mediaStream} />}
          {activeModule === 'ar' && <ArExperiences mediaStream={mediaStream} />}
          {activeModule === 'automation' && <AutomationLab />}
          {activeModule === 'intelligence' && <IntelligenceLab onReplaySequence={handleReplaySequence} />}
        </main>
      </div>

      {/* Slim Engineering Status Bar */}
      <footer className="fv-statusbar">
        <span>
          FloraVision AI 5.2 • Local On-Device Pipeline • Mirror+Handedness-Flip Active
        </span>
        <span className="fv-mono">
          Rules: {automationArmed ? 'ARMED' : 'SANDBOX'} • One Euro: {smoothingEnabled ? 'ON' : 'OFF'} • Infer: {camMeta.isLive && metrics.inferenceFps !== null ? `${metrics.inferenceFps.toFixed(1)}Hz` : 'N/A'} • Render: {metrics.fps !== null ? `${metrics.fps.toFixed(1)}Hz` : 'N/A'}
        </span>
      </footer>

      {/* Always-accessible Gesture Guide Dialog */}
      <dialog
        ref={helpDialogRef}
        aria-labelledby="fv-guide-heading"
        onCancel={() => setHelpOpen(false)}
        style={{
          maxWidth: 500,
          width: '92vw',
          padding: 22,
          borderRadius: 12,
          border: '1px solid var(--fv-border-strong)',
          background: 'var(--fv-surface)',
          color: 'var(--fv-text)',
          boxShadow: 'var(--fv-shadow-panel)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 id="fv-guide-heading" style={{ fontSize: '1.15rem' }}>Supported Gestures</h2>
          <button type="button" className="fv-btn fv-btn-ghost" onClick={() => setHelpOpen(false)} aria-label="Close gesture guide">
            <X size={16} />
          </button>
        </div>
        <div style={{ display: 'grid', gap: 6, fontSize: '0.82rem' }}>
          {[
            ['✋ Open Palm', 'Static pose — triggers rules (or releases particles in AR).'],
            ['👆 One Finger', 'Static pose — pointer tracking & Air Canvas drawing (index alone).'],
            ['✌️ Peace Sign', 'Static pose — index + middle raised.'],
            ['👍 Thumbs Up', 'Static pose — thumb raised alone.'],
            ['✊ Fist', 'Static pose — all fingers folded.'],
            ['🤘 Rock Sign', 'Static pose — index + pinky raised.'],
            ['🤏 Pinch', 'Continuous — scale-invariant thumb/index distance with hysteresis.'],
            ['⬅️ / ➡️ Swipe', 'Temporal trajectory — palm movement navigates presentation slides.'],
          ].map(([k, v]) => (
            <div key={k} className="fv-panel-alt" style={{ padding: '7px 10px', display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              <strong style={{ whiteSpace: 'nowrap' }}>{k}</strong>
              <span style={{ color: 'var(--fv-text-muted)', textAlign: 'right' }}>{v}</span>
            </div>
          ))}
        </div>
      </dialog>
    </div>
  );
}
