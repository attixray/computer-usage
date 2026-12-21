using System.Windows;
using CompUsage.App.Services;
using Velopack;

namespace CompUsage.App;

public static class Program
{
    [STAThread]
    public static int Main(string[] args)
    {
        if (args is ["--activity-monitor"]) return Background(() => ActivityMonitor.Run());
        if (args is ["--stop-activity-monitor"]) return Background(() => ActivityMonitor.Stop());
        if (args is ["--activity-monitor-check", var directory]) return Background(() => ActivityMonitor.Run(directory));
        if (args is ["--verify-activity-monitor"])
        {
            try { return ActivityMonitor.Verify(); }
            catch { return 7; }
        }
        if (args is ["--verify-broker"])
        {
            try
            {
                using var broker = new SecurityBroker();
                broker.RequestAsync("ping", verifyConnection: true).GetAwaiter().GetResult();
                return 0;
            }
            catch { return 4; }
        }
        if (args is ["--verify-install"])
        {
            try
            {
                _ = Microsoft.Web.WebView2.Core.CoreWebView2Environment.GetAvailableBrowserVersionString();
                return new[] { "index.html", "app.js", "app.css", "desktop.css", "i18n.js", "vendor/lucide.min.js", "assets/app-icon.png" }
                    .All(file => File.Exists(Path.Combine(AppContext.BaseDirectory, "Ui", file))) ? 0 : 2;
            }
            catch { return 3; }
        }
        if (args.Length == 3 && args[0] == "--broker" && int.TryParse(args[2], out var parent))
        {
            try { SecurityBroker.RunAsync(args[1], parent).GetAwaiter().GetResult(); return 0; }
            catch { return 1; }
        }
        // Helper processes never check for updates or try to activate the main window.
        VelopackApp.Build()
            .SetAutoApplyOnStartup(false)
            .OnAfterInstallFastCallback(_ => MonitorInstallation.Install())
            .OnBeforeUpdateFastCallback(_ => MonitorInstallation.Stop())
            .OnAfterUpdateFastCallback(_ => MonitorInstallation.Install())
            .OnBeforeUninstallFastCallback(_ => MonitorInstallation.Uninstall())
            .Run();
        using var instance = new SingleInstance();
        if (!instance.IsPrimary) { instance.RequestActivation(); return 0; }
        try
        {
            // An optional collector failure must not prevent opening Settings to repair or disable it.
            try { ActivityMonitor.Start(); }
            catch (Exception ex) when (ex is System.IO.IOException or UnauthorizedAccessException or System.Text.Json.JsonException or System.ComponentModel.Win32Exception) { }
            var app = new Application { ShutdownMode = ShutdownMode.OnMainWindowClose };
            var window = new MainWindow();
            window.SourceInitialized += (_, _) => instance.Listen(() =>
            {
                if (!app.Dispatcher.HasShutdownStarted)
                    app.Dispatcher.BeginInvoke(() => { if (window.IsLoaded) SingleInstance.BringToFront(window); });
            });
            return app.Run(window);
        }
        catch (Exception ex) { MessageBox.Show(ex.Message, "CompUsage", MessageBoxButton.OK, MessageBoxImage.Error); return 1; }
    }

    private static int Background(Func<int> command)
    {
        try { return command(); }
        catch { return 6; }
    }
}
