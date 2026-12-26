/** DSH release discovery, running-version lookup, self-update and update receipts. */
export * from './release-check.js'
export { readDshVersion, type DshContextLike } from './dsh-version.js'
export {
  checkSelfUpdate,
  installSelfUpdate,
  type CheckSelfUpdateOptions,
  type SelfUpdateCandidate,
  type SelfUpdateCheck,
  type SelfUpdateIdentity,
  type SelfUpdateOutcome,
} from './self-update.js'
export {
  DEFAULT_UPDATE_RECEIPT_TTL_MS,
  createUpdateReceiptStore,
  type UpdateReceipt,
  type UpdateReceiptStore,
  type UpdateReceiptStoreOptions,
} from './update-receipt.js'
