using System.Diagnostics;
using SemaDiagnostic.Agent;
using SemaDiagnostic.Agent.Collectors;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseContentRoot(AppContext.BaseDirectory);
builder.WebHost.UseWebRoot(Path.Combine(AppContext.BaseDirectory, "wwwroot"));
builder.WebHost.UseUrls("http://127.0.0.1:8765");

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? new[] { "http://localhost:5173", "http://127.0.0.1:5173" };

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.WithOrigins(allowedOrigins)
              .WithMethods("GET")
              .WithHeaders("Accept"));
});

builder.Services.AddSingleton<HardwareCollector>();
builder.Services.AddSingleton<IBatteryDataSource, WmiBatteryDataSource>();
builder.Services.AddSingleton<BatteryCollector>();

var app = builder.Build();
app.UseCors();
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/health", () => Results.Ok(new AgentHealth(
    Status: "ok",
    ApiVersion: 1,
    AgentVersion: "0.1.0",
    Platform: "windows")));

app.MapGet("/snapshot", async (
    HardwareCollector collector,
    BatteryCollector battery,
    CancellationToken cancellationToken) =>
{
    try
    {
        var snapshot = collector.Collect();
        var batteryResult = await battery.CollectAsync(cancellationToken).ConfigureAwait(false);

        // BatteryCollectionResult.Warnings не зависят от статуса: Absent/Timeout/Error
        // тоже дают пояснение в notes. Всегда возвращаем 200 — частичный снимок
        // с явными оговорками безопаснее, чем 503, скрывающий доступные данные.
        var notes = snapshot.Notes
            .Concat(batteryResult.Warnings)
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .ToArray();

        var metrics = snapshot.Metrics
            .Concat(BatteryValueConverter.ToMetrics(
                batteryResult.Batteries,
                DateTimeOffset.Parse(snapshot.CollectedAt)))
            .ToArray();

        snapshot = snapshot with
        {
            Metrics = metrics,
            Notes = notes,
            Batteries = batteryResult.Batteries
        };

        return Results.Ok(new AgentSnapshotResponse(1, snapshot));
    }
    catch (Exception exception)
    {
        app.Logger.LogError(exception, "Hardware snapshot collection failed");
        return Results.Problem(
            title: "Hardware collection failed",
            detail: "The agent could not collect a complete hardware snapshot.",
            statusCode: StatusCodes.Status503ServiceUnavailable);
    }
});

app.MapFallbackToFile("index.html");
app.Lifetime.ApplicationStarted.Register(() =>
{
    try { Process.Start(new ProcessStartInfo("http://127.0.0.1:8765") { UseShellExecute = true }); } catch { }
});

app.Run();

public sealed record AgentHealth(string Status, int ApiVersion, string AgentVersion, string Platform);
public sealed record AgentSnapshotResponse(int ApiVersion, SystemSnapshot Snapshot);

public sealed record SystemSnapshot(
    string Origin,
    string CollectedAt,
    DeviceInfo Device,
    IReadOnlyList<Metric> Metrics,
    IReadOnlyList<string> Notes,
    IReadOnlyList<BatteryInfo>? Batteries = null);

public sealed record DeviceInfo(string Manufacturer, string Model, string Os);

public sealed record Metric(
    string Id,
    string Label,
    double Value,
    string Unit,
    string Source,
    string Origin,
    string ObservedAt,
    double? WarningAbove = null,
    double? CriticalAbove = null,
    double? WarningBelow = null,
    double? CriticalBelow = null);
