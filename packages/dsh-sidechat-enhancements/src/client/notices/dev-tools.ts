/** Development-only console helpers for inspecting and resetting the warning dismissal. */
import {
  clearDshWarningDismissal,
  readDshWarningDismissal,
  type DshWarningDismissal,
} from './dsh-warning-dismissal.ts';

/** globalThis property installed by development builds of this bundle. */
export const SIDECHAT_DEV_TOOLS_GLOBAL = '__dshSidechatDev';

/** Console-facing helpers available only outside production builds. */
export interface SidechatDevTools {
  /** Read the persisted dismissal record, if one is present and valid. */
  getWarningDismissal(): DshWarningDismissal | undefined;
  /** Clear the persisted dismissal; reload the page to show the warning again. */
  clearWarningDismissal(): void;
}

interface DevToolsCarrier {
  __dshSidechatDev?: SidechatDevTools;
}

/** Whether this build includes the manual testing helpers. */
export function isSidechatDevToolsEnabled(): boolean {
  // tsdown replaces this expression with the build-time value.
  return process.env.NODE_ENV !== 'production';
}

/**
 * Install the console helpers for the lifetime of the bundle. A production
 * build is a no-op; an in-page replacement restores any previous owner.
 * @returns disposer that removes exactly the helpers this call installed.
 */
export function installSidechatDevTools(): () => void {
  if (!isSidechatDevToolsEnabled()) return () => {};
  const carrier = globalThis as DevToolsCarrier;
  const previous = carrier[SIDECHAT_DEV_TOOLS_GLOBAL];
  const tools: SidechatDevTools = {
    getWarningDismissal: () => readDshWarningDismissal(),
    clearWarningDismissal: () => { clearDshWarningDismissal(); },
  };
  carrier[SIDECHAT_DEV_TOOLS_GLOBAL] = tools;
  return () => {
    if (carrier[SIDECHAT_DEV_TOOLS_GLOBAL] !== tools) return;
    if (previous === undefined) delete carrier[SIDECHAT_DEV_TOOLS_GLOBAL];
    else carrier[SIDECHAT_DEV_TOOLS_GLOBAL] = previous;
  };
}
