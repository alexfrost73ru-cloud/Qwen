using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using SemaDiagnostic.Agent;
using SemaDiagnostic.Agent.Collectors;
using Xunit;

namespace SemaDiagnostic.Agent.Tests;

public sealed class BatteryCollectorTests
{
    private sealed class FakeSource : IBatteryDataSource
    {
        private readonly Func<CancellationToken, Task<IReadOnlyList<BatteryRaw>>> _handler;
        public FakeSource(Func<CancellationToken, Task<IReadOnlyList<BatteryRaw>>> handler) => _handler = handler;
        public Task<IReadOnlyList<BatteryRaw>> ReadAsync(CancellationToken cancellationToken) => _handler(cancellationToken);
    }

    [Fact]
    public async Task Absent_WhenSourceReturnsEmpty()
    {
        var collector = new BatteryCollector(new FakeSource(_ => Task.FromResult<IReadOnlyList<BatteryRaw>>(Array.Empty<BatteryRaw>())));
        var result = await collector.CollectAsync();

        Assert.Equal(BatteryCollectionStatus.Absent, result.Status);
        Assert.Empty(result.Batteries);
        Assert.Contains(result.Warnings, w => w.Contains("не обнаружена"));
    }

    [Fact]
    public async Task Error_WhenSourceThrows()
    {
        var collector = new BatteryCollector(new FakeSource(_ => throw new InvalidOperationException("WMI down")));
        var result = await collector.CollectAsync();

        Assert.Equal(BatteryCollectionStatus.Error, result.Status);
        Assert.Empty(result.Batteries);
        Assert.Contains("InvalidOperationException", result.Warnings[0]);
    }

    [Fact]
    public async Task Timeout_WhenSourceDoesNotComplete()
    {
        var collector = new BatteryCollector(new FakeSource(async ct =>
        {
            await Task.Delay(TimeSpan.FromSeconds(10), ct);
            return Array.Empty<BatteryRaw>();
        }));

        var result = await collector.CollectAsync();

        Assert.Equal(BatteryCollectionStatus.Timeout, result.Status);
    }

    [Fact]
    public async Task ExternalCancellation_IsNotMarkedAsTimeout()
    {
        using var cts = new CancellationTokenSource();
        cts.Cancel();

        var collector = new BatteryCollector(new FakeSource(async ct =>
        {
            await Task.Delay(TimeSpan.FromSeconds(10), ct);
            return Array.Empty<BatteryRaw>();
        }));

        var result = await collector.CollectAsync(cts.Token);

        Assert.Equal(BatteryCollectionStatus.Cancelled, result.Status);
        Assert.NotEqual(BatteryCollectionStatus.Timeout, result.Status);
        Assert.Empty(result.Batteries);
    }

    [Fact]
    public async Task Ok_WhenSingleBattery()
    {
        var raw = new BatteryRaw(true, 5000, 3150, 612, "discharging", 11550, null, 12000, "M", "S", "LiP", Array.Empty<string>());
        var collector = new BatteryCollector(new FakeSource(_ => Task.FromResult<IReadOnlyList<BatteryRaw>>(new[] { raw })));

        var result = await collector.CollectAsync();

        Assert.Equal(BatteryCollectionStatus.Ok, result.Status);
        Assert.Single(result.Batteries);
        Assert.Equal(37.0, result.Batteries[0].WearPercent);
    }

    [Fact]
    public async Task MultipleBatteries_AllReturnedInOrder()
    {
        var a = new BatteryRaw(true, 5000, 3150, null, null, null, null, null, "A", "SA", null, Array.Empty<string>());
        var b = new BatteryRaw(true, 4000, 2000, null, null, null, null, null, "B", "SB", null, Array.Empty<string>());
        var collector = new BatteryCollector(new FakeSource(_ => Task.FromResult<IReadOnlyList<BatteryRaw>>(new[] { a, b })));

        var result = await collector.CollectAsync();

        Assert.Equal(BatteryCollectionStatus.Ok, result.Status);
        Assert.Equal(2, result.Batteries.Count);
        Assert.Equal("A", result.Batteries[0].Manufacturer);
        Assert.Equal("B", result.Batteries[1].Manufacturer);
    }

    [Fact]
    public async Task PartialFailure_NotesArePreservedAndAvailableDataKept()
    {
        // Имитируем частичный отказ WMI: дизайн-ёмкость есть, остальные классы недоступны.
        var raw = new BatteryRaw(
            Present: true,
            DesignCapacityMwh: 5000,
            FullChargeCapacityMwh: null,
            CycleCount: null,
            Status: null,
            VoltageMv: null,
            ChargeRateMw: null,
            DischargeRateMw: null,
            Manufacturer: "M",
            SerialNumber: null,
            Chemistry: null,
            Notes: new[]
            {
                "BatteryFullChargedCapacity недоступен: ManagementException.",
                "BatteryStatus недоступен: ManagementException."
            });

        var collector = new BatteryCollector(new FakeSource(_ => Task.FromResult<IReadOnlyList<BatteryRaw>>(new[] { raw })));

        var result = await collector.CollectAsync();

        Assert.Equal(BatteryCollectionStatus.Ok, result.Status);
        Assert.Single(result.Batteries);
        Assert.Equal(5000, result.Batteries[0].DesignCapacityMwh);
        Assert.Null(result.Batteries[0].FullChargeCapacityMwh);
        Assert.Null(result.Batteries[0].WearPercent);
        Assert.Equal(2, result.Warnings.Count);
        Assert.Contains(result.Warnings, w => w.Contains("BatteryFullChargedCapacity"));
        Assert.Contains(result.Warnings, w => w.Contains("BatteryStatus"));
    }
}