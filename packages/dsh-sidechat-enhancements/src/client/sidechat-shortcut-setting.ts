/**
 * Set the official Side conversation shortcut to Command+Shift+; on Web macOS.
 *
 * The official default is Option+Command+S, which Chrome consumes before the
 * page receives it. DSH's editable Web shortcuts accept Command+Shift+; but
 * reject Command+; (the single-modifier form is unsupported in Web). This
 * feature uses the public shortcut edit API only while the official command is
 * still on its unmodified broken default; a user override is left untouched.
 *
 * @upstream-gap sidechat-shortcut-web-macos — see upstream-ledger/sidechat-shortcut-web-macos.yaml.
 */
import type { ClientContext } from './context.ts';

type ShortcutCommandId = Extract<Parameters<ClientContext['shortcuts']['edit']>[0], { type: 'set' }>['id'];
const SIDECHAT_COMMAND_ID = 'sidechat.new' as ShortcutCommandId;
const REPLACEMENT_BINDING = { code: 'Semicolon', modifiers: ['primary', 'shift'] } as const;

/**
 * Whether a normalized binding is the official Option+Command+S default.
 * @param binding - current catalog binding.
 * @returns true for KeyS with Alt+Meta and no other modifier.
 */
function isBrokenDefault(binding: NonNullable<ReturnType<ClientContext['shortcuts']['describeBinding']>['binding']>): boolean {
  return binding.code === 'KeyS' && binding.secondCode === undefined
    && binding.modifiers.length === 2
    && binding.modifiers.includes('alt') && binding.modifiers.includes('meta');
}

/**
 * Install the shortcut migration for DSH Web on macOS.
 * @compat-feature shortcut
 * @param ctx - Client root carrying the shortcut service.
 */
export function installSidechatShortcutSetting(ctx: ClientContext): void {
  const shortcuts = ctx.shortcuts;
  if (shortcuts === undefined || shortcuts.runtime !== 'web' || shortcuts.platform !== 'macos') return;

  let applying = false;
  let disposed = false;
  ctx.effect(() => {
    const sync = (): void => {
      if (disposed || applying) return;
      const config = shortcuts.config.getSnapshot();
      if (config.status !== 'ready') return;
      const entry = shortcuts.catalog.getSnapshot().find(candidate => candidate.id === SIDECHAT_COMMAND_ID);
      if (entry === undefined || entry.modified || entry.issue !== null || entry.conflicts.length > 0) return;
      const binding = entry.binding;
      if (binding === null || binding === undefined || !isBrokenDefault(binding)) return;

      const desired = shortcuts.describeBinding(REPLACEMENT_BINDING);
      if (desired.binding === null || desired.issue !== null || desired.conflicts.length > 0) return;

      applying = true;
      void shortcuts.edit({
        type: 'set',
        id: SIDECHAT_COMMAND_ID,
        binding: REPLACEMENT_BINDING,
      }, config.revision).then((result) => {
        applying = false;
        if (disposed) return;
        if (result.status === 'saved') return;
        if (result.status === 'stale') {
          sync();
          return;
        }
        ctx.logger.warn(`dsh-sidechat-enhancements: could not change the Side conversation shortcut (${result.status})`);
      }).catch((error: unknown) => {
        applying = false;
        if (!disposed) ctx.logger.warn(`dsh-sidechat-enhancements: shortcut edit failed (${String(error)})`);
      });
    };

    const offCatalog = shortcuts.catalog.subscribe(sync);
    const offConfig = shortcuts.config.subscribe(sync);
    sync();
    return () => {
      disposed = true;
      offCatalog();
      offConfig();
    };
  }, 'side-chat: Command+Shift+; side conversation shortcut');
}
