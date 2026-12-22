# Profile data and privacy

Each profile uses a separate Codex home and desktop data folder for its chats, settings, plugins, and local sign-in data. Depending on the authentication mode, Codex may instead keep credentials in the operating system's secure store. The official Codex app is not modified.

## Where data lives

Multi Codex settings and managed launchers live under:

- macOS: `~/Library/Application Support/Multi Codex/`
- Linux: `${XDG_DATA_HOME:-~/.local/share}/multi-codex-app/`
- Windows: `%LOCALAPPDATA%\MultiCodex\`

`config.json` records each profile's name, color, and data paths. Profile 1 normally uses `~/.codex`; additional profiles normally use folders under `profiles/` in the Multi Codex data directory. Use `multi-codex-app list --details` to see the paths for this installation.

## Sign-in details

The profile details view reads local `auth.json` when available to show cached account email and plan metadata and whether credential data is stored. This is not a live session check. For personal access tokens, Codex obtains account metadata from its authentication service rather than storing it alongside the token, so this local view may show the account or plan as unavailable. It never displays access tokens, refresh tokens, API keys, or agent private keys. Codex may store credentials in the operating system's secure credential store, so missing `auth.json` does not mean the profile is signed out.

Treat profile folders and any manual backups as private: they can contain sign-in credentials, chats, attachments, and settings. Create a password-encrypted profile snapshot with `multi-codex-app backup create ID FILE.mcab`. Close Codex first and keep the password separate from the backup. Restoring with `multi-codex-app backup restore FILE.mcab` adds a new profile and leaves existing profile files untouched. The restore cannot recover a forgotten password.

Only the configured folders are included. Credentials stored separately by macOS Keychain, Windows Credential Manager, or another OS credential store are not exported, so a restored profile may need to sign in again.

Backups cover the selected profile's Codex home and configured desktop data. Profile 1 normally uses Codex's default desktop data location rather than an overridden path; that default desktop location is not included in its backup. Use `list --details` to inspect profile paths. For a complete manual system backup, close Codex and copy `config.json`, every Codex home and desktop data folder, and the standard Codex desktop data location when a profile does not override it. Store manual copies somewhere protected.

## Remove, restore, and uninstall

Removing a profile removes its launcher from the active setup and keeps its profile data. Restoring it reconnects the retained profile entry to that same data. Uninstalling removes Multi Codex's launch and callback integration but keeps the CLI, configuration, and profile data.

## Sharing

When chat or memory sharing is enabled, selected folders or databases link to the sharing owner's data. Turn sharing off before removing or uninstalling profiles. Sharing is supported on macOS and Linux, not Windows.
