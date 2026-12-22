package main

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
)

func profileAccountDetails(p Profile) (status, account, plan string) {
	path := filepath.Join(p.CodexHome, "auth.json")
	info, err := os.Stat(path)
	if errors.Is(err, os.ErrNotExist) {
		return "auth.json not found (OS secure storage may be used)", "unavailable", "unknown"
	}
	if err != nil {
		return "auth.json inaccessible", "unavailable", "unknown"
	}
	if !info.Mode().IsRegular() {
		return "auth.json is not a regular file", "unavailable", "unknown"
	}
	if info.Size() == 0 {
		return "auth.json is empty", "unavailable", "unknown"
	}
	if info.Size() > 2<<20 {
		return "auth.json is too large to inspect", "unavailable", "unknown"
	}
	status = "auth.json found"
	raw, err := os.ReadFile(path)
	if err != nil {
		return "auth.json unreadable", "unavailable", "unknown"
	}
	var auth map[string]json.RawMessage
	if json.Unmarshal(raw, &auth) != nil {
		return "auth.json is invalid", "unavailable", "unknown"
	}
	var authMode string
	_ = json.Unmarshal(auth["auth_mode"], &authMode)
	var tokens map[string]json.RawMessage
	if json.Unmarshal(auth["tokens"], &tokens) != nil {
		tokens = nil
	}
	var accessToken, refreshToken string
	_ = json.Unmarshal(tokens["access_token"], &accessToken)
	_ = json.Unmarshal(tokens["refresh_token"], &refreshToken)
	hasOAuthTokens := accessToken != "" || refreshToken != ""
	var apiKey, personalAccessToken string
	_ = json.Unmarshal(auth["OPENAI_API_KEY"], &apiKey)
	_ = json.Unmarshal(auth["personal_access_token"], &personalAccessToken)
	var identityToken string
	var agentIdentity map[string]json.RawMessage
	agentIdentityPresent := false
	if json.Unmarshal(auth["agent_identity"], &agentIdentity) == nil {
		_ = json.Unmarshal(agentIdentity["email"], &account)
		_ = json.Unmarshal(agentIdentity["plan_type"], &plan)
		if account == "" {
			var accountID string
			_ = json.Unmarshal(agentIdentity["account_id"], &accountID)
			if accountID != "" {
				account = "Account " + accountID
			}
		}
		agentIdentityPresent = len(agentIdentity) > 0
	} else {
		_ = json.Unmarshal(auth["agent_identity"], &identityToken)
		agentIdentityPresent = strings.TrimSpace(identityToken) != ""
	}
	switch authMode {
	case "apiKey":
		if apiKey != "" {
			status = "API key stored"
		} else {
			status = "API key mode selected; key unavailable"
		}
	case "chatgpt", "chatgptAuthTokens":
		if hasOAuthTokens {
			status = "ChatGPT OAuth credentials stored"
		} else {
			status = "ChatGPT OAuth configured; tokens may use secure storage"
		}
	case "agentIdentity":
		if agentIdentityPresent {
			status = "Agent identity credentials stored"
		} else {
			status = "Agent identity mode selected; credentials unavailable"
		}
	case "personalAccessToken":
		if personalAccessToken != "" {
			status = "Personal access token stored"
		} else {
			status = "Personal access token mode selected; token unavailable"
		}
	case "headers":
		status = "External header authentication configured"
	case "bedrockApiKey":
		status = "Amazon Bedrock API key authentication configured"
	case "bedrockAccessKeys":
		status = "Amazon Bedrock access-key authentication configured"
	default:
		switch {
		case hasOAuthTokens:
			status = "OAuth credentials stored"
		case apiKey != "":
			status = "API key stored"
		case personalAccessToken != "":
			status = "Personal access token stored"
		case agentIdentityPresent:
			status = "Agent identity stored"
		}
	}
	finish := func() (string, string, string) {
		if account == "" {
			account = "unavailable"
		}
		if plan == "" {
			plan = "unknown"
		}
		return status, account, plan
	}
	var token string
	_ = json.Unmarshal(tokens["id_token"], &token)
	if token == "" {
		_ = json.Unmarshal(auth["id_token"], &token)
	}
	if token == "" && identityToken != "" {
		token = identityToken
	}
	parts := strings.Split(token, ".")
	if len(parts) != 3 || parts[0] == "" || parts[1] == "" || parts[2] == "" {
		return finish()
	}
	claimsBytes, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return finish()
	}
	var claims map[string]json.RawMessage
	if json.Unmarshal(claimsBytes, &claims) != nil {
		return finish()
	}
	_ = json.Unmarshal(claims["email"], &account)
	_ = json.Unmarshal(claims["plan_type"], &plan)
	if account == "" {
		var accountID string
		_ = json.Unmarshal(claims["account_id"], &accountID)
		if accountID == "" {
			_ = json.Unmarshal(claims["chatgpt_account_id"], &accountID)
		}
		if accountID != "" {
			account = "Account " + accountID
		}
	}
	var profileClaims map[string]json.RawMessage
	if json.Unmarshal(claims["https://api.openai.com/profile"], &profileClaims) == nil && account == "" {
		_ = json.Unmarshal(profileClaims["email"], &account)
	}
	var accountClaims map[string]json.RawMessage
	for _, key := range []string{"https://api.openai.com/auth", "auth"} {
		if json.Unmarshal(claims[key], &accountClaims) == nil {
			if account == "" {
				var accountID string
				_ = json.Unmarshal(accountClaims["chatgpt_account_id"], &accountID)
				if accountID != "" {
					account = "Account " + accountID
				}
			}
			_ = json.Unmarshal(accountClaims["chatgpt_plan_type"], &plan)
			if plan == "" {
				_ = json.Unmarshal(accountClaims["chatgpt_subscription_type"], &plan)
			}
		}
	}
	if status == "auth.json found" {
		if agentIdentityPresent {
			status = "Agent identity metadata found"
		} else if hasOAuthTokens || authMode == "chatgpt" || authMode == "chatgptAuthTokens" {
			status = "OAuth identity metadata found"
		}
	}
	return finish()
}

func onOff(value bool) string {
	if value {
		return "on"
	}
	return "off"
}

type installedLauncher struct{ ID, Name, Path, Icon, Kind string }
type installationReport struct {
	AppPath, AppStatus, HelperStatus string
	Profiles                         []Profile
	Launchers                        []installedLauncher
	Warnings                         []string
	SharingOwner                     string // set only while some profile shares
}

func inspectInstallation(root string, c Config, home, platform, appOverride string) installationReport {
	report := installationReport{Profiles: c.Profiles, AppPath: c.AppPath, HelperStatus: "not installed"}
	if len(sharingProfiles(c)) > 0 {
		report.SharingOwner = sharingOwner(c).ID
	}
	if appOverride != "" {
		report.AppPath, _ = filepath.Abs(appOverride)
	}
	if report.AppPath == "" {
		report.AppPath, _ = detectApp()
	}
	report.AppStatus = "not found"
	if report.AppPath != "" && checkApp(report.AppPath) == nil {
		report.AppStatus = "found"
	}
	switch platform {
	case "darwin":
		if regularFile(helperPath(root)) && regularFile(filepath.Join(home, "Library/LaunchAgents", helperID+".plist")) {
			report.HelperStatus = "installed"
		}
		seen := map[string]bool{}
		dirs := []string{filepath.Join(home, "Applications"), filepath.Join(home, "Applications/Multi Codex Profiles"), "/Applications"}
		for _, p := range c.Profiles {
			if p.LauncherPath != "" {
				dirs = append(dirs, filepath.Dir(p.LauncherPath))
			}
		}
		for _, dir := range dirs {
			entries, e := os.ReadDir(dir)
			if e != nil {
				continue
			}
			for _, entry := range entries {
				path := filepath.Join(dir, entry.Name())
				if seen[path] || !strings.HasSuffix(entry.Name(), ".app") {
					continue
				}
				seen[path] = true
				v, e := bundleValues(path)
				if e != nil {
					continue
				}
				id := strings.TrimPrefix(v["CFBundleIdentifier"], helperID+".profile")
				n, err := strconv.Atoi(id)
				managed := err == nil && n > 0 && strconv.Itoa(n) == id && ownsLauncher(path, root, id)
				legacy := legacyLauncher(path)
				if !managed && !legacy {
					continue
				}
				kind := "managed"
				if legacy {
					id = "—"
					kind = "existing Edi launcher"
				}
				name := v["CFBundleDisplayName"]
				if name == "" {
					name = v["CFBundleName"]
				}
				if name == "" {
					name = strings.TrimSuffix(entry.Name(), ".app")
				}
				icon := v["CFBundleIconFile"]
				if icon != "" && filepath.Ext(icon) == "" {
					icon += ".icns"
				}
				artwork := "missing"
				if icon != "" && filepath.Base(icon) == icon {
					artwork = inspectIcon(filepath.Join(path, "Contents/Resources", icon))
				}
				report.Launchers = append(report.Launchers, installedLauncher{ID: id, Name: name, Path: path, Icon: artwork, Kind: kind})
			}
		}
	case "linux":
		data := os.Getenv("XDG_DATA_HOME")
		if data == "" {
			data = filepath.Join(home, ".local/share")
		}
		dir := filepath.Join(data, "applications")
		if regularFile(filepath.Join(dir, "multi-codex-helper.desktop")) {
			report.HelperStatus = "installed"
		}
		cli := c.CLIPath
		if cli == "" {
			cli = filepath.Join(root, "bin", "multi-codex-app")
		}
		files, _ := filepath.Glob(filepath.Join(dir, "multi-codex-profile-*.desktop"))
		for _, path := range files {
			values := desktopValues(path)
			id := strings.TrimSuffix(strings.TrimPrefix(filepath.Base(path), "multi-codex-profile-"), ".desktop")
			expected := "Exec=" + desktopQuote(cli) + " --root " + desktopQuote(root) + " launch " + id
			if values["Exec"] != strings.TrimPrefix(expected, "Exec=") {
				continue
			}
			report.Launchers = append(report.Launchers, installedLauncher{ID: id, Name: values["Name"], Path: path, Icon: inspectIcon(values["Icon"]), Kind: "managed"})
		}
	case "windows":
		inspectWindowsInstallation(root, c, &report)
	}
	return report
}
func regularFile(path string) bool { s, e := os.Stat(path); return e == nil && s.Mode().IsRegular() }
func desktopValues(path string) map[string]string {
	b, _ := os.ReadFile(path)
	values := map[string]string{}
	inside := false
	for _, line := range strings.Split(string(b), "\n") {
		line = strings.TrimSpace(line)
		if strings.HasPrefix(line, "[") {
			inside = line == "[Desktop Entry]"
			continue
		}
		if inside {
			if key, value, ok := strings.Cut(line, "="); ok {
				values[key] = value
			}
		}
	}
	return values
}
func (w *wizardPrompt) report(r installationReport) {
	s := styleFor(w.out)
	w.section("01", "YOUR CURRENT INSTALLATION")
	fmt.Fprintf(w.out, "     Codex Desktop  %s", s.accent(r.AppStatus))
	if r.AppPath != "" {
		fmt.Fprintf(w.out, "  %s", s.dim(terminalText(r.AppPath)))
	}
	fmt.Fprintln(w.out)
	fmt.Fprintf(w.out, "     Helper         %s\n", s.accent(r.HelperStatus))
	fmt.Fprintf(w.out, "\n     %s\n", s.accent(fmt.Sprintf("%d profiles configured · %d launchers found", len(r.Profiles), len(r.Launchers))))
	seen := map[string]bool{}
	for _, p := range r.Profiles {
		found := false
		for _, l := range r.Launchers {
			if l.Kind == "managed" && l.ID == p.ID {
				found = true
				seen[l.Path] = true
				fmt.Fprintf(w.out, "\n     %s  %s  %s\n", s.dim("#"+p.ID), s.paint("1", terminalText(l.Name)), s.icon(l.Icon))
				state := "launcher installed"
				if l.Icon != iconColor(p) && !(strings.HasPrefix(iconColor(p), "#") && l.Icon == "custom") {
					state += " · configured icon: " + iconColor(p)
				}
				if l.Name != launcherName(p.Name) {
					state += " · configured name: " + terminalText(launcherName(p.Name))
				}
				fmt.Fprintln(w.out, "         "+s.dim(state))
			}
		}
		if !found {
			fmt.Fprintf(w.out, "\n     %s  %s  %s\n         %s\n", s.dim("#"+p.ID), s.paint("1", terminalText(launcherName(p.Name))), s.icon(iconColor(p)), s.paint("33", "launcher missing · showing saved preferences"))
		}
		if !isDir(p.CodexHome) || (p.UserDataDir != "" && !isDir(p.UserDataDir)) {
			fmt.Fprintln(w.out, "         "+s.paint("33", "profile data directory unavailable"))
		}
		if p.ID == r.SharingOwner {
			fmt.Fprintln(w.out, "         "+s.dim("holds the shared chats and memories"))
		} else if r.SharingOwner != "" && (p.ShareChats || p.ShareMemories) {
			fmt.Fprintln(w.out, "         "+s.dim(sharingSummary(p.ShareChats, p.ShareMemories)))
		}
	}
	for _, l := range r.Launchers {
		if !seen[l.Path] {
			fmt.Fprintf(w.out, "\n     %s  %s\n         %s\n", s.paint("1", terminalText(l.Name)), s.icon(l.Icon), s.dim(l.Kind+" · not in this profile configuration"))
		}
	}
	if len(r.Profiles) == 0 && len(r.Launchers) == 0 {
		fmt.Fprintln(w.out, s.dim("     No Multi Codex profiles or launchers installed yet."))
	}
	for _, warning := range r.Warnings {
		fmt.Fprintln(w.out, "     "+s.paint("33", terminalText(warning)))
	}
	fmt.Fprintln(w.out, "\n"+s.dim("     Checked saved settings, launcher names, and installed icon artwork."))
}
func reportCurrentInstallation(w *wizardPrompt, root string, c Config, app string) {
	home, _ := os.UserHomeDir()
	w.report(inspectInstallation(root, c, home, runtime.GOOS, app))
	if len(c.RemovedProfiles) > 0 {
		fmt.Fprintf(w.out, "     %d removed profiles have retained data. Use list --removed / restore ID.\n", len(c.RemovedProfiles))
	}
}
