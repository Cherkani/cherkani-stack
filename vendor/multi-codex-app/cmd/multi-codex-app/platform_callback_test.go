package main

import (
	"errors"
	"path/filepath"
	"reflect"
	"runtime"
	"strings"
	"testing"
)

func TestRouteCallbackUsesChosenProfileAndExactURI(t *testing.T) {
	profiles := []Profile{
		{ID: "1", Name: "Primary", CodexHome: filepath.Join(t.TempDir(), "primary")},
		{ID: "2", Name: "Work", CodexHome: filepath.Join(t.TempDir(), "work"), UserDataDir: filepath.Join(t.TempDir(), "desktop")},
	}
	c := Config{Profiles: profiles}
	callbackURL := "codex://connector/oauth_callback?code=private-code&state=private-state"
	chooserCalls, launches := 0, 0
	err := routeCallback(callbackURL, c, t.TempDir(), func(string) ([]byte, error) {
		chooserCalls++
		return []byte("2\n"), nil
	}, func(gotConfig Config, gotProfile Profile, gotURI string) error {
		launches++
		if !reflect.DeepEqual(gotConfig.Profiles, profiles) || gotProfile != profiles[1] || gotURI != callbackURL {
			t.Fatalf("routed callback config/profile/URL = %#v / %#v / %q", gotConfig, gotProfile, gotURI)
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if chooserCalls != 1 || launches != 1 {
		t.Fatalf("chooser calls = %d, launches = %d", chooserCalls, launches)
	}
}

func TestRouteCallbackCancellationAndChooserErrorsDoNotLaunch(t *testing.T) {
	c := Config{Profiles: []Profile{{ID: "1", Name: "Primary", CodexHome: t.TempDir()}}}
	launches := 0
	launch := func(Config, Profile, string) error { launches++; return nil }
	callbackURL := "codex://connector/oauth_callback?code=private-code"
	if err := routeCallback(callbackURL, c, t.TempDir(), func(string) ([]byte, error) { return nil, nil }, launch); err != nil {
		t.Fatal(err)
	}
	if launches != 0 {
		t.Fatal("cancelled profile selection launched an app")
	}
	err := routeCallback(callbackURL, c, t.TempDir(), func(string) ([]byte, error) { return nil, errors.New("exit status 1") }, launch)
	if err == nil || strings.Contains(err.Error(), "private-code") || launches != 0 {
		t.Fatalf("chooser failure leaked callback URL or launched an app: %v, launches=%d", err, launches)
	}
	if runtime.GOOS == "windows" && !strings.Contains(err.Error(), "PowerShell/WPF") {
		t.Fatalf("Windows chooser failure is not actionable: %v", err)
	}
	if runtime.GOOS == "linux" && !strings.Contains(err.Error(), "python3-tk") {
		t.Fatalf("Linux chooser failure is not actionable: %v", err)
	}
}

func TestRouteCallbackNonOAuthLinksGoToPrimaryWithoutChooser(t *testing.T) {
	primary := Profile{ID: "1", Name: "Primary", CodexHome: filepath.Join(t.TempDir(), "primary")}
	c := Config{Profiles: []Profile{primary, {ID: "2", Name: "Work", CodexHome: filepath.Join(t.TempDir(), "work")}}}
	launches := 0
	err := routeCallback("codex://settings/connections", c, t.TempDir(), func(string) ([]byte, error) {
		t.Fatal("chooser called for non-OAuth callback")
		return nil, nil
	}, func(_ Config, p Profile, uri string) error {
		launches++
		if p != primary || uri != "codex://settings/connections" {
			t.Fatalf("non-OAuth callback routed to %#v with %q", p, uri)
		}
		return nil
	})
	if err != nil || launches != 1 {
		t.Fatalf("non-OAuth callback result = %v, launches=%d", err, launches)
	}
}

func TestCallbackChooserCommandUsesPlatformAdapter(t *testing.T) {
	root := filepath.Join(t.TempDir(), "state")
	cmd := callbackChooserCommand(root)
	if runtime.GOOS == "windows" {
		want := []string{"powershell.exe", "-NoProfile", "-STA", "-File", filepath.Join(root, "chooser.ps1"), "-ConfigPath", filepath.Join(root, "config.json")}
		if !reflect.DeepEqual(cmd.Args, want) {
			t.Fatalf("Windows chooser command = %#v, want %#v", cmd.Args, want)
		}
	} else {
		want := []string{"python3", filepath.Join(root, "chooser.py"), filepath.Join(root, "config.json")}
		if !reflect.DeepEqual(cmd.Args, want) {
			t.Fatalf("Linux chooser command = %#v, want %#v", cmd.Args, want)
		}
	}
}
