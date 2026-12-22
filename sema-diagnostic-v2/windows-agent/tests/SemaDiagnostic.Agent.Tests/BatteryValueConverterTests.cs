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

    [Fact]
    public void NormalizeForCapabilities_WhenRelative_ZeroesCapacityAndRatesButKeepsVoltage()
    {
        var raw = new BatteryRaw(true, 5000, 3150, 612, "discharging", 11550, 8000, 12000, "M", "S", "LiP", Array.Empty<string>());

        var normalized = BatteryValueConverter.NormalizeForCapabilities(raw, unitsKnown: true, relativeUnits: true);

        Assert.Null(normalized.DesignCapacityMwh);
        Assert.Null(normalized.FullChargeCapacityMwh);
        Assert.Null(normalized.ChargeRateMw);
        Assert.Null(normalized.DischargeRateMw);
        Assert.Equal(11550, normalized.VoltageMv);
        Assert.Contains(normalized.Notes, n => n.Contains("BATTERY_CAPACITY_RELATIVE"));
    }

    [Fact]
    public void NormalizeForCapabilities_WhenUnitsUnknown_ZeroesCapacityAndRatesButKeepsVoltage()
    {
        var raw = new BatteryRaw(true, 5000, 3150, 612, "discharging", 11550, 8000, 12000, "M", "S", "LiP", Array.Empty<string>());

        var normalized = BatteryValueConverter.NormalizeForCapabilities(raw, unitsKnown: false, relativeUnits: false);

        Assert.Null(normalized.DesignCapacityMwh);
        Assert.Null(normalized.FullChargeCapacityMwh);
        Assert.Null(normalized.ChargeRateMw);
        Assert.Null(normalized.DischargeRateMw);
        Assert.Equal(11550, normalized.VoltageMv);
        Assert.Contains(normalized.Notes, n => n.Contains("Capabilities не получен"));
    }

    [Fact]
    public void NormalizeForCapabilities_WhenUnitsKnownAndNotRelative_KeepsValues()
    {
        var raw = new BatteryRaw(true, 5000, 3150, 612, "discharging", 11550, 8000, 12000, "M", "S", "LiP", Array.Empty<string>());

        var normalized = BatteryValueConverter.NormalizeForCapabilities(raw, unitsKnown: true, relativeUnits: false);

        Assert.Equal(5000, normalized.DesignCapacityMwh);
        Assert.Equal(3150, normalized.FullChargeCapacityMwh);
        Assert.Equal(8000, normalized.ChargeRateMw);
        Assert.Equal(12000, normalized.DischargeRateMw);
        Assert.Equal(11550, normalized.VoltageMv);
        Assert.Empty(normalized.Notes);
    }
}
