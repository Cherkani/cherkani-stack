package main

import (
	"encoding/json"
	"os"
	"path/filepath"
)

type launchRecord struct {
	Args      []string `json:"args"`
	CodexHome string   `json:"codexHome"`
}

func main() {
	path := os.Getenv("MCA_LAUNCH_CAPTURE")
	if path == "" {
		os.Exit(2)
	}
	data, err := json.Marshal(launchRecord{Args: os.Args[1:], CodexHome: os.Getenv("CODEX_HOME")})
	if err != nil {
		os.Exit(3)
	}
	tmp := path + ".tmp"
	if err = os.WriteFile(tmp, data, 0600); err != nil {
		os.Exit(4)
	}
	if err = os.Rename(tmp, filepath.Clean(path)); err != nil {
		os.Exit(5)
	}
}
