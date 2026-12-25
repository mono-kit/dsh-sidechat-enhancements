/** Persist an inline sidechat rename through the same Host operation as the official dialog. */
import type { ClientContext } from '../context.ts';
import type { SessionId } from '../../../types';

/**
 * Rename one side conversation through the official `session/rename` Remote.
 * @param ctx - Client root carrying the Remote.
 * @param sessionId - side conversation to rename.
 * @param title - trimmed title text; the Host normalizes the accepted title.
 * @returns the accepted title.
 */
export async function renameSideChat(
  ctx: ClientContext,
  sessionId: SessionId,
  title: string,
): Promise<string> {
  const result = await ctx.remote.session.rename({ sessionId, title });
  if (!result.ok) throw result.error;
  return result.value.title;
}
