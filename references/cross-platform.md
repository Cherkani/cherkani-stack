# Cross-Platform Verification

Choose the matrix from the product surface instead of claiming universal
coverage. Record each target as passed, not run, or blocked.

## Web

- desktop and narrow mobile viewport;
- keyboard navigation, focus, reduced motion, and screen-reader semantics;
- touch targets, scrolling, safe areas, orientation, and offline/loading states;
- light/dark themes, localization, long labels, non-Latin text, and RTL;
- at least one real browser flow with console and network errors checked.

## Mobile web and PWA

- real-device viewport behavior and virtual keyboard;
- `100vh`, safe-area insets, sticky hover, pull-to-refresh, and touch latency;
- install, resume, back navigation, offline/error recovery, and deep links.

## Native and Expo

- iOS and Android when both are supported;
- gesture interruption, animation thread, haptics, permissions, keyboard,
  system bars, orientation, and reduced-motion behavior;
- simulator checks plus real hardware for touch, performance, and platform UI.

## Testing tools and collaborative review

- Keep the user's integrated browser as the primary collaborative web review
  surface when available. Check browser control capabilities first. If control
  fails, explain the limitation and provide a local link or a clear manual step.
  Separate Playwright contexts do not share the integrated tab's cookies.
- Inspect the repo's Playwright configuration and run focused role-based
  regression tests in isolated contexts. Desktop and mobile viewport projects
  cover responsive web behavior. Native app behavior needs device testing.
- Use Maestro CLI for repeatable native Android/iOS flows and Maestro Studio for
  visual inspection and flow authoring. The emulator or device can remain
  visible in a separate window. Avoid simultaneous control of the same device.
- Check installed tools and devices before proposing setup. On Linux, Android
  can use an emulator or physical device. Local iOS simulators require macOS.
  For iOS from Linux, consider a physical device or an authorized remote
  simulator. Check cost and data handling before using cloud services.
- Expo apps with native modules such as LiveKit need a compatible development
  build. Check the Android emulator's host mapping (10.0.2.2) and API URL.
  Verify permissions and media on real hardware when relevant.

## Test accounts and evidence

Use synthetic, least-privilege accounts scoped to environment and role. Retrieve
credentials through the approved local secret helper or CI secret store without
printing passwords, tokens or cookies. Never put secrets in prompts, source,
URLs or Expo `EXPO_PUBLIC_` variables. Store mobile session tokens in platform
secure storage. Protect Playwright authentication state, traces, screenshots
and videos from Git and unintended sharing.

For local collaborative login, use a documented development-only flow when
available. Temporary login tickets grant access and must be handled as secrets.
Do not enable login shortcuts in production. Remote testing requires approval
for the specific environment and normal authentication controls. Verify the
actual role and destination, and report any surface that could not be controlled.

References
[Playwright authentication](https://playwright.dev/docs/auth),
[Maestro CLI](https://docs.maestro.dev/maestro-cli),
[Maestro Studio](https://docs.maestro.dev/maestro-studio),
[Expo development builds](https://docs.expo.dev/develop/development-builds/introduction/),
[Android networking](https://developer.android.com/studio/run/emulator-networking-address),
[OWASP secrets guidance](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html).

## Backend and data

- authenticated and unauthenticated paths;
- authorization, policy enforcement, tenant boundaries, and service identities;
- retries, idempotency, validation, schema/API migrations, compatibility,
  audit logs, metrics, dependency/container scans, and rollback;
- representative production-like data without exposing secrets or production
  data in logs.

For database or infrastructure changes, verify the migration history, upgrade
path, rollback or recovery path, environment mapping, and evidence trail. RLS
is required when Supabase is used, but equivalent authorization and policy
checks apply to every backend stack.

The report must name the exact commands, browsers, devices, environments, and
known gaps. Source inspection alone is not cross-platform verification.
