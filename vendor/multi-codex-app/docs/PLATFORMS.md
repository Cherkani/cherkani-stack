# Platform support

| Feature | macOS 13+ | Linux arm64/x64 | Windows arm64/x64 |
| --- | --- | --- | --- |
| Profile management and CLI | Tested | Tested in CI | Tested in CI |
| Launching profiles | Tested | Experimental | Experimental |
| Login-link chooser | Native helper, tested | Python/Tk, experimental | PowerShell/WPF, experimental |
| Profile colors | Presets and custom hex in app icons and chooser | Presets and custom hex in desktop icons and chooser | Presets and custom hex in Start-menu icons and chooser |
| Chat and memory sharing | Supported | Supported | Not supported |

On Windows and Linux, Codex's desktop package determines whether opening the chosen profile routes the login link to the expected app instance. If another app takes over the link, run setup again and check the system's default app for the `codex://` link.

CI runs the Go tests and `go vet` on Ubuntu, Windows, and macOS. Linux tests exercise setup output and callback routing with temporary files and fake desktop commands. Windows tests verify the scoped profile config and PowerShell invocation; CI parses the scripts, loads the WPF chooser with preset and custom-color fixtures, and preflights shortcut names and icon paths. It also exercises protocol registration and Start-menu shortcut install, profile removal, reinstall, and uninstall using an isolated HKCU key and temporary Programs folder. Handoff to an installed Codex app is not automated, so Windows launch behavior remains experimental.

On Linux, the callback chooser needs Python 3 with Tk installed. Linux desktop environments can differ in how quickly they refresh launcher icons and desktop entries.

On macOS, building the native helper requires Apple's Swift tools. The release build includes a universal helper for Apple silicon and Intel Macs.
