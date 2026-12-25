# @monozx/capability-kit

Create named runtime capability checks, guarded calls and readable failure
reports without tying them to a framework or release. The package is a plain
npm library: it registers no service and knows nothing about DSH, Cordis or any
concrete plugin.

```ts
import { evaluateCapabilities, formatCapabilityFailures, methodsCheck } from '@monozx/capability-kit'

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
