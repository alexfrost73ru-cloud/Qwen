using System;
using SemaDiagnostic.Agent;
using SemaDiagnostic.Agent.Collectors;
using Xunit;

namespace SemaDiagnostic.Agent.Tests;

public sealed class BatteryValueConverterTests
{
    [Fact]
    public void WearPercent_WhenFullIsBelowDesign_IsPositive()
    {
        var raw = new BatteryRaw(true, 5000, 3150, 612, "discharging", 11550, null, 12000, "M", "S", "LiP", Array.Empty<string>());
        var info = BatteryValueConverter.ToInfo(raw);

        Assert.Equal(37.0, info.WearPercent);
        Assert.Equal(11.55, info.VoltageV);
        Assert.Equal(12.0, info.DischargeRateW);
    }

    [Fact]
    public void WearPercent_WhenFullExceedsDesign_IsNegativeNotClamped()
    {
        var raw = new BatteryRaw(true, 5000, 5200, null, null, null, null, null, null, null, null, Array.Empty<string>());
        var info = BatteryValueConverter.ToInfo(raw);

        Assert.True(info.WearPercent < 0);
    }

    [Fact]
    public void WearPercent_WhenDesignIsZero_IsNull()
    {
        var raw = new BatteryRaw(true, 0, 3150, null, null, null, null, null, null, null, null, Array.Empty<string>());
        var info = BatteryValueConverter.ToInfo(raw);

        Assert.Null(info.WearPercent);
    }

    [Fact]
    public void Metrics_UseExplicitUnitsAndPowerNotCurrent()
    {
        var batteries = new[]
        {
            new BatteryInfo(true, 5000, 3150, 37, 612, "discharging", 11.55, 8, 12, "M", "S", "LiP")
        };

        var metrics = BatteryValueConverter.ToMetrics(batteries, DateTimeOffset.UtcNow);

        Assert.Contains(metrics, m => m.Id == "battery.0.design-capacity" && m.Unit == "mWh");
        Assert.Contains(metrics, m => m.Id == "battery.0.voltage" && m.Unit == "V");
        Assert.Contains(metrics, m => m.Id == "battery.0.charge-rate" && m.Unit == "W" && m.Label.Contains("мощность"));
        Assert.Contains(metrics, m => m.Id == "battery.0.discharge-rate" && m.Unit == "W" && m.Label.Contains("мощность"));
    }
}