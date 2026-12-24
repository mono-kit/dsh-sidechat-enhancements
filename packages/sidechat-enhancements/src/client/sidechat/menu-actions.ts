/** Reuse the official sidechat context-menu action for one menu row. */
import type { ClientContext } from '../context.ts';
import type { SessionId } from '../../../types';

/** The context-menu target the official Sidechat plugin owns for one child conversation. */
export interface SideChatMenuTarget {
  readonly kind: 'sidechat';
  readonly value: {
    readonly sessionId: SessionId;
    readonly title: string;
    readonly displayTitle: string;
  };
}

/** The minimal public context-menu resolution face used by this plugin. */
interface ActionView {
  readonly id: string;
  readonly disabled?: boolean;
}

interface MenuResolution {
  readonly ready: Promise<void>;
  readonly source: { getSnapshot(): readonly ActionView[] };
  readonly select: (id: string) => void;
  readonly dispose: () => void;
}

interface ContextMenusLike {
  resolve(target: SideChatMenuTarget): MenuResolution;
}

/** Resolved id for the official sidechat Archive action. */
const ARCHIVE_ACTION_ID = 'sidechat.archive/archive';

/**
 * Select the official sidechat Archive action. The official action owns its
 * running-work confirmation, tab closing and undo feedback.
 * @param ctx - Client root carrying the context-menu service.
 * @param target - captured sidechat row.
 * @returns whether the action was available and selected.
 */
export async function archiveSideChatFromMenu(
  ctx: ClientContext,
  target: SideChatMenuTarget,
): Promise<boolean> {
  const menus = (ctx as unknown as { contextMenus?: ContextMenusLike }).contextMenus;
  if (menus === undefined) return false;
  const resolution = menus.resolve(target);
  try {
    await resolution.ready;
    const view = resolution.source.getSnapshot()
      .find(candidate => candidate.id === ARCHIVE_ACTION_ID && candidate.disabled !== true);
    if (view === undefined) {
      resolution.dispose();
      return false;
    }
    resolution.select(view.id);
    return true;
  } catch (error) {
    resolution.dispose();
    throw error;
  }
}
