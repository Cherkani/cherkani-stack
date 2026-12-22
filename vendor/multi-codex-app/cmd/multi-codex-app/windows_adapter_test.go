package main

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func TestWindowsSetupPreparesScopedAdapterConfigAndCommand(t *testing.T) {
	root := t.TempDir()
	profiles := []Profile{
		{ID: "1", Name: "Primary", CodexHome: filepath.Join(root, "codex-primary"), IconColor: "blue"},
		{ID: "2", Name: "Work", CodexHome: filepath.Join(root, "codex-work"), UserDataDir: filepath.Join(root, "desktop-work"), IconColor: "#ff8800"},
	}
	c := Config{Version: 1, AppPath: filepath.Join(root, "Codex.exe"), CLIPath: filepath.Join(root, "multi-codex-app.exe"), Profiles: profiles}
	called := false
	var adapter Config
	var commandArgs []string
	var adapterPath string
	err := installWindowsIntegrationWithRunner(root, &c, []string{"2"}, func(command *exec.Cmd) error {
		called = true
		if command.Path != "powershell.exe" {
			t.Fatalf("command executable = %q", command.Path)
		}
		commandArgs = append([]string(nil), command.Args[1:]...)
		if !reflect.DeepEqual(commandArgs[:3], []string{"-NoProfile", "-File", filepath.Join(root, "integrate.ps1")}) {
			t.Fatalf("PowerShell args = %#v", commandArgs)
		}
		if len(commandArgs) != 5 || commandArgs[3] != "-ConfigPath" {
			t.Fatalf("unexpected adapter invocation: %#v", commandArgs)
		}
		adapterPath = commandArgs[4]
		data, err := os.ReadFile(adapterPath)
		if err != nil {
			return err
		}
		return json.Unmarshal(data, &adapter)
	})
	if err != nil {
		t.Fatal(err)
	}
	if !called {
		t.Fatal("PowerShell integration runner was not invoked")
	}
	if len(adapter.Profiles) != 1 || adapter.Profiles[0].ID != "2" || adapter.Profiles[0].IconColor != "#ff8800" {
		t.Fatalf("adapter profile scope/color = %#v", adapter.Profiles)
	}
	if adapter.AppPath != c.AppPath || adapter.CLIPath != c.CLIPath {
		t.Fatalf("adapter paths = %#v", adapter)
	}
	if _, err := os.Stat(adapterPath); !os.IsNotExist(err) {
		t.Fatalf("temporary adapter config was not removed: %v", err)
	}
	for _, asset := range []string{"chooser.ps1", "integrate.ps1"} {
		if _, err := os.Stat(filepath.Join(root, asset)); err != nil {
			t.Fatalf("Windows integration asset %s missing: %v", asset, err)
		}
	}
	script, err := os.ReadFile(filepath.Join(root, "integrate.ps1"))
	if err != nil {
		t.Fatal(err)
	}
	for _, expected := range []string{"callback \"%1\"", "custom-' + $iconName.Substring(1)", "--root \"' + $root + '\" launch ' + $profile.id", "Duplicate Windows shortcut name", "Profile icon is missing", "if ($ValidateOnly)", "[string]$RegistryPath", "[string]$ProgramsRoot", "[switch]$SkipPathUpdate"} {
		if !strings.Contains(string(script), expected) {
			t.Errorf("integrate.ps1 does not contain %q", expected)
		}
	}
	if strings.Index(string(script), "foreach ($profile in $config.profiles)") > strings.Index(string(script), `New-Item -Path "$key\shell\open\command"`) {
		t.Error("Windows shortcut preflight runs after callback registry writes")
	}
	chooser, err := os.ReadFile(filepath.Join(root, "chooser.ps1"))
	if err != nil {
		t.Fatal(err)
	}
	for _, expected := range []string{"ShowDialog()", "list.SelectedItem.Tag.id", "^#[0-9a-f]{6}$"} {
		if !strings.Contains(string(chooser), expected) {
			t.Errorf("chooser.ps1 does not contain %q", expected)
		}
	}
}
