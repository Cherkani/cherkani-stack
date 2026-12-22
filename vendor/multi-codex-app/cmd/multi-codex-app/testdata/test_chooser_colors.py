import unittest

from chooser_colors import contrast, profile_color


class ChooserColorsTest(unittest.TestCase):
    def test_preset_and_custom_colors(self):
        expected = {
            "white": "#FAFAFA",
            "yellow": "#FACC15",
            "blue": "#1D4ED8",
            "purple": "#6D28D9",
            "teal": "#0F766E",
            "#ff8800": "#ff8800",
        }
        for selected, actual in expected.items():
            with self.subTest(selected=selected):
                self.assertEqual(profile_color({"id": "1", "iconColor": selected}), actual)

    def test_profile_number_defaults_and_invalid_color_fallback(self):
        expected = ["#FAFAFA", "#FACC15", "#1D4ED8", "#6D28D9", "#0F766E"]
        for index, color in enumerate(expected, start=1):
            with self.subTest(profile=index):
                self.assertEqual(profile_color({"id": str(index)}), color)
        self.assertEqual(profile_color({"id": "7", "iconColor": "not-a-color"}), "#FACC15")
        self.assertEqual(profile_color({"id": "invalid", "iconColor": "not-a-color"}), "#FAFAFA")

    def test_contrast_tracks_light_and_dark_backgrounds(self):
        self.assertEqual(contrast("#ffffff"), "#171a25")
        self.assertEqual(contrast("#ff8800"), "#171a25")
        self.assertEqual(contrast("#000000"), "#ffffff")
        self.assertEqual(contrast("#1d4ed8"), "#ffffff")


if __name__ == "__main__":
    unittest.main()
