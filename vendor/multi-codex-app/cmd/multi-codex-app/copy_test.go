package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestCopyConversationPrepare(t *testing.T) {
	root := t.TempDir()
	t.Setenv("MULTI_CODEX_ROOT", root)
	first, second := filepath.Join(root, "first"), filepath.Join(root, "second")
	cfg := Config{Version: 1, AppPath: filepath.Join(root, "app"), CLIPath: filepath.Join(root, "cli"), Profiles: []Profile{{ID: "1", Name: "Primary", CodexHome: first}, {ID: "2", Name: "Secondary", CodexHome: second, UserDataDir: filepath.Join(root, "desktop")}}}
	if err := saveConfig(root, cfg); err != nil {
		t.Fatal(err)
	}
	id := "12345678-1234-1234-1234-123456789abc"
	dir := filepath.Join(first, "sessions")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	var lines []string
	for _, role := range []string{"user", "assistant", "developer"} {
		b, _ := json.Marshal(map[string]any{"type": "response_item", "payload": map[string]any{"type": "message", "role": role, "content": []map[string]string{{"type": "input_text", "text": role + " text"}}}})
		lines = append(lines, string(b))
	}
	if err := os.WriteFile(filepath.Join(dir, "rollout-"+id+".jsonl"), []byte(strings.Join(lines, "\n")), 0600); err != nil {
		t.Fatal(err)
	}
	if err := copyConversation([]string{id, "2", "--prepare"}); err != nil {
		t.Fatal(err)
	}
	files, _ := filepath.Glob(filepath.Join(second, ".multi-codex-handoffs", "*.md"))
	if len(files) != 1 {
		t.Fatal(files)
	}
	b, err := os.ReadFile(files[0])
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(b), "user text") || !strings.Contains(string(b), "assistant text") || strings.Contains(string(b), "developer text") {
		t.Fatal("unexpected handoff content")
	}
	info, _ := os.Stat(files[0])
	if info.Mode().Perm() != 0600 {
		t.Fatal(info.Mode())
	}
	if copyConversation([]string{"../bad", "2", "--prepare"}) == nil {
		t.Fatal("accepted invalid ID")
	}
}
