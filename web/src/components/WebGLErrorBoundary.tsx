import React from 'react';

interface State {
  hasError: boolean;
}

export class WebGLErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  State
> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? <BotanicalStaticFallback />;
    }
    return this.props.children;
  }
}

export function BotanicalStaticFallback({ label = 'Interactive 3D Botanical Scene' }: { label?: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      style={{
        width: '100%',
        height: '100%',
        minHeight: 320,
        display: 'grid',
        placeItems: 'center',
        background:
          'radial-gradient(circle at 35% 30%, #efeafd 0%, #fcfbf7 48%, #e3f0e9 100%)',
        borderRadius: 20,
      }}
    >
      <svg aria-hidden="true" viewBox="0 0 260 220" width="240" height="200">
        <ellipse cx="130" cy="175" rx="88" ry="22" fill="#87b398" opacity="0.55" />
        <g transform="translate(130,104)">
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-34"
              rx="18"
              ry="32"
              fill={deg % 120 === 0 ? '#a78bfa' : '#fcfbf7'}
              stroke="#5b21b6"
              strokeWidth="1.2"
              opacity="0.92"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="18" fill="#e6b85c" />
        </g>
        <circle cx="80" cy="72" r="12" fill="#fcfbf7" stroke="#a78bfa" strokeWidth="2" />
        <circle cx="188" cy="64" r="7" fill="#ea8272" opacity="0.7" />
      </svg>
    </div>
  );
}
