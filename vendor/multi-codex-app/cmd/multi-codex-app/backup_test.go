package main

import (
	"archive/zip"
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestBackupStreamAuthenticatesAndRoundTrips(t *testing.T) {
	plain := bytes.Repeat([]byte("profile data\x00"), backupChunkSize/13+19)
	var encrypted bytes.Buffer
	if err := sealBackupStream(&encrypted, bytes.NewReader(plain), "correct horse battery staple"); err != nil {
		t.Fatal(err)
	}
	var restored bytes.Buffer
	if err := openBackupStream(&restored, bytes.NewReader(encrypted.Bytes()), "correct horse battery staple"); err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(plain, restored.Bytes()) {
		t.Fatal("restored backup differs from source")
	}
	if err := openBackupStream(&bytes.Buffer{}, bytes.NewReader(encrypted.Bytes()), "wrong password"); err == nil {
		t.Fatal("wrong password was accepted")
	}
	tampered := append([]byte(nil), encrypted.Bytes()...)
	tampered[len(tampered)-1] ^= 1
	if err := openBackupStream(&bytes.Buffer{}, bytes.NewReader(tampered), "correct horse battery staple"); err == nil {
		t.Fatal("tampered backup was accepted")
	}
}

func TestProfileArchiveValidationAndExtraction(t *testing.T) {
	root := t.TempDir()
	codex := filepath.Join(root, "codex")
	desktop := filepath.Join(root, "desktop")
	if err := os.MkdirAll(filepath.Join(codex, "sessions"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(desktop, 0700); err != nil {
		t.Fatal(err)
	}
	want := []byte("private profile content")
	if err := os.WriteFile(filepath.Join(codex, "sessions", "chat.jsonl"), want, 0600); err != nil {
		t.Fatal(err)
	}
	manifest := profileBackupManifest{Version: 1, Name: "Work", IconColor: "#ff8800", HasDesktopData: true}
	var data bytes.Buffer
	if err := writeProfileArchive(&data, Profile{CodexHome: codex, UserDataDir: desktop}, manifest); err != nil {
		t.Fatal(err)
	}
	reader, err := zip.NewReader(bytes.NewReader(data.Bytes()), int64(data.Len()))
	if err != nil {
		t.Fatal(err)
	}
	gotManifest, err := validateProfileArchive(reader)
	if err != nil {
		t.Fatal(err)
	}
	if gotManifest != manifest {
		t.Fatalf("manifest = %#v, want %#v", gotManifest, manifest)
	}
	outCodex, outDesktop := filepath.Join(root, "out-codex"), filepath.Join(root, "out-desktop")
	if err := os.Mkdir(outCodex, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(outDesktop, 0700); err != nil {
		t.Fatal(err)
	}
	if err := extractProfileArchive(reader, outCodex, outDesktop, true); err != nil {
		t.Fatal(err)
	}
	actual, err := os.ReadFile(filepath.Join(outCodex, "sessions", "chat.jsonl"))
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(actual, want) {
		t.Fatal("extracted profile content differs from source")
	}
}

func TestProfileArchiveRejectsSymlinks(t *testing.T) {
	root := t.TempDir()
	codex := filepath.Join(root, "codex")
	outside := filepath.Join(root, "outside-secret")
	if err := os.Mkdir(codex, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(outside, []byte("must not enter a profile archive"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, filepath.Join(codex, "linked-secret")); err != nil {
		t.Skipf("symlink creation is unavailable: %v", err)
	}
	var archive bytes.Buffer
	err := writeProfileArchive(&archive, Profile{CodexHome: codex}, profileBackupManifest{
		Version: 1, Name: "Work", IconColor: "blue",
	})
	if err == nil || !strings.Contains(err.Error(), "contains a symlink") {
		t.Fatalf("profile archive accepted a symlink: %v", err)
	}
	if bytes.Contains(archive.Bytes(), []byte("linked-secret")) || bytes.Contains(archive.Bytes(), []byte("must not enter a profile archive")) {
		t.Fatal("rejected symlink or its target data appeared in the partial archive")
	}
}

func TestValidateArchiveRejectsTraversalAndInvalidManifest(t *testing.T) {
	for _, name := range []string{"../escape", "codex/../../escape", "/absolute", `codex\\escape`} {
		if err := validateArchivePath(name); err == nil {
			t.Errorf("unsafe path %q was accepted", name)
		}
	}
	var archiveData bytes.Buffer
	writer := zip.NewWriter(&archiveData)
	for name, content := range map[string]string{
		"manifest.json": `{"version":1,"name":"Work","iconColor":"red","hasDesktopData":false}`,
		"codex/":        "",
	} {
		entry, err := writer.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := entry.Write([]byte(content)); err != nil {
			t.Fatal(err)
		}
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	reader, err := zip.NewReader(bytes.NewReader(archiveData.Bytes()), int64(archiveData.Len()))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := validateProfileArchive(reader); err == nil || !strings.Contains(err.Error(), "manifest") {
		t.Fatalf("invalid manifest error = %v", err)
	}
}

func TestValidateArchiveRejectsUncompressedSizeOverflow(t *testing.T) {
	var archiveData bytes.Buffer
	writer := zip.NewWriter(&archiveData)
	for name, content := range map[string]string{
		"manifest.json": `{"version":1,"name":"Work","iconColor":"blue","hasDesktopData":false}`,
		"codex/":        "",
	} {
		entry, err := writer.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := entry.Write([]byte(content)); err != nil {
			t.Fatal(err)
		}
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	archive, err := zip.NewReader(bytes.NewReader(archiveData.Bytes()), int64(archiveData.Len()))
	if err != nil {
		t.Fatal(err)
	}
	archive.File = append(archive.File,
		&zip.File{FileHeader: zip.FileHeader{Name: "codex/small", UncompressedSize64: 100}},
		&zip.File{FileHeader: zip.FileHeader{Name: "codex/overflow", UncompressedSize64: ^uint64(0) - 50}},
	)
	if _, err := validateProfileArchive(archive); err == nil || !strings.Contains(err.Error(), "maximum supported uncompressed size") {
		t.Fatalf("archive with overflowing uncompressed sizes returned %v", err)
	}
}

func TestRestoredProfileNameIsUnique(t *testing.T) {
	c := Config{Profiles: []Profile{{ID: "1", Name: "Work"}}}
	got, err := restoredProfileName(c, "Work")
	if err != nil {
		t.Fatal(err)
	}
	if got != "Work (restored 1)" {
		t.Fatalf("restored name = %q", got)
	}
}
