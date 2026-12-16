# Documentation Sources

This registry records reusable external documentation decisions. Add an entry
when a source changes an implementation, migration, security, compatibility, or
release decision.

Last reviewed: 2026-12-16

## Entry format

```text
### <topic>
- Source: https://official.example/docs/specific-page
- Version: <detected version or not versioned>
- Accessed: YYYY-MM-DD
- Decision: <what the source justified>
- Open question: <unknown, or none>
```

Prefer deep links to the exact official page. Keep this registry concise and
remove entries that no longer affect a maintained decision.

### Web and native testing
- Source: https://playwright.dev/docs/auth
- Source: https://docs.maestro.dev/maestro-cli
- Source: https://docs.maestro.dev/maestro-studio
- Source: https://docs.expo.dev/develop/development-builds/introduction/
- Source: https://docs.livekit.io/transport/sdk-platforms/expo/
- Source: https://developer.android.com/studio/run/emulator-networking-address
- Source: https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
- Accessed: 2026-12-16
- Decision: Separate collaborative browser review from isolated web and native
  automation, and protect test credentials and session artifacts.
- Open question: Verify device and tool availability in each environment.
