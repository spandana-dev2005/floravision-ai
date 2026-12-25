import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Compass,
  HelpCircle,
  Paintbrush,
  Settings2,
  Sparkles,
} from 'lucide-react';
import { useFloraStore, type AdvancedTab, type PrimaryMode } from '../app/store';
import { GestureEventEngine } from '../gestures/gestureEventEngine';
import { RuleCooldownTracker } from '../interaction/ruleEngine';
import { BrowserHandEngine } from '../vision/browserHandEngine';
import { getCameraUiMeta } from '../vision/cameraState';
import { MagicStage } from './MagicStage';
import { WebAirCanvas } from './WebAirCanvas';
import { GestureGarden } from '../scenes/GestureGarden';
import { GestureComposer } from './GestureComposer';
import { CustomGestureTrainer } from './CustomGestureTrainer';
import { DeveloperLab } from '../developer/DeveloperLab';
import { GestureHelpDialog, OnboardingOverlay } from './OnboardingOverlay';

const PRIMARY_TABS: Array<{ id: PrimaryMode; label: string; icon: typeof Sparkles }> = [
  { id: 'magic', label: 'Magic', icon: Sparkles },
  { id: 'create', label: 'Create', icon: Paintbrush },
  { id: 'explore', label: 'Explore', icon: Compass },
];

export function StudioShell() {
  const primaryMode = useFloraStore((s) => s.primaryMode);
  const setPrimaryMode = useFloraStore((s) => s.setPrimaryMode);
  const advancedTab = useFloraStore((s) => s.advancedTab);
  const setAdvancedTab = useFloraStore((s) => s.setAdvancedTab);
  const setRoute = useFloraStore((s) => s.setRoute);
  const cameraState = useFloraStore((s) => s.cameraState);
  const cameraDetail = useFloraStore((s) => s.cameraDetail);
  const setCameraState = useFloraStore((s) => s.setCameraState);
  const magicEffect = useFloraStore((s) => s.magicEffect);
  const onboardingDone = useFloraStore((s) => s.onboardingDone);
  const setOnboardingOpen = useFloraStore((s) => s.setOnboardingOpen);
  const setHelpOpen = useFloraStore((s) => s.setHelpOpen);
  const updateMetrics = useFloraStore((s) => s.updateMetrics);
  const setLatestPerception = useFloraStore((s) => s.setLatestPerception);
  const executeSafeAction = useFloraStore((s) => s.executeSafeAction);
  const scaleSelectedFlower = useFloraStore((s) => s.scaleSelectedFlower);
  const rules = useFloraStore((s) => s.rules);

  const sharedVideoRef = useRef<HTMLVideoElement>(null);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const engineRef = useRef<BrowserHandEngine | null>(null);
  const eventEngineRef = useRef(new GestureEventEngine());
  const cooldownRef = useRef(new RuleCooldownTracker());
  const rulesRef = useRef(rules);
  rulesRef.current = rules;

  const camMeta = getCameraUiMeta(cameraState, cameraDetail);
  const isDarkHeader = primaryMode === 'magic';

  // Open friendly quick-start onboarding immediately for first-time visitors
  useEffect(() => {
    if (!onboardingDone) {
      setOnboardingOpen(true);
    }
  }, [onboardingDone, setOnboardingOpen]);

  // Toggle BlazeFace only when user selects Floral Crown in Magic mode
  useEffect(() => {
    engineRef.current?.setFaceDetectionEnabled(primaryMode === 'magic' && magicEffect === 'crown');
  }, [primaryMode, magicEffect]);

  // Guarantee camera tracks & models are cleanly disposed on unmount
  useEffect(() => {
    const evEng = eventEngineRef.current;
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
      evEng.reset();
      setCameraState('inactive');
    };
  }, [setCameraState]);

  const handleToggleCamera = async () => {
    if (camMeta.canStop && engineRef.current) {
      engineRef.current.stopCamera();
      eventEngineRef.current.reset();
      setLatestPerception([], []);
      return;
    }

    if (!sharedVideoRef.current) return;
    if (!engineRef.current) {
      engineRef.current = new BrowserHandEngine({
        basePath: './',
        onStateChange: (state, detail) => setCameraState(state, detail ?? null),
        onStreamChange: (stream) => setMediaStream(stream),
        onSnapshot: (snap) => {
          setLatestPerception(snap.hands, snap.faces);
          updateMetrics({
            source: snap.source,
            cameraResolution: snap.cameraResolution,
            activeModel: snap.activeModel,
            activeDelegate: snap.activeDelegate,
            handCount: snap.hands.length,
            faceCount: snap.faces.length,
            landmarkCount: snap.hands.reduce((sum, h) => sum + h.landmarks.length, 0),
            gestureState: snap.hands.length ? snap.primaryGesture : 'None',
            trackIds: snap.hands.map((h) => h.trackId),
            inferenceLatencyMs: snap.inferenceLatencyMs,
            droppedFrames: snap.droppedFrames,
          });

          if (snap.source === 'live') {
            const events = eventEngineRef.current.processHands(snap.hands, snap.timestampMs, false);
            for (const ev of events) {
              if (ev.type === 'two_hand_scale' && ev.scaleDelta) {
                scaleSelectedFlower(ev.scaleDelta * 2.5);
              } else if (ev.type === 'gesture_started' || ev.type === 'pinch_started') {
                const fired = cooldownRef.current.evaluate(
                  ev.gesture === 'Unknown' ? 'Pinch' : ev.gesture,
                  rulesRef.current,
                  ev.timestampMs,
                );
                for (const r of fired) executeSafeAction(r.action, 'live', r.gesture);
              }
            }
          }
        },
      });
    }
    engineRef.current.setFaceDetectionEnabled(primaryMode === 'magic' && magicEffect === 'crown');
    await engineRef.current.startCamera(sharedVideoRef.current);
  };

  return (
    <div className="fv-app-shell" style={{ background: isDarkHeader ? 'var(--fv-midnight)' : 'var(--fv-ivory)' }}>
      {/* Single persistent camera source video — never unmounted during mode switches */}
      <video
        ref={sharedVideoRef}
        autoPlay
        playsInline
        muted
        aria-hidden="true"
        style={{
          position: 'fixed',
          width: 1,
          height: 1,
          opacity: 0,
          pointerEvents: 'none',
          top: -10,
          left: -10,
        }}
      />

      {/* Simplified Single Top Bar */}
      <header className={`fv-studio-header ${isDarkHeader ? 'fv-studio-header-dark' : 'fv-studio-header-light'}`}>
        <button
          type="button"
          onClick={() => {
            engineRef.current?.stopCamera();
            setRoute('landing');
          }}
          className={`fv-btn ${isDarkHeader ? 'fv-btn-ghost-light' : 'fv-btn-ghost'}`}
          style={{ paddingLeft: 6, paddingRight: 10 }}
        >
          <img src="./icons/floravision-logo.svg" alt="" width="28" height="28" />
          <span className="font-display" style={{ fontSize: '1.15rem', fontWeight: 700 }}>FloraVision</span>
        </button>

        {/* 3 Primary Experiences */}
        <nav aria-label="Primary experiences" className={`fv-mode-tabs ${isDarkHeader ? 'fv-mode-tabs-dark' : 'fv-mode-tabs-light'}`}>
          {PRIMARY_TABS.map(({ id, label, icon: Icon }) => {
            const active = primaryMode === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setPrimaryMode(id)}
                className={`fv-btn ${active ? (isDarkHeader ? 'fv-btn-gold' : 'fv-btn-primary') : (isDarkHeader ? 'fv-btn-ghost-light' : 'fv-btn-ghost')}`}
                style={{ minBlockSize: 36, padding: '6px 16px', fontSize: '0.88rem' }}
              >
                <Icon size={15} /> {label}
              </button>
            );
          })}
        </nav>

        {/* Authoritative Camera Pill + Help + Discreet Advanced */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span
            role="status"
            aria-live="polite"
            className={`fv-pill ${
              camMeta.tone === 'active'
                ? 'fv-pill-live'
                : camMeta.tone === 'busy'
                  ? 'fv-pill-busy'
                  : camMeta.tone === 'error'
                    ? 'fv-pill-error'
                    : ''
            }`}
          >
            {camMeta.isLive && <span className="fv-live-dot" aria-hidden="true" />}
            {camMeta.badgeLabel}
          </span>

          {primaryMode !== 'magic' && (
            <button
              type="button"
              disabled={camMeta.buttonDisabled}
              className={`fv-btn ${camMeta.isLive ? 'fv-btn-danger' : 'fv-btn-primary'}`}
              style={{ minBlockSize: 36, padding: '6px 14px', fontSize: '0.84rem' }}
              onClick={() => void handleToggleCamera()}
            >
              {camMeta.isLive ? <CameraOff size={15} /> : <Camera size={15} />}
              {camMeta.buttonLabel}
            </button>
          )}

          <button
            type="button"
            aria-label="Gesture guide"
            title="Gesture guide"
            onClick={() => setHelpOpen(true)}
            className={`fv-btn ${isDarkHeader ? 'fv-btn-ghost-light' : 'fv-btn-ghost'}`}
            style={{ minBlockSize: 36, padding: '6px 10px' }}
          >
            <HelpCircle size={18} />
          </button>

          <button
            type="button"
            aria-pressed={primaryMode === 'advanced'}
            onClick={() => setPrimaryMode(primaryMode === 'advanced' ? 'magic' : 'advanced')}
            className={`fv-btn ${primaryMode === 'advanced' ? 'fv-btn-violet' : isDarkHeader ? 'fv-btn-outline-light' : 'fv-btn-outline'}`}
            style={{ minBlockSize: 36, padding: '6px 12px', fontSize: '0.82rem' }}
          >
            <Settings2 size={15} /> Advanced
          </button>
        </div>
      </header>

      <main id="main-content" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {primaryMode === 'magic' && (
          <MagicStage mediaStream={mediaStream} onToggleCamera={() => void handleToggleCamera()} />
        )}
        {primaryMode === 'create' && <WebAirCanvas mediaStream={mediaStream} />}
        {primaryMode === 'explore' && <GestureGarden />}
        {primaryMode === 'advanced' && (
          <div style={{ padding: '20px clamp(16px, 4vw, 40px)', maxWidth: 1120, width: '100%', margin: '0 auto', display: 'grid', gap: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h2 style={{ fontSize: '1.65rem' }}>Advanced Tools</h2>
                <p style={{ fontSize: '0.9rem', color: 'var(--fv-ink-soft)' }}>
                  Customize gesture rules, experiment with custom poses, or inspect live technical metrics.
                </p>
              </div>
              <div className="fv-mode-tabs fv-mode-tabs-light">
                {([
                  ['rules', 'Gesture Rules'],
                  ['trainer', 'Custom Poses'],
                  ['inspector', 'Inspector'],
                ] as Array<[AdvancedTab, string]>).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`fv-btn ${advancedTab === id ? 'fv-btn-violet' : 'fv-btn-ghost'}`}
                    style={{ minBlockSize: 34, padding: '5px 14px', fontSize: '0.84rem' }}
                    onClick={() => setAdvancedTab(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {advancedTab === 'rules' && <GestureComposer />}
            {advancedTab === 'trainer' && <CustomGestureTrainer />}
            {advancedTab === 'inspector' && <DeveloperLab />}
          </div>
        )}
      </main>

      <OnboardingOverlay onRequestCamera={() => void handleToggleCamera()} />
      <GestureHelpDialog />
    </div>
  );
}
