# Troubleshooting

## `multi-codex-app` is not found

Open a new terminal after installation. On Linux and macOS, make sure `~/.local/bin` is on `PATH`. On Windows, open a new PowerShell window so the updated user path is loaded.

## Setup cannot find Codex

Install the official Codex desktop app, then rerun setup with its application path: `multi-codex-app setup --app /path/to/app`. On Windows, pass the desktop app's `.exe`, not the CLI executable.

## A plugin login opens the wrong app

Run `multi-codex-app doctor`, then `multi-codex-app setup` to repair the callback integration. Check that Multi Codex is selected to handle the `codex://` link in system Default Apps. Windows and Linux behavior also depends on how the installed Codex package handles multiple instances.

## The login chooser does not appear on Linux

Install Python 3 and Tk (`python3-tk` on Debian and Ubuntu), then try the login again.

## The login chooser fails on Windows

Run `multi-codex-app setup` again to refresh its PowerShell scripts. The chooser needs Windows PowerShell and a desktop session that supports WPF; then retry the login and select Multi Codex for the `codex://` link in Default Apps if prompted.

## A profile launcher is missing or has the old name or color

Run `multi-codex-app wizard` to review the installation and reapply a profile's name or color. Use `multi-codex-app list --details` to inspect saved profile settings and paths.

## Check installation state

Run `multi-codex-app doctor` for integration checks and `multi-codex-app list --details` for profile details. The details view does not display tokens or credentials.
