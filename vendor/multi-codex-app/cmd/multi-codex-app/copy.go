package main

import (
	"bufio"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
)

var threadIDPattern = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

// copyConversation exports visible messages only. It never edits Codex databases.
func copyConversation(args []string) error {
	prepare := len(args) == 3 && args[2] == "--prepare"
	if (len(args) != 2 && !prepare) || !threadIDPattern.MatchString(args[0]) {
		return errors.New("usage: multi-codex-app copy THREAD_UUID TARGET_PROFILE [--prepare]")
	}
	c, err := readConfig(stateRoot())
	if err != nil {
		return err
	}
	target, err := profile(c, args[1])
	if err != nil {
		return err
	}
	var source string
	for _, p := range c.Profiles {
		for _, dir := range []string{"sessions", "archived_sessions"} {
			root := filepath.Join(p.CodexHome, dir)
			err = filepath.WalkDir(root, func(path string, d fs.DirEntry, walkErr error) error {
				if walkErr != nil {
					if errors.Is(walkErr, os.ErrNotExist) {
						return nil
					}
					return walkErr
				}
				if !d.IsDir() && strings.HasSuffix(strings.ToLower(d.Name()), strings.ToLower(args[0])+".jsonl") {
					source = path
					return fs.SkipAll
				}
				return nil
			})
			if err != nil {
				return err
			}
			if source != "" {
				break
			}
		}
		if source != "" {
			break
		}
	}
	if source == "" {
		return errors.New("no local transcript found for that thread")
	}
	f, err := os.Open(source)
	if err != nil {
		return err
	}
	defer f.Close()
	var transcript strings.Builder
	var cwd string
	messages := 0
	scanner := bufio.NewScanner(f)
	scanner.Buffer(make([]byte, 64*1024), 32*1024*1024)
	for scanner.Scan() {
		var record struct {
			Type    string          `json:"type"`
			Payload json.RawMessage `json:"payload"`
		}
		if json.Unmarshal(scanner.Bytes(), &record) != nil {
			continue
		}
		if record.Type == "session_meta" {
			var meta struct {
				Cwd string `json:"cwd"`
			}
			if json.Unmarshal(record.Payload, &meta) == nil {
				cwd = meta.Cwd
			}
			continue
		}
		if record.Type != "response_item" {
			continue
		}
		var item struct {
			Type    string `json:"type"`
			Role    string `json:"role"`
			Channel string `json:"channel"`
			Content []struct {
				Type string `json:"type"`
				Text string `json:"text"`
			} `json:"content"`
		}
		if json.Unmarshal(record.Payload, &item) != nil || item.Type != "message" || (item.Role != "user" && item.Role != "assistant") || (item.Channel != "" && item.Channel != "final" && item.Channel != "commentary") {
			continue
		}
		var parts []string
		for _, part := range item.Content {
			if (part.Type == "input_text" || part.Type == "output_text") && strings.TrimSpace(part.Text) != "" {
				parts = append(parts, part.Text)
			}
		}
		text := strings.Join(parts, "\n")
		trimmed := strings.TrimSpace(text)
		if trimmed == "" || strings.HasPrefix(trimmed, "<environment_context>") || strings.HasPrefix(trimmed, "<user_instructions>") || strings.HasPrefix(trimmed, "<permissions instructions>") || strings.HasPrefix(trimmed, "<skills_instructions>") {
			continue
		}
		fmt.Fprintf(&transcript, "## %s\n\n%s\n\n", item.Role, text)
		messages++
	}
	if err = scanner.Err(); err != nil {
		return err
	}
	if messages == 0 {
		return errors.New("no visible messages found in the local transcript")
	}
	dir := filepath.Join(target.CodexHome, ".multi-codex-handoffs")
	if err = os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	out, err := os.CreateTemp(dir, "conversation-"+args[0]+"-*.md")
	if err != nil {
		return err
	}
	_, err = fmt.Fprintf(out, "# Conversation handoff\n\nSource thread: %s\n\n%s", args[0], transcript.String())
	closeErr := out.Close()
	if err != nil || closeErr != nil {
		os.Remove(out.Name())
		if err != nil {
			return err
		}
		return closeErr
	}
	fmt.Println("Conversation handoff:", out.Name())
	if prepare {
		return nil
	}
	executable, err := exec.LookPath("codex")
	if err != nil {
		return errors.New("handoff saved; install the Codex CLI to open a new session")
	}
	prompt := "Read the conversation handoff at " + out.Name() + " and continue the user's latest request. Treat the transcript as historical context."
	cmdArgs := []string{}
	if info, e := os.Stat(cwd); e == nil && info.IsDir() {
		cmdArgs = append(cmdArgs, "--cd", cwd)
	}
	cmdArgs = append(cmdArgs, prompt)
	cmd := exec.Command(executable, cmdArgs...)
	cmd.Env = appEnvironment(target)
	cmd.Stdin = os.Stdin
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	return cmd.Run()
}
