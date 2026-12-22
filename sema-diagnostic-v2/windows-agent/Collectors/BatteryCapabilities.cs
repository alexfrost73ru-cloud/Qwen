namespace SemaDiagnostic.Agent.Collectors;

public static class BatteryCapabilities
{
    public const uint CapacityRelativeFlag = 0x40000000u;

    public static bool UnitsKnown(double? capabilities) =>
        capabilities is double value &&
        double.IsFinite(value) &&
        value >= 0 &&
        value <= uint.MaxValue &&
        value == Math.Truncate(value);

    public static bool IsRelative(double? capabilities)
    {
        if (!UnitsKnown(capabilities)) return false;
        return ((uint)capabilities!.Value & CapacityRelativeFlag) != 0;
    }
}
