using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using Microsoft.Win32;
using CompUsage.Core;

namespace CompUsage.App.Services;

public sealed class WindowTheme : IDisposable
{
    private readonly Window window;
    private AppSettings settings;
    public Appearance Palette { get; private set; }
    public event Action? Changed;
    public WindowTheme(Window window, AppSettings settings)
    {
        this.window = window; this.settings = settings;
        Palette = Appearance.Current(settings);
        window.SourceInitialized += SourceInitialized;
        SystemEvents.UserPreferenceChanged += PreferenceChanged;
    }
    public void Set(AppSettings value)
    {
        value.ValidateAppearance();
        settings = value;
        Apply();
    }
    private void SourceInitialized(object? sender, EventArgs e) => Apply();
    private void PreferenceChanged(object sender, UserPreferenceChangedEventArgs e)
    {
        if (!window.Dispatcher.HasShutdownStarted) window.Dispatcher.BeginInvoke(Apply);
    }
    private void Apply()
    {
        var handle = new WindowInteropHelper(window).Handle;
        if (handle == IntPtr.Zero) return;
        Palette = Appearance.Current(settings);
        ApplyTo(handle, Palette, SystemParameters.HighContrast);
        Changed?.Invoke();
    }
    public static int ApplyTo(IntPtr handle, bool dark, bool highContrast = false) =>
        ApplyTo(handle, Appearance.Create(new(), dark, 0), highContrast);

    private static int ApplyTo(IntPtr handle, Appearance palette, bool highContrast)
    {
        // Keep the native caption, resize behavior, Snap Layouts and accessibility intact.
        var immersive = palette.Dark && !highContrast ? 1 : 0;
        var result = DwmSetWindowAttribute(handle, 20, ref immersive, sizeof(int));
        if (!OperatingSystem.IsWindowsVersionAtLeast(10, 0, 22000)) return result;
        var caption = highContrast ? -1 : Color(palette.Caption);
        var text = highContrast ? -1 : Color(palette.Ink);
        var border = highContrast ? -1 : Color(palette.Line);
        var captionResult = DwmSetWindowAttribute(handle, 35, ref caption, sizeof(int));
        var textResult = DwmSetWindowAttribute(handle, 36, ref text, sizeof(int));
        var borderResult = DwmSetWindowAttribute(handle, 34, ref border, sizeof(int));
        return result != 0 ? result : captionResult != 0 ? captionResult : textResult != 0 ? textResult : borderResult;
    }
    private static int Color(int rgb) => (rgb & 0xff) << 16 | rgb & 0xff00 | rgb >> 16 & 0xff;
    public void Dispose()
    {
        window.SourceInitialized -= SourceInitialized;
        SystemEvents.UserPreferenceChanged -= PreferenceChanged;
    }
    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr window, int attribute, ref int value, int size);
}
