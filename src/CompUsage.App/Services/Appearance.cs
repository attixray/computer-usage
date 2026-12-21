using System.Windows;
using CompUsage.Core;
using Microsoft.Win32;

namespace CompUsage.App.Services;

// One palette for WebView2, the native title bar and the independent break prompt process.
public sealed record Appearance(bool Dark, int Background, int Paper, int Ink, int Muted, int Line,
    int Soft, int Caption, int Selected, int Accent, int Button, int ButtonInk, Dictionary<string, int> Swatches)
{
    public static Appearance Current(AppSettings settings)
    {
        using var key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize");
        var dark = settings.Theme == "dark" || settings.Theme == "auto" && key?.GetValue("AppsUseLightTheme") is 0;
        var color = SystemColors.AccentColor;
        return Create(settings, dark, color.R << 16 | color.G << 8 | color.B);
    }

    public static Appearance Create(AppSettings settings, bool dark, int systemAccent)
    {
        settings.ValidateAppearance();
        int Tone(int darkRgb, int lightRgb) => dark ? darkRgb : lightRgb;
        var background = Tone(0x131518, 0xF2F4F7);
        var paper = Tone(0x1E2126, 0xFFFFFF);
        var ink = Tone(0xF3F4F7, 0x1C242E);
        var muted = Tone(0xADB5C1, 0x4E5967);
        var line = Tone(0x34383F, 0xD6DBE3);
        var soft = Tone(0x2A2F36, 0xE8ECF1);

        var swatches = new Dictionary<string, int>
        {
            ["orange"] = 0xFF983F,
            ["blue"] = 0x70B7FF,
            ["green"] = 0x53DBB0,
            ["teal"] = 0x4BD7C9,
            ["purple"] = 0xBB9BFF,
            ["pink"] = 0xFB869A,
            ["gray"] = 0xCCCCD4,
            ["system"] = systemAccent
        };
        var accent = settings.AccentColor switch
        {
            "teal" when !dark => 0x126D63,
            "gray" when !dark => 0x585964,
            _ => swatches[settings.AccentColor]
        };
        if (settings.AccentColor != "gray") accent = Saturate(accent, settings.ColorIntensity);
        var tint = settings.ColorIntensity switch { "low" => .55, "high" => 1.4, _ => 1.0 };
        // Stability uses its bright swatches for filled buttons even in light mode.
        var button = accent;
        var target = dark ? 0xFFFFFF : 0;
        while (Contrast(accent, paper) < 4.5 || Contrast(accent, soft) < 4.5 || Contrast(accent, background) < 4.5)
            accent = Mix(accent, target, .12);
        if (settings.AccentColor == "system") button = accent;
        var caption = Mix(background, accent, tint * (dark ? .10 : .13));
        var selected = Mix(paper, accent, tint * (dark ? .15 : .12));
        return new(dark, background, paper, ink, muted, line, soft, caption, selected,
            accent, button, Luminance(button) > .179 ? 0 : 0xFFFFFF, swatches);
    }

    public Dictionary<string, string> Css()
    {
        var colors = new Dictionary<string, int>
        {
            ["bg"] = Background, ["paper"] = Paper, ["soft"] = Soft, ["ink"] = Ink,
            ["muted"] = Muted, ["line"] = Line, ["brand"] = Accent, ["button"] = Button,
            ["button-ink"] = ButtonInk, ["selected"] = Selected
        };
        foreach (var (name, value) in Swatches) colors["swatch-" + name] = value;
        return colors.ToDictionary(pair => pair.Key, pair => $"#{pair.Value:X6}");
    }

    // Scale the distance from HSL lightness, preserving hue and lightness.
    private static int Saturate(int color, string intensity)
    {
        int r = color >> 16, g = (color >> 8) & 255, b = color & 255;
        int high = Math.Max(r, Math.Max(g, b)), low = Math.Min(r, Math.Min(g, b));
        if (high == low || intensity == "medium") return color;
        var mid = (high + low) / 2.0;
        var factor = intensity == "low" ? .5 : 1 + .55 * (Math.Min(mid, 255 - mid) / (high - mid) - 1);
        int Scale(int c) => (int)Math.Round(mid + (c - mid) * factor);
        return Scale(r) << 16 | Scale(g) << 8 | Scale(b);
    }

    private static int Mix(int from, int to, double amount)
    {
        int Channel(int shift) => (int)Math.Round(((from >> shift) & 255) * (1 - amount) + ((to >> shift) & 255) * amount);
        return Channel(16) << 16 | Channel(8) << 8 | Channel(0);
    }

    private static double Luminance(int rgb)
    {
        static double Linear(int c)
        {
            var n = (c & 255) / 255.0;
            return n <= .04045 ? n / 12.92 : Math.Pow((n + .055) / 1.055, 2.4);
        }
        return .2126 * Linear(rgb >> 16) + .7152 * Linear(rgb >> 8) + .0722 * Linear(rgb);
    }

    public static double Contrast(int a, int b)
    {
        var ratio = (Luminance(a) + .05) / (Luminance(b) + .05);
        return Math.Max(ratio, 1 / ratio);
    }
}
