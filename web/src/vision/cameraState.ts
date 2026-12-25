export type CameraLifecycleState =
  | 'inactive'
  | 'requesting_permission'
  | 'loading_model'
  | 'starting'
  | 'active'
  | 'stopping'
  | 'permission_denied'
  | 'error';

export interface CameraUiMeta {
  badgeLabel: string;
  buttonLabel: string;
  buttonDisabled: boolean;
  isLive: boolean;
  tone: 'idle' | 'busy' | 'active' | 'error';
  canStop: boolean;
}

/**
 * Single authoritative source of truth for camera labels, badges, and button
 * behavior across Header, Magic, Create, Explore, and Inspector views.
 */
export function getCameraUiMeta(state: CameraLifecycleState, errorDetail?: string | null): CameraUiMeta {
  switch (state) {
    case 'inactive':
      return {
        badgeLabel: 'Demo Mode',
        buttonLabel: 'Enable Camera',
        buttonDisabled: false,
        isLive: false,
        tone: 'idle',
        canStop: false,
      };
    case 'requesting_permission':
      return {
        badgeLabel: 'Allow camera in browser…',
        buttonLabel: 'Waiting…',
        buttonDisabled: true,
        isLive: false,
        tone: 'busy',
        canStop: true,
      };
    case 'loading_model':
      return {
        badgeLabel: 'Loading vision model…',
        buttonLabel: 'Loading…',
        buttonDisabled: true,
        isLive: false,
        tone: 'busy',
        canStop: true,
      };
    case 'starting':
      return {
        badgeLabel: 'Starting camera…',
        buttonLabel: 'Starting…',
        buttonDisabled: true,
        isLive: false,
        tone: 'busy',
        canStop: true,
      };
    case 'active':
      return {
        badgeLabel: 'Camera Live',
        buttonLabel: 'Stop Camera',
        buttonDisabled: false,
        isLive: true,
        tone: 'active',
        canStop: true,
      };
    case 'stopping':
      return {
        badgeLabel: 'Stopping…',
        buttonLabel: 'Stopping…',
        buttonDisabled: true,
        isLive: false,
        tone: 'busy',
        canStop: false,
      };
    case 'permission_denied':
      return {
        badgeLabel: 'Camera blocked — Demo Mode',
        buttonLabel: 'Retry Camera',
        buttonDisabled: false,
        isLive: false,
        tone: 'error',
        canStop: false,
      };
    case 'error':
      return {
        badgeLabel: errorDetail ? `Camera issue — Demo Mode` : 'Camera error — Demo Mode',
        buttonLabel: 'Retry Camera',
        buttonDisabled: false,
        isLive: false,
        tone: 'error',
        canStop: false,
      };
  }
}

export function isCameraBusy(state: CameraLifecycleState): boolean {
  return (
    state === 'requesting_permission' ||
    state === 'loading_model' ||
    state === 'starting' ||
    state === 'stopping'
  );
}
