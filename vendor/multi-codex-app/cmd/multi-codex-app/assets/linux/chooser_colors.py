"""Pure profile color helpers used by the Linux chooser."""
import re


PALETTE = {
    "white": "#FAFAFA",
    "yellow": "#FACC15",
    "blue": "#1D4ED8",
    "purple": "#6D28D9",
    "teal": "#0F766E",
}
DEFAULT_COLORS = ["white", "yellow", "blue", "purple", "teal"]


def profile_color(profile):
    value = str(profile.get("iconColor", "")).lower()
    if value in PALETTE:
        return PALETTE[value]
    if re.fullmatch(r"#[0-9a-f]{6}", value):
        return value
    try:
        return PALETTE[DEFAULT_COLORS[(int(profile["id"]) - 1) % len(DEFAULT_COLORS)]]
    except (ValueError, TypeError, KeyError):
        return PALETTE["white"]


def contrast(hex_color):
    red, green, blue = (int(hex_color[i:i + 2], 16) for i in (1, 3, 5))
    return "#171a25" if (red * 299 + green * 587 + blue * 114) / 1000 > 150 else "#ffffff"
