using System.Windows.Threading;
using Velopack;
using Velopack.Sources;

namespace CompUsage.App.Services;

public sealed record UpdateStatus(string Phase, string? Version = null);

public sealed class AppUpdates : IDisposable
{
    private const string Repository = "https://github.com/attixray/computer-usage";
    private readonly UpdateManager manager;
    private readonly CancellationTokenSource shutdown = new();
    private readonly DispatcherTimer timer = new() { Interval = TimeSpan.FromSeconds(12) };
    public UpdateStatus Status { get; private set; }
    public event Action<UpdateStatus>? Changed;

    public AppUpdates(UpdateManager? manager = null)
    {
        this.manager = manager ?? new UpdateManager(new GithubSource(Repository, null, false));
        Status = new(this.manager.IsInstalled && !this.manager.IsPortable ? "idle" : "uninstalled");
        timer.Tick += (_, _) => _ = CheckAsync();
    }

    public void Start()
    {
        if (Status.Phase != "uninstalled") timer.Start();
    }

    private void Set(string phase, string? version = null)
    {
        if (shutdown.IsCancellationRequested) return;
        Status = new(phase, version);
        Changed?.Invoke(Status);
    }

    public async Task CheckAsync()
    {
        if (shutdown.IsCancellationRequested || Status.Phase is "uninstalled" or "checking" or "downloading" or "ready" or "restarting") return;
        timer.Interval = TimeSpan.FromHours(6);
        try
        {
            Set("checking");
            if (manager.UpdatePendingRestart is null)
            {
                var release = await manager.CheckForUpdatesAsync();
                if (shutdown.IsCancellationRequested) return;
                if (release is null) { Set("current"); return; }
                Set("downloading", release.TargetFullRelease.Version.ToString());
                await manager.DownloadUpdatesAsync(release, null, shutdown.Token);
            }
            if (shutdown.IsCancellationRequested) return;
            var pending = manager.UpdatePendingRestart ?? throw new InvalidDataException();
            timer.Stop();
            Set("ready", pending.Version.ToString());
        }
        catch (Exception)
        {
            if (shutdown.IsCancellationRequested) return;
            timer.Interval = TimeSpan.FromMinutes(30);
            Set("failed");
        }
    }

    // Only called on explicit restart, after the window has saved its state.
    public void Restart()
    {
        if (Status.Phase != "ready" || manager.UpdatePendingRestart is not { } pending)
            throw new InvalidOperationException("A frissítés még nem áll készen.");
        Set("restarting", Status.Version);
        try
        {
            MonitorInstallation.Stop();
            manager.WaitExitThenApplyUpdates(pending, restart: true);
        }
        catch
        {
            Set("ready", Status.Version);
            ActivityMonitor.Start();
            throw;
        }
    }

    public void Dispose()
    {
        timer.Stop();
        shutdown.Cancel();
        shutdown.Dispose();
    }
}
