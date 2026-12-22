//go:build linux

package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func writeTestExecutable(t *testing.T, filename, body string) {
	t.Helper()
	if err := os.WriteFile(filename, []byte("#!/bin/sh\nset -eu\n"+body), 0700); err != nil {
		t.Fatal(err)
	}
}

func TestLinuxSetupWritesCustomColorAndCallbackLaunchers(t *testing.T) {
	base := t.TempDir()
	home := filepath.Join(base, "home")
	data := filepath.Join(base, "xdg-data")
	bin := filepath.Join(base, "bin")
	root := filepath.Join(base, "multi-codex")
	for _, dir := range []string{home, data, bin, root} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	mimeLog := filepath.Join(base, "xdg-mime.log")
	writeTestExecutable(t, filepath.Join(bin, "xdg-mime"), `if [ "$1" = query ]; then echo old-codex.desktop; else printf '%s\n' "$*" >> "$MCA_XDG_MIME_LOG"; fi`)
	t.Setenv("HOME", home)
	t.Setenv("XDG_DATA_HOME", data)
	t.Setenv("MCA_XDG_MIME_LOG", mimeLog)
	t.Setenv("PATH", bin+string(os.PathListSeparator)+os.Getenv("PATH"))
	profile := Profile{ID: "2", Name: "Work", CodexHome: filepath.Join(base, "codex-work"), UserDataDir: filepath.Join(base, "desktop-work"), IconColor: "#ff8800"}
	c := Config{Version: 1, AppPath: filepath.Join(base, "codex-desktop"), CLIPath: filepath.Join(base, "multi-codex-app"), Profiles: []Profile{profile}}
	if err := installIntegration(root, &c, false); err != nil {
		t.Fatal(err)
	}
	appDir := filepath.Join(data, "applications")
	launcher, err := os.ReadFile(filepath.Join(appDir, "multi-codex-profile-2.desktop"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(launcher), "Name=Codex Work") || !strings.Contains(string(launcher), "custom-ff8800.png") || !strings.Contains(string(launcher), " launch 2") {
		t.Fatalf("profile launcher missing name, custom color icon, or profile route:\n%s", launcher)
	}
	handler, err := os.ReadFile(filepath.Join(appDir, "multi-codex-helper.desktop"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(handler), "callback %u") || !strings.Contains(string(handler), "x-scheme-handler/codex;") {
		t.Fatalf("callback desktop entry is incomplete:\n%s", handler)
	}
	if c.PreviousHandler != "old-codex.desktop" {
		t.Fatalf("previous handler = %q", c.PreviousHandler)
	}
	if _, err := os.Stat(filepath.Join(root, "icons", "custom-ff8800.png")); err != nil {
		t.Fatal("custom color icon was not installed:", err)
	}
	if !regularFile(filepath.Join(root, "chooser_colors.py")) {
		t.Fatal("Linux chooser color helper was not installed")
	}
	if _, err := os.Lstat(filepath.Join(home, ".local", "bin", "multi-codex-app")); err != nil {
		t.Fatal("CLI convenience link was not installed:", err)
	}
}

func TestLinuxSetupCommandPersistsProfilesAndIntegration(t *testing.T) {
	base := t.TempDir()
	home := filepath.Join(base, "home")
	data := filepath.Join(base, "xdg-data")
	bin := filepath.Join(base, "bin")
	root := filepath.Join(base, "multi-codex")
	for _, dir := range []string{home, data, bin, root} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	app := filepath.Join(base, "codex-desktop")
	writeTestExecutable(t, app, "exit 0\n")
	mimeLog := filepath.Join(base, "xdg-mime.log")
	writeTestExecutable(t, filepath.Join(bin, "xdg-mime"), `if [ "$1" = query ]; then echo old-codex.desktop; else printf '%s\n' "$*" >> "$MCA_XDG_MIME_LOG"; fi`)
	t.Setenv("HOME", home)
	t.Setenv("XDG_DATA_HOME", data)
	t.Setenv("MCA_XDG_MIME_LOG", mimeLog)
	t.Setenv("MULTI_CODEX_ROOT", root)
	t.Setenv("PATH", bin+string(os.PathListSeparator)+os.Getenv("PATH"))
	if err := setup([]string{"--count", "2", "--app", app, "--no-dock"}, false); err != nil {
		t.Fatal(err)
	}
	config, err := readConfig(root)
	if err != nil {
		t.Fatal(err)
	}
	if len(config.Profiles) != 2 || config.AppPath != app || config.CLIPath != filepath.Join(root, "bin", "multi-codex-app") || config.PreviousHandler != "old-codex.desktop" {
		t.Fatalf("setup saved unexpected configuration: %#v", config)
	}
	for _, profile := range config.Profiles {
		if !isDir(profile.CodexHome) {
			t.Errorf("profile %s Codex home was not created", profile.ID)
		}
		if profile.ID != "1" && !isDir(profile.UserDataDir) {
			t.Errorf("profile %s desktop data path was not created", profile.ID)
		}
		launcher := filepath.Join(data, "applications", "multi-codex-profile-"+profile.ID+".desktop")
		if !regularFile(launcher) {
			t.Errorf("profile %s launcher was not installed", profile.ID)
		}
	}
	if !regularFile(filepath.Join(data, "applications", "multi-codex-helper.desktop")) {
		t.Fatal("callback handler desktop entry was not installed")
	}
	if !regularFile(config.CLIPath) {
		t.Fatal("CLI was not copied into the managed installation")
	}
	if _, err := os.Lstat(filepath.Join(home, ".local", "bin", "multi-codex-app")); err != nil {
		t.Fatalf("CLI convenience link was not installed: %v", err)
	}
	commands, err := os.ReadFile(mimeLog)
	if err != nil || !strings.Contains(string(commands), "default multi-codex-helper.desktop x-scheme-handler/codex") {
		t.Fatalf("codex:// handler was not registered: %q (%v)", commands, err)
	}
}

func TestLinuxOAuthCallbackSelectsProfileAndLaunchesPrivately(t *testing.T) {
	base := t.TempDir()
	root := filepath.Join(base, "state")
	bin := filepath.Join(base, "bin")
	if err := os.MkdirAll(bin, 0700); err != nil {
		t.Fatal(err)
	}
	appLog := filepath.Join(base, "launch.log")
	app := filepath.Join(base, "fake-codex")
	writeTestExecutable(t, app, `printf '%s\n' "$CODEX_HOME" "$@" > "$MCA_LAUNCH_LOG"`)
	writeTestExecutable(t, filepath.Join(bin, "python3"), `printf '2\n'`)
	chooser := filepath.Join(root, "chooser.py")
	if err := os.MkdirAll(root, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(chooser, []byte("# chooser stub for callback integration test\n"), 0600); err != nil {
		t.Fatal(err)
	}
	profiles := []Profile{
		{ID: "1", Name: "Primary", CodexHome: filepath.Join(base, "codex-primary")},
		{ID: "2", Name: "Work", CodexHome: filepath.Join(base, "codex-work"), UserDataDir: filepath.Join(base, "desktop-work")},
	}
	c := Config{Version: 1, AppPath: app, CLIPath: filepath.Join(base, "multi-codex-app"), Profiles: profiles}
	if err := saveConfig(root, c); err != nil {
		t.Fatal(err)
	}
	t.Setenv("MULTI_CODEX_ROOT", root)
	t.Setenv("MCA_LAUNCH_LOG", appLog)
	t.Setenv("PATH", bin+string(os.PathListSeparator)+os.Getenv("PATH"))
	callbackURL := "codex://connector/oauth_callback?code=private-code&state=private-state"
	if err := callback(callbackURL); err != nil {
		t.Fatal(err)
	}
	var content string
	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		data, err := os.ReadFile(appLog)
		if err == nil {
			content = string(data)
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	if content == "" {
		t.Fatal("selected profile was not launched")
	}
	lines := strings.Split(strings.TrimSpace(content), "\n")
	if len(lines) != 3 || lines[0] != profiles[1].CodexHome || lines[1] != "--user-data-dir="+profiles[1].UserDataDir || lines[2] != callbackURL {
		t.Fatalf("callback launch received unexpected profile, args, or URL: %q", content)
	}
}

func TestLinuxSetupPreflightsAllLauncherOwnersBeforeWriting(t *testing.T) {
	base := t.TempDir()
	home := filepath.Join(base, "home")
	data := filepath.Join(base, "xdg-data")
	bin := filepath.Join(base, "bin")
	root := filepath.Join(base, "multi-codex")
	applications := filepath.Join(data, "applications")
	for _, dir := range []string{home, data, bin, root, applications} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	writeTestExecutable(t, filepath.Join(bin, "xdg-mime"), "exit 0\n")
	t.Setenv("HOME", home)
	t.Setenv("XDG_DATA_HOME", data)
	t.Setenv("PATH", bin+string(os.PathListSeparator)+os.Getenv("PATH"))
	root = filepath.Clean(root)
	cli := filepath.Join(root, "bin", "multi-codex-app")
	profiles := []Profile{
		{ID: "1", Name: "Primary", CodexHome: filepath.Join(home, ".codex"), IconColor: "white"},
		{ID: "2", Name: "Work", CodexHome: filepath.Join(root, "profiles", "2", "codex"), UserDataDir: filepath.Join(root, "profiles", "2", "desktop"), IconColor: "yellow"},
	}
	managed := "[Desktop Entry]\nName=Primary\nExec=" + desktopQuote(cli) + " --root " + desktopQuote(root) + " launch 1\n"
	primaryPath := filepath.Join(applications, "multi-codex-profile-1.desktop")
	if err := os.WriteFile(primaryPath, []byte(managed), 0755); err != nil {
		t.Fatal(err)
	}
	foreignPath := filepath.Join(applications, "multi-codex-profile-2.desktop")
	foreign := []byte("[Desktop Entry]\nName=Some Other App\nExec=other-app\n")
	if err := os.WriteFile(foreignPath, foreign, 0755); err != nil {
		t.Fatal(err)
	}
	config := Config{Version: 1, AppPath: filepath.Join(base, "codex-desktop"), CLIPath: cli, Profiles: profiles}
	if err := installIntegration(root, &config, false); err == nil || !strings.Contains(err.Error(), "another installation") {
		t.Fatalf("setup did not reject the later profile collision: %v", err)
	}
	afterPrimary, err := os.ReadFile(primaryPath)
	if err != nil || string(afterPrimary) != managed {
		t.Fatalf("preflight collision changed the earlier managed launcher: %v", err)
	}
	afterForeign, err := os.ReadFile(foreignPath)
	if err != nil || string(afterForeign) != string(foreign) {
		t.Fatalf("preflight collision changed the foreign launcher: %v", err)
	}
	if _, err := os.Lstat(filepath.Join(applications, "multi-codex-helper.desktop")); !os.IsNotExist(err) {
		t.Fatalf("preflight collision wrote the callback entry: %v", err)
	}
}

func TestLinuxSetupDoesNotOverwriteForeignCallbackEntry(t *testing.T) {
	base := t.TempDir()
	home := filepath.Join(base, "home")
	data := filepath.Join(base, "xdg-data")
	bin := filepath.Join(base, "bin")
	root := filepath.Join(base, "multi-codex")
	applications := filepath.Join(data, "applications")
	for _, dir := range []string{home, data, bin, root, applications} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	writeTestExecutable(t, filepath.Join(bin, "xdg-mime"), "exit 0\n")
	t.Setenv("HOME", home)
	t.Setenv("XDG_DATA_HOME", data)
	t.Setenv("PATH", bin+string(os.PathListSeparator)+os.Getenv("PATH"))
	foreignPath := filepath.Join(applications, "multi-codex-helper.desktop")
	foreign := []byte("[Desktop Entry]\nName=Foreign Handler\nExec=foreign-handler %u\n")
	if err := os.WriteFile(foreignPath, foreign, 0755); err != nil {
		t.Fatal(err)
	}
	root = filepath.Clean(root)
	profile := Profile{ID: "1", Name: "Primary", CodexHome: filepath.Join(home, ".codex"), IconColor: "white"}
	config := Config{Version: 1, AppPath: filepath.Join(base, "codex-desktop"), CLIPath: filepath.Join(root, "bin", "multi-codex-app"), Profiles: []Profile{profile}}
	if err := installIntegration(root, &config, false); err == nil || !strings.Contains(err.Error(), "callback entry belongs to another application") {
		t.Fatalf("setup did not reject the foreign callback entry: %v", err)
	}
	after, err := os.ReadFile(foreignPath)
	if err != nil || string(after) != string(foreign) {
		t.Fatalf("setup changed the foreign callback entry: %v", err)
	}
	if _, err := os.Lstat(filepath.Join(applications, "multi-codex-profile-1.desktop")); !os.IsNotExist(err) {
		t.Fatalf("setup wrote profile launchers before callback preflight: %v", err)
	}
}

func TestLinuxSetIconUpdatesOnlySelectedLauncher(t *testing.T) {
	base := t.TempDir()
	home := filepath.Join(base, "home")
	data := filepath.Join(base, "xdg-data")
	bin := filepath.Join(base, "bin")
	root := filepath.Join(base, "multi-codex")
	for _, dir := range []string{home, data, bin, root} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	writeTestExecutable(t, filepath.Join(bin, "xdg-mime"), `if [ "$1" = query ]; then echo old-codex.desktop; fi`)
	t.Setenv("HOME", home)
	t.Setenv("XDG_DATA_HOME", data)
	t.Setenv("MULTI_CODEX_ROOT", root)
	t.Setenv("PATH", bin+string(os.PathListSeparator)+os.Getenv("PATH"))
	profiles := []Profile{
		{ID: "1", Name: "Primary", CodexHome: filepath.Join(home, ".codex"), IconColor: "white"},
		{ID: "2", Name: "Work", CodexHome: filepath.Join(root, "profiles", "2", "codex"), UserDataDir: filepath.Join(root, "profiles", "2", "desktop"), IconColor: "yellow"},
	}
	for _, profile := range profiles {
		if err := os.MkdirAll(profile.CodexHome, 0700); err != nil {
			t.Fatal(err)
		}
		if profile.UserDataDir != "" {
			if err := os.MkdirAll(profile.UserDataDir, 0700); err != nil {
				t.Fatal(err)
			}
		}
	}
	config := Config{Version: 1, AppPath: filepath.Join(base, "codex-desktop"), CLIPath: filepath.Join(root, "bin", "multi-codex-app"), Profiles: profiles}
	if err := saveConfig(root, config); err != nil {
		t.Fatal(err)
	}
	if err := installIntegration(root, &config, false); err != nil {
		t.Fatal(err)
	}
	if err := saveConfig(root, config); err != nil {
		t.Fatal(err)
	}
	applications := filepath.Join(data, "applications")
	primaryLauncher := filepath.Join(applications, "multi-codex-profile-1.desktop")
	workLauncher := filepath.Join(applications, "multi-codex-profile-2.desktop")
	primaryBefore, err := os.ReadFile(primaryLauncher)
	if err != nil {
		t.Fatal(err)
	}
	if err := setIcon("2", "#14b8a6"); err != nil {
		t.Fatal(err)
	}
	updated, err := readConfig(root)
	if err != nil {
		t.Fatal(err)
	}
	if updated.Profiles[0] != profiles[0] || updated.Profiles[1].IconColor != "#14b8a6" || updated.Profiles[1].CodexHome != profiles[1].CodexHome || updated.Profiles[1].UserDataDir != profiles[1].UserDataDir {
		t.Fatalf("color update changed the wrong profile or its paths: %#v", updated.Profiles)
	}
	primaryAfter, err := os.ReadFile(primaryLauncher)
	if err != nil || string(primaryAfter) != string(primaryBefore) {
		t.Fatalf("updating Work changed the Primary launcher: %v", err)
	}
	workAfter, err := os.ReadFile(workLauncher)
	if err != nil {
		t.Fatal(err)
	}
	wantIcon := iconFile(root, updated.Profiles[1], "png")
	if !strings.Contains(string(workAfter), "Icon="+wantIcon+"\n") {
		t.Fatalf("custom color not applied to Work launcher:\n%s", workAfter)
	}
	if !regularFile(wantIcon) {
		t.Fatalf("custom color image was not created at %s", wantIcon)
	}
}

func TestLinuxRemoveAndRestoreKeepsProfileDataAndIdentity(t *testing.T) {
	base := t.TempDir()
	home := filepath.Join(base, "home")
	data := filepath.Join(base, "xdg-data")
	bin := filepath.Join(base, "bin")
	root := filepath.Join(base, "multi-codex")
	for _, dir := range []string{home, data, bin, root} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	writeTestExecutable(t, filepath.Join(bin, "xdg-mime"), `if [ "$1" = query ]; then echo old-codex.desktop; fi`)
	t.Setenv("HOME", home)
	t.Setenv("XDG_DATA_HOME", data)
	t.Setenv("PATH", bin+string(os.PathListSeparator)+os.Getenv("PATH"))
	t.Setenv("MULTI_CODEX_ROOT", root)
	cli := filepath.Join(root, "bin", "multi-codex-app")
	profiles := []Profile{
		{ID: "1", Name: "Primary", CodexHome: filepath.Join(home, ".codex"), IconColor: "white"},
		{ID: "2", Name: "Work", CodexHome: filepath.Join(root, "profiles", "2", "codex"), UserDataDir: filepath.Join(root, "profiles", "2", "desktop"), IconColor: "#ff8800"},
	}
	for _, profile := range profiles {
		if err := os.MkdirAll(profile.CodexHome, 0700); err != nil {
			t.Fatal(err)
		}
		if profile.UserDataDir != "" {
			if err := os.MkdirAll(profile.UserDataDir, 0700); err != nil {
				t.Fatal(err)
			}
		}
	}
	config := Config{Version: 1, AppPath: filepath.Join(base, "codex-desktop"), CLIPath: cli, Profiles: profiles}
	if err := saveConfig(root, config); err != nil {
		t.Fatal(err)
	}
	for filename, contents := range map[string]string{
		filepath.Join(profiles[1].CodexHome, "auth.json"):              "private sign-in data",
		filepath.Join(profiles[1].CodexHome, "sessions", "chat.jsonl"): "private chat data",
		filepath.Join(profiles[1].UserDataDir, "settings.json"):        "private desktop data",
	} {
		if err := os.MkdirAll(filepath.Dir(filename), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filename, []byte(contents), 0600); err != nil {
			t.Fatal(err)
		}
	}
	if err := installIntegration(root, &config, false); err != nil {
		t.Fatal(err)
	}
	launcher := filepath.Join(data, "applications", "multi-codex-profile-2.desktop")
	if err := removeProfileAt(root, config, "2", home); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Lstat(launcher); !os.IsNotExist(err) {
		t.Fatalf("removed profile launcher still exists: %v", err)
	}
	archived, err := readConfig(root)
	if err != nil || len(archived.RemovedProfiles) != 1 || archived.RemovedProfiles[0] != profiles[1] {
		t.Fatalf("removed profile identity was not retained: %#v (%v)", archived.RemovedProfiles, err)
	}
	for filename, expected := range map[string]string{
		filepath.Join(profiles[1].CodexHome, "auth.json"):              "private sign-in data",
		filepath.Join(profiles[1].CodexHome, "sessions", "chat.jsonl"): "private chat data",
		filepath.Join(profiles[1].UserDataDir, "settings.json"):        "private desktop data",
	} {
		data, err := os.ReadFile(filename)
		if err != nil || string(data) != expected {
			t.Fatalf("remove changed retained profile data at %s: %q (%v)", filename, data, err)
		}
	}
	if err := restoreProfile("2"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(launcher); err != nil {
		t.Fatalf("restore did not recreate profile launcher: %v", err)
	}
	restored, err := readConfig(root)
	if err != nil || len(restored.RemovedProfiles) != 0 || len(restored.Profiles) != 2 || restored.Profiles[1] != profiles[1] {
		t.Fatalf("restore changed profile identity or paths: %#v (%v)", restored, err)
	}
}
