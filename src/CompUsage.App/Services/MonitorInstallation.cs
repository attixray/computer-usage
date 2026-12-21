using Microsoft.Win32;

namespace CompUsage.App.Services;

public static class MonitorInstallation
{
    private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string Entry = "CompUsageActivity";
    private static string Command => $"\"{Environment.ProcessPath}\" --activity-monitor";

    public static void Install()
    {
        // Also hand over a running legacy or portable monitor to the newly installed executable.
        Stop();
        using var key = Registry.CurrentUser.CreateSubKey(RunKey, true);
        key.SetValue(Entry, Command, RegistryValueKind.String);
        ActivityMonitor.Start();
    }

    public static void Stop(string? testDirectory = null)
    {
        if (ActivityMonitor.Stop(testDirectory) != 0)
            throw new InvalidOperationException("Az aktivitásfigyelőt nem sikerült leállítani.");
    }

    public static void Uninstall()
    {
        using var key = Registry.CurrentUser.OpenSubKey(RunKey, true);
        Stop();
        if (key is not null && string.Equals(key.GetValue(Entry) as string, Command, StringComparison.OrdinalIgnoreCase))
            key.DeleteValue(Entry, false);
    }
}
