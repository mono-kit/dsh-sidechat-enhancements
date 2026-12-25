# @monozx/dsh-runtime-checks

Runtime API shape checks, guarded calls and readable failure reports for DSH
plugins. The package is a plain npm library with no DSH or Cordis runtime
imports, so it can be bundled into Host and Client artifacts; it is deliberately
scoped to DSH plugin needs.

```ts
import { evaluateCapabilities, formatCapabilityFailures, methodsCheck } from '@monozx/dsh-runtime-checks'

const report = evaluateCapabilities({
  sessionTitle: methodsCheck('sessionTitle', ctx.get('sessionTitle'), ['get', 'refresh']),
  slots: methodsCheck('slots', ctx.get('slots'), ['register', 'inject']),
})

if (!report.supported) {
  ctx.logger.warn(`my-plugin: feature skipped: ${formatCapabilityFailures(report)}`)
  return
}
```

- A check returns `true` or `undefined` when supported, `false` for a generic
  failure, or a string reason. A throwing check never escapes.
- `guardSync` / `guardAsync` turn an unexpected throw into a reportable value.
- `methodsCheck` verifies methods on a service without assuming an API version.

This package deliberately contains no DSH release checks. Framework-specific
adapters and runtime integration belong in separate packages.
