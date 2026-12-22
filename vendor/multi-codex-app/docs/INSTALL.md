# Install Multi Codex

Install the official Codex desktop app first. Multi Codex creates separate profiles that use that installed app.

## macOS and Linux

Open Terminal and run:

```sh
curl -fsSL https://raw.githubusercontent.com/am-will/multi-codex-app/main/install.sh | sh
```

The setup wizard finds the app, asks for profile names and colors, and shows a review before it installs. If it cannot find the app, pass its path with `--app /path/to/Codex.app`. Linux needs `xdg-mime`, Python 3, and Tk (`python3-tk` on Debian and Ubuntu).

## Ubuntu packages

On the GitHub Releases page, download the `.deb` matching your architecture
(`amd64` for most Intel/AMD PCs or `arm64` for ARM). Download its matching
`.sha256` file into the same directory and verify it before installing.

```sh
dpkg --print-architecture
sha256sum -c multi-codex-app_VERSION_ARCH.deb.sha256
sudo apt install ./multi-codex-app_VERSION_ARCH.deb
/usr/bin/multi-codex-app setup
```

Replace `VERSION` and `ARCH` with the downloaded filename values. The package
installs the profile manager and its Linux dependencies. Install a compatible
Codex desktop app separately. Setup reviews profile and callback changes before
applying them. Package installation alone does not change profiles. An existing
`~/.local/bin/multi-codex-app` may take precedence on PATH. The full path
above runs the system package explicitly.

To remove the system package, run `sudo apt remove multi-codex-app`. If you
also want to remove desktop integration, run `multi-codex-app uninstall`
first. Profile data is retained. See the uninstall notes in the README.

## Windows

In PowerShell, download and inspect the installer, then run it with the Codex desktop app path:

```powershell
Invoke-WebRequest https://raw.githubusercontent.com/am-will/multi-codex-app/main/install.ps1 -OutFile install-multi-codex.ps1
Get-Content .\install-multi-codex.ps1
.\install-multi-codex.ps1 -Count 2 -App 'C:\path\to\Codex.exe'
```

Windows support is experimental. Start-menu shortcuts are created; pin them to the taskbar yourself if you want.

## Update or uninstall

Run `multi-codex-app update` to install a newer release while keeping profiles. Run `multi-codex-app uninstall` to remove launch and callback integration; it keeps the profile data and CLI.

For commands and source builds, see the [README](../README.md).
