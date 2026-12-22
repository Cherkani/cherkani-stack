# Bundled Multi Codex source

This directory contains a source snapshot from the local `multi-codex-app` checkout, including its Go implementation, platform helpers, tests and documentation. Upstream identifies itself as [am-will/multi-codex-app](https://github.com/am-will/multi-codex-app). The snapshot includes local modifications. The upstream MIT license is included in `LICENSE`. Local modifications are included in this snapshot. No credentials, installed profiles or build caches are included.

Run `cherkani-stack multi-codex help` with Go 1.24 or newer installed to invoke the bundled manager. Its profile configuration is separate from the Stack profile manifest. Use its `share` command to inspect live history sharing. Do not point both managers at the same launcher paths without reviewing their setup plans.
