package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

type IconPalette struct {
	Name       string `json:"name"`
	Background string `json:"background"`
	Foreground string `json:"foreground"`
}

func iconPalettes() []IconPalette {
	b, _ := assets.ReadFile("assets/icons/palette.json")
	var palettes []IconPalette
	_ = json.Unmarshal(b, &palettes)
	return palettes
}
func validIconColor(color string) bool {
	if len(color) == 7 && color[0] == '#' {
		for _, r := range color[1:] {
			if !((r >= '0' && r <= '9') || (r >= 'a' && r <= 'f') || (r >= 'A' && r <= 'F')) {
				return false
			}
		}
		return true
	}
	for _, p := range iconPalettes() {
		if p.Name == color {
			return true
		}
	}
	return false
}
func iconColor(p Profile) string {
	if p.IconColor != "" {
		return strings.ToLower(p.IconColor)
	}
	n, _ := strconv.Atoi(p.ID)
	if n < 1 {
		n = 1
	}
	palettes := iconPalettes()
	return palettes[(n-1)%len(palettes)].Name
}
func installIcons(root string) error {
	for _, palette := range iconPalettes() {
		for _, extension := range []string{"png", "ico"} {
			name := palette.Name + "." + extension
			if e := extractAsset("icons/"+name, filepath.Join(root, "icons", name), 0644); e != nil {
				return e
			}
		}
	}
	return nil
}
func setIcon(id, color string) error {
	color = strings.ToLower(strings.TrimSpace(color))
	if !validIconColor(color) {
		return fmt.Errorf("unknown icon color %q; choose white, yellow, blue, purple, teal, or #RRGGBB", color)
	}
	root := stateRoot()
	c, e := readConfig(root)
	if e != nil {
		return e
	}
	p, e := profile(c, id)
	if e != nil {
		return e
	}
	for i := range c.Profiles {
		if c.Profiles[i].ID == p.ID {
			c.Profiles[i].IconColor = color
		}
	}
	if e = applyAppearance(root, &c); e != nil {
		return e
	}
	fmt.Printf("Profile %s (%s) uses the %s icon.\n", p.ID, p.Name, color)
	return nil
}
func listIcons() {
	for _, p := range iconPalettes() {
		fmt.Printf("%-7s  background %s, logo %s\n", p.Name, p.Background, p.Foreground)
	}
}
func iconFile(root string, p Profile, extension string) string {
	name := iconColor(p)
	if strings.HasPrefix(name, "#") {
		name = "custom-" + strings.TrimPrefix(name, "#")
	}
	return filepath.Join(root, "icons", name+"."+extension)
}

func customIconTemplate(hex string) IconPalette {
	var r, g, b int
	fmt.Sscanf(hex, "#%02x%02x%02x", &r, &g, &b)
	linear := func(v int) float64 {
		x := float64(v) / 255
		if x <= .04045 {
			return x / 12.92
		}
		return ((x + .055) / 1.055) * ((x + .055) / 1.055) * ((x + .055) / 1.055)
	}
	lum := .2126*linear(r) + .7152*linear(g) + .0722*linear(b)
	wantForeground := "#FFFFFF"
	if (lum+.05)/.05 >= 4.5 {
		wantForeground = "#17191C"
	}
	best, bestDistance := IconPalette{}, int(^uint(0)>>1)
	for _, p := range iconPalettes() {
		if p.Foreground != wantForeground {
			continue
		}
		var pr, pg, pb int
		fmt.Sscanf(p.Background, "#%02x%02x%02x", &pr, &pg, &pb)
		d := (r-pr)*(r-pr) + (g-pg)*(g-pg) + (b-pb)*(b-pb)
		if d < bestDistance {
			best, bestDistance = p, d
		}
	}
	if best.Name == "" {
		best = iconPalettes()[0]
	}
	return best
}

func recolorPNG(raw []byte, fromBG, toBG, fromFG, toFG string) ([]byte, error) {
	img, err := png.Decode(bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	parse := func(s string) color.RGBA {
		var r, g, b uint8
		fmt.Sscanf(s, "#%02x%02x%02x", &r, &g, &b)
		return color.RGBA{r, g, b, 255}
	}
	oldBG, newBG, oldFG, newFG := parse(fromBG), parse(toBG), parse(fromFG), parse(toFG)
	out := image.NewNRGBA(img.Bounds())
	for y := img.Bounds().Min.Y; y < img.Bounds().Max.Y; y++ {
		for x := img.Bounds().Min.X; x < img.Bounds().Max.X; x++ {
			c := color.NRGBAModel.Convert(img.At(x, y)).(color.NRGBA)
			if c.R == oldBG.R && c.G == oldBG.G && c.B == oldBG.B {
				c.R, c.G, c.B = newBG.R, newBG.G, newBG.B
			}
			if c.R == oldFG.R && c.G == oldFG.G && c.B == oldFG.B {
				c.R, c.G, c.B = newFG.R, newFG.G, newFG.B
			}
			out.SetNRGBA(x, y, c)
		}
	}
	var b bytes.Buffer
	err = png.Encode(&b, out)
	return b.Bytes(), err
}

func ensureProfileIcons(root string, profiles []Profile) error {
	for _, p := range profiles {
		value := iconColor(p)
		if !strings.HasPrefix(value, "#") {
			continue
		}
		template := customIconTemplate(value)
		stem := "custom-" + strings.TrimPrefix(value, "#")
		pngRaw, err := assets.ReadFile("assets/icons/" + template.Name + ".png")
		if err != nil {
			return err
		}
		pngRaw, err = recolorPNG(pngRaw, template.Background, value, template.Foreground, contrastForeground(value))
		if err != nil {
			return err
		}
		if err = atomicWrite(filepath.Join(root, "icons", stem+".png"), pngRaw, 0644); err != nil {
			return err
		}
		icoRaw, err := assets.ReadFile("assets/icons/" + template.Name + ".ico")
		if err != nil {
			return err
		}
		icoRaw, err = recolorICO(icoRaw, template.Background, value, template.Foreground, contrastForeground(value))
		if err != nil {
			return err
		}
		if err = atomicWrite(filepath.Join(root, "icons", stem+".ico"), icoRaw, 0644); err != nil {
			return err
		}
	}
	return nil
}

func contrastForeground(hex string) string {
	var r, g, b int
	fmt.Sscanf(hex, "#%02x%02x%02x", &r, &g, &b)
	linear := func(v int) float64 {
		x := float64(v) / 255
		if x <= .04045 {
			return x / 12.92
		}
		return ((x + .055) / 1.055) * ((x + .055) / 1.055) * ((x + .055) / 1.055)
	}
	l := .2126*linear(r) + .7152*linear(g) + .0722*linear(b)
	if (l+.05)/.05 >= 4.5 {
		return "#17191C"
	}
	return "#FFFFFF"
}

func recolorICO(raw []byte, fromBG, toBG, fromFG, toFG string) ([]byte, error) {
	if len(raw) < 6 {
		return nil, fmt.Errorf("invalid icon file")
	}
	count := int(raw[4]) | int(raw[5])<<8
	if count == 0 || 6+16*count > len(raw) {
		return nil, fmt.Errorf("invalid icon frames")
	}
	type frame struct {
		head []byte
		data []byte
	}
	frames := make([]frame, 0, count)
	for i := 0; i < count; i++ {
		e := 6 + 16*i
		size := int(uint32(raw[e+8]) | uint32(raw[e+9])<<8 | uint32(raw[e+10])<<16 | uint32(raw[e+11])<<24)
		off := int(uint32(raw[e+12]) | uint32(raw[e+13])<<8 | uint32(raw[e+14])<<16 | uint32(raw[e+15])<<24)
		if off < 0 || size < 1 || off+size > len(raw) {
			return nil, fmt.Errorf("invalid icon frame")
		}
		d, err := recolorPNG(raw[off:off+size], fromBG, toBG, fromFG, toFG)
		if err != nil {
			return nil, err
		}
		frames = append(frames, frame{append([]byte(nil), raw[e:e+16]...), d})
	}
	out := append([]byte(nil), raw[:6+16*count]...)
	offset := len(out)
	for i, f := range frames {
		e := 6 + 16*i
		copy(out[e:e+16], f.head)
		size := len(f.data)
		out[e+8] = byte(size)
		out[e+9] = byte(size >> 8)
		out[e+10] = byte(size >> 16)
		out[e+11] = byte(size >> 24)
		out[e+12] = byte(offset)
		out[e+13] = byte(offset >> 8)
		out[e+14] = byte(offset >> 16)
		out[e+15] = byte(offset >> 24)
		out = append(out, f.data...)
		offset += size
	}
	return out, nil
}

// Used by shortcut adapters; old manifests receive the same deterministic defaults.
func effectiveIconConfig(c Config) Config {
	c.Profiles = append([]Profile(nil), c.Profiles...)
	for i := range c.Profiles {
		c.Profiles[i].IconColor = iconColor(c.Profiles[i])
	}
	return c
}
func writeIconAdapterConfig(root string, c Config) (string, error) {
	b, e := json.Marshal(effectiveIconConfig(c))
	if e != nil {
		return "", e
	}
	f, e := os.CreateTemp(root, ".shortcut-config-*.json")
	if e != nil {
		return "", e
	}
	name := f.Name()
	if _, e = f.Write(b); e != nil {
		f.Close()
		os.Remove(name)
		return "", e
	}
	if e = f.Close(); e != nil {
		os.Remove(name)
		return "", e
	}
	return name, nil
}
