package main

import (
	"archive/zip"
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"reflect"
	"strings"
	"unicode/utf8"
)

const (
	backupPBKDF2Iterations = 600_000
	backupChunkSize        = 1 << 20
	backupHeaderSize       = 29
	backupRecordHeaderSize = 9
	backupMaxFiles         = 1_000_000
	backupMaxDataSize      = uint64(1) << 40
)

var backupMagic = [5]byte{'M', 'C', 'A', 'B', 1}

type profileBackupManifest struct {
	Version        int    `json:"version"`
	Name           string `json:"name"`
	IconColor      string `json:"iconColor"`
	HasDesktopData bool   `json:"hasDesktopData"`
}

func backupCommand(args []string) error {
	if len(args) == 0 {
		return errors.New("usage: multi-codex-app backup create ID FILE.mcab | backup restore FILE.mcab")
	}
	switch args[0] {
	case "create":
		if len(args) != 3 {
			return errors.New("usage: multi-codex-app backup create ID FILE.mcab")
		}
		return createProfileBackup(args[1], args[2])
	case "restore":
		if len(args) != 2 {
			return errors.New("usage: multi-codex-app backup restore FILE.mcab")
		}
		return restoreProfileBackup(args[1])
	default:
		return errors.New("usage: multi-codex-app backup create ID FILE.mcab | backup restore FILE.mcab")
	}
}

func createProfileBackup(id, output string) error {
	root := stateRoot()
	c, err := readConfig(root)
	if err != nil {
		return err
	}
	p, err := profile(c, id)
	if err != nil {
		return err
	}
	if p.ShareChats || p.ShareMemories {
		return errors.New("turn off chat and memory sharing for this profile before backing it up")
	}
	if err = regularDirectory(p.CodexHome); err != nil {
		return fmt.Errorf("Codex home: %w", err)
	}
	if p.UserDataDir != "" {
		if err = regularDirectory(p.UserDataDir); err != nil {
			return fmt.Errorf("desktop data: %w", err)
		}
	}
	output, err = filepath.Abs(output)
	if err != nil {
		return err
	}
	for _, source := range []string{p.CodexHome, p.UserDataDir} {
		if source != "" && pathContains(source, output) {
			return errors.New("backup output cannot be inside a profile data folder")
		}
	}
	parent := filepath.Dir(output)
	if !isDir(parent) {
		return fmt.Errorf("backup destination folder does not exist: %s", parent)
	}
	if _, err = os.Lstat(output); err == nil {
		return fmt.Errorf("backup destination already exists: %s", output)
	} else if !errors.Is(err, os.ErrNotExist) {
		return err
	}
	wizard, err := openWizard()
	if err != nil {
		return err
	}
	defer wizard.close()
	wizard.section("01", "BACK UP THIS PROFILE")
	fmt.Fprintf(wizard.out, "     #%s  %s  %s\n", p.ID, terminalText(p.Name), iconColor(p))
	fmt.Fprintf(wizard.out, "     Encrypted backup: %s\n", terminalText(output))
	fmt.Fprintln(wizard.out, "     The backup includes this profile's Codex home and configured desktop data.")
	closed, err := wizard.yesNo("Have you closed Codex and other apps using this profile?", false)
	if err != nil || !closed {
		if err == nil {
			return errors.New("close the profile's apps before backing it up")
		}
		return err
	}
	password, err := readSecret("Backup password (use at least 12 characters): ")
	if err != nil {
		return err
	}
	if utf8.RuneCountInString(password) < 12 {
		return errors.New("backup password must be at least 12 characters")
	}
	confirm, err := readSecret("Confirm backup password: ")
	if err != nil {
		return err
	}
	if password != confirm {
		return errors.New("backup passwords did not match; no backup was written")
	}
	latest, err := readConfig(root)
	if err != nil {
		return err
	}
	current, err := profile(latest, p.ID)
	if err != nil {
		return err
	}
	if current != p {
		return errors.New("this profile changed while the backup was being prepared; run the backup again")
	}
	manifest := profileBackupManifest{Version: 1, Name: p.Name, IconColor: iconColor(p), HasDesktopData: p.UserDataDir != ""}
	file, err := os.OpenFile(output, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	completed := false
	defer func() {
		_ = file.Close()
		if !completed {
			_ = os.Remove(output)
		}
	}()
	if err = encryptProfileArchive(file, p, manifest, password); err != nil {
		return err
	}
	if err = file.Sync(); err != nil {
		return err
	}
	if err = file.Close(); err != nil {
		return err
	}
	completed = true
	fmt.Fprintf(wizard.out, "     Encrypted backup saved: %s\n", terminalText(output))
	fmt.Fprintln(wizard.out, "     Keep the password separately; it cannot be recovered if lost.")
	return nil
}

func regularDirectory(name string) error {
	info, err := os.Stat(name)
	if err != nil {
		return err
	}
	if !info.IsDir() {
		return errors.New("path is not a directory")
	}
	return nil
}

func pathContains(base, candidate string) bool {
	baseAbs, e1 := filepath.Abs(base)
	candidateAbs, e2 := filepath.Abs(candidate)
	if e1 != nil || e2 != nil {
		return false
	}
	rel, err := filepath.Rel(filepath.Clean(baseAbs), filepath.Clean(candidateAbs))
	if err != nil {
		return false
	}
	return rel == "." || (rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)))
}

func encryptProfileArchive(destination io.Writer, p Profile, manifest profileBackupManifest, password string) error {
	reader, writer := io.Pipe()
	archiveErr := make(chan error, 1)
	go func() {
		err := writeProfileArchive(writer, p, manifest)
		if err != nil {
			_ = writer.CloseWithError(err)
		} else {
			_ = writer.Close()
		}
		archiveErr <- err
	}()
	sealErr := sealBackupStream(destination, reader, password)
	if sealErr != nil {
		_ = reader.CloseWithError(sealErr)
	} else {
		_ = reader.Close()
	}
	if err := <-archiveErr; sealErr == nil && err != nil {
		return err
	}
	return sealErr
}

func writeProfileArchive(destination io.Writer, p Profile, manifest profileBackupManifest) error {
	w := zip.NewWriter(destination)
	data, err := json.Marshal(manifest)
	if err == nil {
		var entry io.Writer
		entry, err = w.Create("manifest.json")
		if err == nil {
			_, err = entry.Write(data)
		}
	}
	if err == nil {
		err = addProfileTree(w, "codex", p.CodexHome)
	}
	if err == nil && p.UserDataDir != "" {
		err = addProfileTree(w, "desktop", p.UserDataDir)
	}
	closeErr := w.Close()
	if err != nil {
		return err
	}
	return closeErr
}

func addProfileTree(w *zip.Writer, prefix, root string) error {
	return filepath.WalkDir(root, func(name string, entry os.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		info, err := entry.Info()
		if err != nil {
			return err
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return fmt.Errorf("profile data contains a symlink at %s; turn off sharing and try again", name)
		}
		if !info.IsDir() && !info.Mode().IsRegular() {
			return fmt.Errorf("profile data contains an unsupported file at %s", name)
		}
		rel, err := filepath.Rel(root, name)
		if err != nil {
			return err
		}
		archiveName := prefix + "/"
		if rel != "." {
			archiveName += filepath.ToSlash(rel)
			if info.IsDir() {
				archiveName += "/"
			}
		}
		header, err := zip.FileInfoHeader(info)
		if err != nil {
			return err
		}
		header.Name = archiveName
		header.SetMode(info.Mode())
		if info.Mode().IsRegular() {
			header.Method = zip.Deflate
		}
		writer, err := w.CreateHeader(header)
		if err != nil {
			return err
		}
		if !info.Mode().IsRegular() {
			return nil
		}
		file, err := os.Open(name)
		if err != nil {
			return err
		}
		_, copyErr := io.Copy(writer, file)
		closeErr := file.Close()
		if copyErr != nil {
			return copyErr
		}
		return closeErr
	})
}

func deriveBackupKey(password string, salt []byte) ([]byte, error) {
	return pbkdf2.Key(sha256.New, password, salt, backupPBKDF2Iterations, 32)
}

func sealBackupStream(destination io.Writer, source io.Reader, password string) error {
	var header [backupHeaderSize]byte
	copy(header[:5], backupMagic[:])
	if _, err := io.ReadFull(rand.Reader, header[5:]); err != nil {
		return err
	}
	key, err := deriveBackupKey(password, header[5:21])
	if err != nil {
		return err
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return err
	}
	aead, err := cipher.NewGCM(block)
	if err != nil {
		return err
	}
	if _, err = destination.Write(header[:]); err != nil {
		return err
	}
	prefix := header[21:29]
	buffer := make([]byte, backupChunkSize)
	var sequence uint32
	for {
		n, readErr := io.ReadFull(source, buffer)
		final := false
		switch readErr {
		case nil:
		case io.EOF:
			final = true
		case io.ErrUnexpectedEOF:
			final = true
		default:
			return readErr
		}
		if sequence == ^uint32(0) && !final {
			return errors.New("backup is too large to encrypt")
		}
		var recordHeader [backupRecordHeaderSize]byte
		binary.BigEndian.PutUint32(recordHeader[:4], sequence)
		if final {
			recordHeader[4] = 1
		}
		binary.BigEndian.PutUint32(recordHeader[5:], uint32(n))
		nonce := make([]byte, aead.NonceSize())
		copy(nonce, prefix)
		binary.BigEndian.PutUint32(nonce[len(prefix):], sequence)
		aad := make([]byte, 0, len(header)+len(recordHeader))
		aad = append(aad, header[:]...)
		aad = append(aad, recordHeader[:]...)
		sealed := aead.Seal(nil, nonce, buffer[:n], aad)
		if _, err = destination.Write(recordHeader[:]); err != nil {
			return err
		}
		if _, err = destination.Write(sealed); err != nil {
			return err
		}
		if final {
			return nil
		}
		sequence++
	}
}

func openBackupStream(destination io.Writer, source io.Reader, password string) error {
	var header [backupHeaderSize]byte
	if _, err := io.ReadFull(source, header[:]); err != nil {
		return errors.New("backup file is truncated")
	}
	if !bytes.Equal(header[:5], backupMagic[:]) {
		return errors.New("file is not a supported Multi Codex backup")
	}
	key, err := deriveBackupKey(password, header[5:21])
	if err != nil {
		return err
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return err
	}
	aead, err := cipher.NewGCM(block)
	if err != nil {
		return err
	}
	prefix := header[21:29]
	var expected uint32
	for {
		var recordHeader [backupRecordHeaderSize]byte
		if _, err = io.ReadFull(source, recordHeader[:]); err != nil {
			return errors.New("backup is incomplete or corrupted")
		}
		sequence := binary.BigEndian.Uint32(recordHeader[:4])
		final := recordHeader[4]
		plainSize := binary.BigEndian.Uint32(recordHeader[5:])
		if sequence != expected || final > 1 || plainSize > backupChunkSize || (final == 0 && plainSize != backupChunkSize) || (final == 1 && plainSize >= backupChunkSize) {
			return errors.New("backup record sequence is invalid")
		}
		sealed := make([]byte, int(plainSize)+aead.Overhead())
		if _, err = io.ReadFull(source, sealed); err != nil {
			return errors.New("backup is incomplete or corrupted")
		}
		nonce := make([]byte, aead.NonceSize())
		copy(nonce, prefix)
		binary.BigEndian.PutUint32(nonce[len(prefix):], sequence)
		aad := make([]byte, 0, len(header)+len(recordHeader))
		aad = append(aad, header[:]...)
		aad = append(aad, recordHeader[:]...)
		plain, openErr := aead.Open(nil, nonce, sealed, aad)
		if openErr != nil {
			return errors.New("backup password is incorrect or the file is corrupted")
		}
		if _, err = destination.Write(plain); err != nil {
			return err
		}
		if final == 1 {
			var trailing [1]byte
			if n, trailingErr := source.Read(trailing[:]); n != 0 || trailingErr != io.EOF {
				return errors.New("backup contains trailing data")
			}
			return nil
		}
		if expected == ^uint32(0) {
			return errors.New("backup has too many encrypted records")
		}
		expected++
	}
}

func restoreProfileBackup(filename string) error {
	root := stateRoot()
	c, err := readConfig(root)
	if err != nil {
		return err
	}
	if len(c.Profiles) >= 100 {
		return errors.New("at most 100 active profiles are supported")
	}
	filename, err = filepath.Abs(filename)
	if err != nil {
		return err
	}
	info, err := os.Stat(filename)
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() {
		return errors.New("backup path is not a regular file")
	}
	password, err := readSecret("Backup password: ")
	if err != nil {
		return err
	}
	stage, err := os.MkdirTemp(root, ".multi-codex-restore-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(stage)
	zipPath := filepath.Join(stage, "profile.zip")
	zipFile, err := os.OpenFile(zipPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	input, err := os.Open(filename)
	if err != nil {
		zipFile.Close()
		return err
	}
	decryptErr := openBackupStream(zipFile, input, password)
	inputCloseErr := input.Close()
	zipCloseErr := zipFile.Close()
	if decryptErr != nil {
		return decryptErr
	}
	if inputCloseErr != nil {
		return inputCloseErr
	}
	if zipCloseErr != nil {
		return zipCloseErr
	}
	archive, err := zip.OpenReader(zipPath)
	if err != nil {
		return fmt.Errorf("decrypted backup is not a valid profile archive: %w", err)
	}
	defer archive.Close()
	manifest, err := validateProfileArchive(&archive.Reader)
	if err != nil {
		return err
	}
	latest, err := readConfig(root)
	if err != nil {
		return err
	}
	if !reflect.DeepEqual(c, latest) {
		return errors.New("configuration changed while restore was being prepared; run the restore again")
	}
	id, err := nextProfileID(latest, root)
	if err != nil {
		return err
	}
	name, err := restoredProfileName(latest, manifest.Name)
	if err != nil {
		return err
	}
	profileRoot := filepath.Join(root, "profiles", id)
	if _, err = os.Lstat(profileRoot); err == nil {
		return errors.New("the destination profile folder already exists; no files were changed")
	} else if !errors.Is(err, os.ErrNotExist) {
		return err
	}
	profilesDir := filepath.Dir(profileRoot)
	if err = os.MkdirAll(profilesDir, 0700); err != nil {
		return err
	}
	profileStage, err := os.MkdirTemp(profilesDir, ".multi-codex-restore-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(profileStage)
	codexStage := filepath.Join(profileStage, "codex")
	desktopStage := filepath.Join(profileStage, "desktop")
	if err = os.Mkdir(codexStage, 0700); err != nil {
		return err
	}
	if manifest.HasDesktopData {
		if err = os.Mkdir(desktopStage, 0700); err != nil {
			return err
		}
	}
	if err = extractProfileArchive(&archive.Reader, codexStage, desktopStage, manifest.HasDesktopData); err != nil {
		return err
	}
	p := Profile{ID: id, Name: name, CodexHome: filepath.Join(profileRoot, "codex"), UserDataDir: filepath.Join(profileRoot, "desktop"), IconColor: manifest.IconColor}
	next := latest
	next.Profiles = append(append([]Profile(nil), latest.Profiles...), p)
	if err = validateConfig(next); err != nil {
		return err
	}
	wizard, err := openWizard()
	if err != nil {
		return err
	}
	defer wizard.close()
	wizard.section("02", "RESTORE AS A NEW PROFILE")
	fmt.Fprintf(wizard.out, "     #%s  %s  %s\n", p.ID, terminalText(p.Name), styleFor(wizard.out).icon(iconColor(p)))
	fmt.Fprintf(wizard.out, "     New Codex home: %s\n     New desktop data: %s\n", terminalText(p.CodexHome), terminalText(p.UserDataDir))
	fmt.Fprintln(wizard.out, "     Existing profiles and their data will be left in place.")
	apply, err := wizard.yesNo("Restore this encrypted backup?", false)
	if err != nil || !apply {
		return err
	}
	latest, err = readConfig(root)
	if err != nil {
		return err
	}
	if !configEqual(c, latest) {
		return errors.New("configuration changed while restore was being confirmed; run the restore again")
	}
	if err = os.MkdirAll(filepath.Dir(profileRoot), 0700); err != nil {
		return err
	}
	if err = os.Rename(profileStage, profileRoot); err != nil {
		return err
	}
	if err = persistInstallation(root, &next, false, p.ID); err != nil {
		current, readErr := readConfig(root)
		if readErr == nil {
			if _, profileErr := profile(current, p.ID); profileErr != nil {
				if saveErr := saveConfig(root, next); saveErr != nil {
					return fmt.Errorf("profile data was extracted to %s, but setup failed (%v) and its config could not be saved: %w", p.CodexHome, err, saveErr)
				}
			}
		}
		return fmt.Errorf("profile data was restored to %s, but launcher setup failed; run multi-codex-app setup to finish: %w", p.CodexHome, err)
	}
	fmt.Printf("Restored encrypted backup as #%s (%s). Existing profiles were left in place.\n", p.ID, p.Name)
	return nil
}

func restoredProfileName(c Config, original string) (string, error) {
	if strings.TrimSpace(original) != original || strings.TrimSpace(original) == "" {
		return "", errors.New("backup profile name is invalid")
	}
	for suffix := 0; suffix < 1000; suffix++ {
		candidate := original
		if suffix > 0 {
			candidate = fmt.Sprintf("%s (restored %d)", original, suffix)
		}
		test := append(append([]Profile(nil), c.Profiles...), Profile{Name: candidate})
		if validateNames(test) == nil {
			return candidate, nil
		}
	}
	return "", errors.New("could not choose a unique name for the restored profile")
}

func validateProfileArchive(archive *zip.Reader) (profileBackupManifest, error) {
	var manifest profileBackupManifest
	seen := make(map[string]bool)
	var total uint64
	foundManifest, foundCodex, foundDesktop := false, false, false
	if len(archive.File) > backupMaxFiles {
		return manifest, errors.New("backup contains too many files")
	}
	for _, entry := range archive.File {
		name := entry.Name
		if name == "manifest.json" {
			if foundManifest || entry.UncompressedSize64 > 1<<20 {
				return manifest, errors.New("backup manifest is duplicated or too large")
			}
			file, err := entry.Open()
			if err != nil {
				return manifest, err
			}
			data, readErr := io.ReadAll(io.LimitReader(file, (1<<20)+1))
			closeErr := file.Close()
			if readErr != nil {
				return manifest, readErr
			}
			if closeErr != nil {
				return manifest, closeErr
			}
			if len(data) > 1<<20 || json.Unmarshal(data, &manifest) != nil || manifest.Version != 1 || !validIconColor(manifest.IconColor) {
				return manifest, errors.New("backup manifest is invalid or unsupported")
			}
			foundManifest = true
			continue
		}
		if err := validateArchivePath(name); err != nil {
			return manifest, err
		}
		if (name == "codex/" || name == "desktop/") && !entry.FileInfo().IsDir() {
			return manifest, fmt.Errorf("backup root is not a directory: %s", name)
		}
		if seen[name] {
			return manifest, fmt.Errorf("backup contains a duplicate path: %s", name)
		}
		seen[name] = true
		if entry.Mode()&os.ModeSymlink != 0 || (!entry.Mode().IsDir() && !entry.Mode().IsRegular()) {
			return manifest, fmt.Errorf("backup contains an unsupported filesystem entry: %s", name)
		}
		if strings.HasPrefix(name, "codex/") {
			foundCodex = true
		} else if strings.HasPrefix(name, "desktop/") {
			foundDesktop = true
		} else {
			return manifest, fmt.Errorf("backup contains an unexpected path: %s", name)
		}
		if entry.UncompressedSize64 > backupMaxDataSize-total {
			return manifest, errors.New("backup exceeds the maximum supported uncompressed size")
		}
		total += entry.UncompressedSize64
	}
	if !foundManifest || !foundCodex || (manifest.HasDesktopData != foundDesktop) {
		return manifest, errors.New("backup is missing required profile data")
	}
	if strings.TrimSpace(manifest.Name) == "" || strings.ContainsAny(manifest.Name, "\r\n\x00") {
		return manifest, errors.New("backup profile name is invalid")
	}
	return manifest, nil
}

func validateArchivePath(name string) error {
	cleanName := strings.TrimSuffix(name, "/")
	if cleanName == "" || strings.Contains(name, "\\") || strings.HasPrefix(name, "/") || path.Clean(cleanName) != cleanName {
		return fmt.Errorf("backup contains an unsafe path: %q", name)
	}
	for _, part := range strings.Split(cleanName, "/") {
		if part == "" || part == "." || part == ".." {
			return fmt.Errorf("backup contains an unsafe path: %q", name)
		}
	}
	return nil
}

func extractProfileArchive(archive *zip.Reader, codexRoot, desktopRoot string, hasDesktop bool) error {
	for _, entry := range archive.File {
		if entry.Name == "manifest.json" {
			continue
		}
		var base, relative string
		switch {
		case strings.HasPrefix(entry.Name, "codex/"):
			base, relative = codexRoot, strings.TrimPrefix(entry.Name, "codex/")
		case hasDesktop && strings.HasPrefix(entry.Name, "desktop/"):
			base, relative = desktopRoot, strings.TrimPrefix(entry.Name, "desktop/")
		default:
			return fmt.Errorf("backup contains an unexpected path: %s", entry.Name)
		}
		if relative == "" {
			continue
		}
		destination := filepath.Join(base, filepath.FromSlash(relative))
		if !pathContains(base, destination) {
			return fmt.Errorf("backup path escapes profile data: %s", entry.Name)
		}
		if entry.FileInfo().IsDir() {
			if err := os.MkdirAll(destination, 0700); err != nil {
				return err
			}
			continue
		}
		if err := os.MkdirAll(filepath.Dir(destination), 0700); err != nil {
			return err
		}
		output, err := os.OpenFile(destination, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if err != nil {
			return err
		}
		input, err := entry.Open()
		if err != nil {
			output.Close()
			return err
		}
		_, copyErr := io.CopyN(output, input, int64(entry.UncompressedSize64))
		inputCloseErr := input.Close()
		outputSyncErr := output.Sync()
		outputCloseErr := output.Close()
		for _, check := range []error{copyErr, inputCloseErr, outputSyncErr, outputCloseErr} {
			if check != nil {
				return check
			}
		}
	}
	return nil
}

func configEqual(a, b Config) bool { return reflect.DeepEqual(a, b) }
