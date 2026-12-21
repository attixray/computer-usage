using System.IO;
using CompUsage.App.Services;
using Velopack;
using Velopack.Locators;

internal static class UpdatePackageChecks
{
    // Test against the actual Windows package without running Setup, changing HKCU or restarting this machine.
    public static async Task Verify(string source, string version)
    {
        var temp = Directory.CreateTempSubdirectory("CompUsage-update-");
        try
        {
            AppUpdates Create(string installed) => new(new UpdateManager(source, locator:
                new TestVelopackLocator("CompUsage.Desktop", installed, temp.FullName)));
            using var updates = Create("1.2.11");
            var phases = new List<string>();
            updates.Changed += status => phases.Add(status.Phase);
            await updates.CheckAsync();
            if (updates.Status != new UpdateStatus("ready", version) || !phases.SequenceEqual(["checking", "downloading", "ready"]))
                throw new Exception($"Update was not staged. {updates.Status} / {string.Join(", ", phases)}");
            using var reopened = Create("1.2.11");
            reopened.Changed += status => phases.Add(status.Phase);
            await reopened.CheckAsync();
            if (reopened.Status != updates.Status || phases.Count(p => p == "downloading") != 1) throw new Exception("Staged update was lost.");
            using var current = Create(version);
            await current.CheckAsync();
            if (current.Status.Phase != "current") throw new Exception("Offered an update to the same version.");
            Console.WriteLine($"PASS Velopack staged {version}, preserved it across launches and skipped an up-to-date install.");
        }
        finally { temp.Delete(true); }
    }
}
