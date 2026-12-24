/** Start-page card that opens the official Side chat plugin installation guide. */
import type { ReactElement } from 'react';
import { IconChevronRightOutlineRegular, IconQuestionOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client';
import type { PropsRuntime } from '../../../types';
import { officialSideChatGuide } from './guide-state.ts';
import css from './guide-entry.module.css';

/** Translator injected for the guide-card call to action. */
export interface InstallGuideEntryInjected {
  readonly t: (key: string) => string;
}

/**
 * The installation guide card shown on the right-sidebar Start page while the
 * official plugin needs attention. It stays reachable after an earlier prompt
 * was dismissed and opens the guide dialog on click.
 * @param props - guide metadata supplied by the tab registry, plus the translator.
 * @returns the clickable guide callout.
 */
export function InstallGuideEntry({ kind, title, description, t }:
  PropsRuntime<'sidebar.right.tab.guide.entry'> & InstallGuideEntryInjected): ReactElement {
  return (
    <button
      type="button"
      className={css.guideEntry}
      data-sidebar-right-guide-entry={kind}
      aria-haspopup="dialog"
      onClick={() => { officialSideChatGuide.open(); }}
    >
      <span className={css.guideIcon} aria-hidden="true">
        <IconQuestionOutlineRegular size={20} />
      </span>
      <span className={css.guideText}>
        <span className={css.guideTitle}>{title}</span>
        {description === undefined ? null : <span className={css.guideDescription}>{description}</span>}
      </span>
      <span className={css.guideAction}>
        {t('installGuideEntryAction')}
        <IconChevronRightOutlineRegular size={14} aria-hidden="true" />
      </span>
    </button>
  );
}
