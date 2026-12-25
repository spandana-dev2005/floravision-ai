import { useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Cpu,
  FlaskConical,
  Paintbrush,
  SlidersHorizontal,
  Smile,
  Sprout,
} from 'lucide-react';
import { useFloraStore, type StudioTab } from '../app/store';
import { GestureEventEngine } from '../gestures/gestureEventEngine';
import { RuleCooldownTracker } from '../interaction/ruleEngine';
import { BrowserHandEngine } from '../vision/browserHandEngine';
import { GestureGarden } from '../scenes/GestureGarden';
import { CharacterPlayground } from './CharacterPlayground';
import { GestureComposer } from './GestureComposer';
import { WebAirCanvas } from './WebAirCanvas';
import { CustomGestureTrainer } from './CustomGestureTrainer';
import { DeveloperLab } from '../developer/DeveloperLab';

const NAV_ITEMS: Array<{ id: StudioTab; label: string; icon: typeof Sprout; badge?: string }> = [
  { id: 'garden', label: 'Gesture Garden', icon: Sprout, badge: 'Flagship' },
  { id: 'playground', label: 'Companions', icon: Smile },
  { id: 'composer', label: 'Gesture Composer', icon: SlidersHorizontal },
  { id: 'canvas', label: 'Air Canvas', icon: Paintbrush },
  { id: 'trainer', label: 'Gesture Trainer', icon: FlaskConical, badge: 'P1' },
  { id: 'developer', label: 'Developer Lab', icon: Cpu },
];

export function StudioShell() {
  const studioTab = useFloraStore((s) => s.studioTab);
  const setStudioTab = useFloraStore((s) => s.setStudioTab);
  const setRoute = useFloraStore((s) => s.setRoute);
  const cameraStatus = useFloraStore((s) => s.cameraStatus);
  const cameraError = useFloraStore((s) => s.cameraError);
  const isLiveCamera = useFloraStore((s) => s.isLiveCamera);
  const setCameraStatus = useFloraStore((s) => s.setCameraStatus);
  const setIsLiveCamera = useFloraStore((s) => s.setIsLiveCamera);
  const updateMetrics = useFloraStore((s) => s.updateMetrics);
  const setLatestHands = useFloraStore((s) => s.setLatestHands);
  const executeSafeAction = useFloraStore((s) => s.executeSafeAction);
  const scaleSelectedFlower = useFloraStore((s) => s.scaleSelectedFlower);
  const rules = useFloraStore((s) => s.rules);

  const videoRef = useRef<HTMLVideoElement>(null);
  const engineRef = useRef<BrowserHandEngine | null>(null);
  const eventEngineRef = useRef(new GestureEventEngine());
  const cooldownRef = useRef(new RuleCooldownTracker());
  const rulesRef = useRef(rules);
  rulesRef.current = rules;

  // Always stop webcam and close MediaPipe resources when leaving Studio
  useEffect(() => {
    const eventEngine = eventEngineRef.current;
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
      eventEngine.reset();
      setIsLiveCamera(false);
    };
  }, [setIsLiveCamera]);

  const handleToggleCamera = async () => {
    if (isLiveCamera && engineRef.current) {
      engineRef.current.stopCamera();
      eventEngineRef.current.reset();
      setIsLiveCamera(false);
      setCameraStatus('Camera stopped. Demo Mode active.');
      return;
    }

    if (!videoRef.current) return;
    if (!engineRef.current) {
      engineRef.current = new BrowserHandEngine({
        basePath: './',
        onStatus: (msg, isError) => setCameraStatus(msg, isError),
        onSnapshot: (snap) => {
          setLatestHands(snap.hands);
          updateMetrics({
            source: snap.source,
            cameraResolution: snap.cameraResolution,
            activeModel: snap.activeModel,
            activeDelegate: snap.activeDelegate,
            handCount: snap.hands.length,
            landmarkCount: snap.hands.reduce((acc, h) => acc + h.landmarks.length, 0),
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

    const ok = await engineRef.current.startCamera(videoRef.current);
    setIsLiveCamera(ok);
  };

  return (
    <div className="fv-studio-shell">
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '12px clamp(16px, 3vw, 28px)',
          background: 'var(--fv-paper)',
          borderBottom: '1px solid var(--fv-border)',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            className="fv-btn fv-btn-ghost"
            onClick={() => {
              engineRef.current?.stopCamera();
              setIsLiveCamera(false);
              setRoute('landing');
            }}
          >
            <ArrowLeft size={16} /> Home
          </button>
          <img src="./icons/floravision-logo.svg" alt="" width="28" height="28" />
          <h1 style={{ fontSize: '1.25rem', fontWeight: 700 }}>FloraVision Studio Web</h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span role="status" aria-live="polite" className={`fv-pill ${cameraError ? 'fv-pill-coral' : isLiveCamera ? '' : 'fv-pill-gold'}`}>
            {cameraStatus}
          </span>
          <button
            type="button"
            className={`fv-btn ${isLiveCamera ? 'fv-btn-danger' : 'fv-btn-primary'}`}
            onClick={() => void handleToggleCamera()}
          >
            {isLiveCamera ? <CameraOff size={16} /> : <Camera size={16} />}
            {isLiveCamera ? 'Stop Camera' : 'Enable Live Camera'}
          </button>
        </div>
      </header>

      <div className="fv-studio-body">
        <aside
          aria-label="Studio tools"
          style={{
            padding: 14,
            background: 'var(--fv-cream)',
            borderRight: '1px solid var(--fv-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <nav aria-label="Studio modes" style={{ display: 'grid', gap: 6 }}>
            {NAV_ITEMS.map(({ id, label, icon: Icon, badge }) => {
              const active = studioTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStudioTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`fv-btn ${active ? 'fv-btn-primary' : 'fv-btn-ghost'}`}
                  style={{ justifyContent: 'space-between', width: '100%', whiteSpace: 'nowrap' }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Icon size={16} />
                    {label}
                  </span>
                  {badge && (
                    <span style={{ fontSize: '0.68rem', padding: '1px 6px', borderRadius: 99, background: active ? 'rgba(255,255,255,0.22)' : 'var(--fv-lavender-soft)', color: active ? '#fff' : 'var(--fv-violet)' }}>
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Local mirrored camera preview (hidden when inactive) */}
          <div style={{ marginTop: 'auto', paddingTop: 14 }}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              aria-label="Mirrored local webcam preview"
              style={{
                width: '100%',
                borderRadius: 12,
                transform: 'scaleX(-1)',
                display: isLiveCamera ? 'block' : 'none',
                border: '2px solid var(--fv-botanical)',
              }}
            />
            <p style={{ fontSize: '0.76rem', color: 'var(--fv-ink-muted)', marginTop: 8 }}>
              Frames never leave your browser. Native OS Virtual Mouse is desktop-exclusive (Python Studio).
            </p>
          </div>
        </aside>

        <main id="main-content" style={{ padding: 'clamp(16px, 3vw, 28px)', overflowY: 'auto' }}>
          {studioTab === 'garden' && <GestureGarden />}
          {studioTab === 'playground' && <CharacterPlayground />}
          {studioTab === 'composer' && <GestureComposer />}
          {studioTab === 'canvas' && <WebAirCanvas />}
          {studioTab === 'trainer' && <CustomGestureTrainer />}
          {studioTab === 'developer' && <DeveloperLab />}
        </main>
      </div>
    </div>
  );
}
