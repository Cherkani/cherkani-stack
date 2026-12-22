package main

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"image/png"
	"math"
	"os"
	"path/filepath"
	"testing"
)

func luminance(hex string) float64 {
	var r, g, b int
	fmt.Sscanf(hex, "#%02x%02x%02x", &r, &g, &b)
	linear := func(v int) float64 {
		x := float64(v) / 255
		if x <= 0.04045 {
			return x / 12.92
		}
		return math.Pow((x+0.055)/1.055, 2.4)
	}
	return .2126*linear(r) + .7152*linear(g) + .0722*linear(b)
}
func TestIconContrastAndArtifacts(t *testing.T) {
	palettes := iconPalettes()
	if len(palettes) != 5 {
		t.Fatal("expected five colors")
	}
	for _, p := range palettes {
		a, b := luminance(p.Background), luminance(p.Foreground)
		if a < b {
			a, b = b, a
		}
		if ratio := (a + .05) / (b + .05); ratio < 4.5 {
			t.Errorf("%s contrast %.2f too low", p.Name, ratio)
		}
		raw, e := assets.ReadFile("assets/icons/" + p.Name + ".png")
		if e != nil {
			t.Fatal(e)
		}
		image, e := png.Decode(bytes.NewReader(raw))
		if e != nil {
			t.Fatal(e)
		}
		if image.Bounds().Dx() != 1024 || image.Bounds().Dy() != 1024 {
			t.Fatal("missing full-resolution icon")
		}
		_, _, _, alpha := image.At(0, 0).RGBA()
		if alpha != 0 {
			t.Fatal("icon corners must be transparent")
		}
		raw, e = assets.ReadFile("assets/icons/" + p.Name + ".ico")
		if e != nil {
			t.Fatal(e)
		}
		if len(raw) < 102 || binary.LittleEndian.Uint16(raw[2:4]) != 1 || binary.LittleEndian.Uint16(raw[4:6]) != 6 {
			t.Fatal("missing Windows icon sizes")
		}
	}
}
func TestIconDefaultsAndPersistence(t *testing.T) {
	for i, color := range []string{"white", "yellow", "blue", "purple", "teal", "white"} {
		if got := iconColor(Profile{ID: fmt.Sprint(i + 1)}); got != color {
			t.Fatalf("default %d: %s", i+1, got)
		}
	}
	r := t.TempDir()
	p := Profile{ID: "3", Name: "Personal", CodexHome: filepath.Join(r, "auth"), UserDataDir: filepath.Join(r, "desktop"), IconColor: "blue"}
	c := Config{Version: 1, AppPath: filepath.Join(r, "app"), CLIPath: filepath.Join(r, "cli"), Profiles: []Profile{p}}
	if e := saveConfig(r, c); e != nil {
		t.Fatal(e)
	}
	got, e := readConfig(r)
	if e != nil || got.Profiles[0] != p {
		t.Fatal("appearance did not preserve identity", e)
	}
	if e := ensureProfiles(&got, 5, r, r); e != nil {
		t.Fatal(e)
	}
	if got.Profiles[0] != p {
		t.Fatal("adding profiles changed chosen color")
	}
	c.Profiles[0].IconColor = "../bad"
	if validateConfig(c) == nil {
		t.Fatal("accepted invalid icon path")
	}
	if setIcon("3", "../bad") == nil {
		t.Fatal("CLI accepted unknown color")
	}
}

func TestCustomHexColorValidationAndAssets(t *testing.T) {
	for _, value := range []string{"#ff8800", "#000000", "#FFFFFF"} {
		if !validIconColor(value) {
			t.Fatalf("rejected %s", value)
		}
	}
	for _, value := range []string{"#fff", "#gg0000", "ff8800", "#12345678"} {
		if validIconColor(value) {
			t.Fatalf("accepted %s", value)
		}
	}
	root := t.TempDir()
	if err := installIcons(root); err != nil {
		t.Fatal(err)
	}
	p := Profile{ID: "7", Name: "Custom", IconColor: "#ff8800"}
	if err := ensureProfileIcons(root, []Profile{p}); err != nil {
		t.Fatal(err)
	}
	customPNG := filepath.Join(root, "icons", "custom-ff8800.png")
	raw, err := os.ReadFile(customPNG)
	if err != nil {
		t.Fatal(err)
	}
	img, err := png.Decode(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	r, g, b, _ := img.At(512, 100).RGBA()
	if r>>8 != 0xff || g>>8 != 0x88 || b>>8 != 0x00 {
		t.Fatalf("custom background pixel = #%02x%02x%02x", r>>8, g>>8, b>>8)
	}
	if got := inspectIcon(filepath.Join(root, "icons", "custom-ff8800.ico")); got != "custom" {
		t.Fatalf("custom icon identified as %s", got)
	}
	for _, ext := range []string{"png", "ico"} {
		if _, err := os.Stat(filepath.Join(root, "icons", "custom-ff8800."+ext)); err != nil {
			t.Fatal(err)
		}
	}
}
