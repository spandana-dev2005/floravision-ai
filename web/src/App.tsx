import { Suspense, lazy, useEffect } from 'react';
import { useFloraStore } from './app/store';
import { LandingPage } from './landing/LandingPage';

const StudioShell = lazy(() =>
  import('./studio/StudioShell').then((m) => ({ default: m.StudioShell })),
);

export function App() {
  const route = useFloraStore((s) => s.route);
  const setRoute = useFloraStore((s) => s.setRoute);
  const hydrateFromStorage = useFloraStore((s) => s.hydrateFromStorage);

  useEffect(() => {
    void hydrateFromStorage();
    const syncFromHash = () => {
      if (window.location.hash.startsWith('#/studio')) {
        setRoute('studio');
      } else {
        setRoute('landing');
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [hydrateFromStorage, setRoute]);

  useEffect(() => {
    document.title =
      route === 'studio'
        ? 'Studio | FloraVision AI — Intelligent Touchless Interaction Platform'
        : 'FloraVision AI — Intelligent Touchless Interaction Platform';
  }, [route]);

  return (
    <>
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>
      {route === 'studio' ? (
        <Suspense
          fallback={
            <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', fontFamily: 'var(--fv-font-display)', fontSize: '1.25rem' }}>
              Preparing FloraVision Studio…
            </div>
          }
        >
          <StudioShell />
        </Suspense>
      ) : (
        <LandingPage />
      )}
    </>
  );
}

export default App;
