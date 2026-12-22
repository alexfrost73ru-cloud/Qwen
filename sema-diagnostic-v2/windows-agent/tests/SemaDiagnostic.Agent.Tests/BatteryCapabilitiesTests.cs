using SemaDiagnostic.Agent.Collectors;
using Xunit;

namespace SemaDiagnostic.Agent.Tests;

public sealed class BatteryCapabilitiesTests
{
    [Fact]
    public void UnitsKnown_WhenCapabilitiesIsNull_IsFalse()
    {
        Assert.False(BatteryCapabilities.UnitsKnown(null));
    }

    [Fact]
    public void UnitsKnown_WhenCapabilitiesIsPresent_IsTrue()
    {
        Assert.True(BatteryCapabilities.UnitsKnown(0));
        Assert.True(BatteryCapabilities.UnitsKnown(0x40000000));
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(4294967296d)]
    [InlineData(1.5)]
    [InlineData(double.NaN)]
    [InlineData(double.PositiveInfinity)]
    public void UnitsKnown_WhenCapabilitiesIsInvalid_IsFalse(double value)
    {
        Assert.False(BatteryCapabilities.UnitsKnown(value));
    }

    [Fact]
    public void IsRelative_WhenFlagIsSet_IsTrue()
    {
        Assert.True(BatteryCapabilities.IsRelative(0x40000000));
        Assert.True(BatteryCapabilities.IsRelative(0xC0000000));
    }

    [Fact]
    public void IsRelative_WhenFlagIsNotSet_IsFalse()
    {
        Assert.False(BatteryCapabilities.IsRelative(0));
        Assert.False(BatteryCapabilities.IsRelative(0x00000001));
        Assert.False(BatteryCapabilities.IsRelative(null));
    }

    [Fact]
    public void IsRelative_WhenValueOutOfRange_IsFalse()
    {
        Assert.False(BatteryCapabilities.IsRelative(-1));
        Assert.False(BatteryCapabilities.IsRelative((double)uint.MaxValue + 1));
    }
}
