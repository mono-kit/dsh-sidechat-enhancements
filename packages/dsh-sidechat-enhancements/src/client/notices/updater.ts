/** Sidechat-bound configuration for the shared DSH release/self-update helpers. */
import {
  checkSelfUpdate as checkSharedSelfUpdate,
  installSelfUpdate as installSharedSelfUpdate,
  type CheckSelfUpdateOptions,
  type SelfUpdateCandidate,
  type SelfUpdateCheck,
  type SelfUpdateOutcome,
} from '@monozx/dsh-release';
import packageManifest from '../../../package.json';
import type { ClientContext } from '../context.ts';

/** Package whose compatible release is offered by the DSH version warning. */
export const SELF_PACKAGE = packageManifest.name;

/** Version of the currently running sidechat bundle. */
export const SELF_VERSION = packageManifest.version;

export type {
  CheckSelfUpdateOptions,
  SelfUpdateCandidate,
  SelfUpdateCheck,
  SelfUpdateOutcome,
};

const IDENTITY = { packageName: SELF_PACKAGE, installedVersion: SELF_VERSION } as const;

/** Detect a newer compatible sidechat build and confirm DSH can install it. */
export function checkSelfUpdate(
  ctx: Pick<ClientContext, 'get'>,
  dshVersion: string,
  options: CheckSelfUpdateOptions = {},
): Promise<SelfUpdateCheck> {
  return checkSharedSelfUpdate(ctx, dshVersion, IDENTITY, options);
}

/** Install the chosen sidechat release through DSH Plugin Manager. */
export function installSelfUpdate(
  ctx: Pick<ClientContext, 'get'>,
  candidate: SelfUpdateCandidate,
): Promise<SelfUpdateOutcome> {
  return installSharedSelfUpdate(ctx, IDENTITY, candidate);
}
