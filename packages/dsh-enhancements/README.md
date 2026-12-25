# @monozx/dsh-enhancements

A control panel for DSH enhancement bundles. Open **Plugins → DSH Enhancements**
to see the plugin bundles this repository provides, whether each is installed
and enabled, and to install, enable, disable or remove one. The current catalog
contains the single `@monozx/dsh-sidechat-enhancements` bundle.

The manager uses DSH's existing Plugin Manager Remote for every state change.
It keeps no enable state of its own and never edits profile files directly.
Enhancement bundles do not depend on this package, so the panel can be
uninstalled or unavailable without affecting them.

This bundle has no `engines.dsh` declaration. Its panel checks the plugin
manager methods it calls and shows an unavailable notice when they are absent.
