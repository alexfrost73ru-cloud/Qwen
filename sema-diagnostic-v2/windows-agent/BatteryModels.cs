namespace SemaDiagnostic.Agent;

/// <summary>Результат сбора батареи. Отличает отсутствие батареи, тайм-аут, внешнюю отмену и ошибку.</summary>
public enum BatteryCollectionStatus
{
    Ok,
    Absent,
    Timeout,
    Cancelled,
    Error
}

/// <summary>Сырые значения WMI в их родных единицах (mWh, mV, mW).</summary>
public sealed record BatteryRaw(
    bool Present,
    double? DesignCapacityMwh,
    double? FullChargeCapacityMwh,
    int? CycleCount,
    string? Status,
    double? VoltageMv,
    double? ChargeRateMw,
    double? DischargeRateMw,
    string? Manufacturer,
    string? SerialNumber,
    string? Chemistry,
    IReadOnlyList<string> Notes
);

/// <summary>Нормализованные данные батареи для snapshot.</summary>
public sealed record BatteryInfo(
    bool Present,
    double? DesignCapacityMwh,
    double? FullChargeCapacityMwh,
    double? WearPercent,
    int? CycleCount,
    string? Status,
    double? VoltageV,
    double? ChargeRateW,
    double? DischargeRateW,
    string? Manufacturer,
    string? SerialNumber,
    string? Chemistry
);

/// <summary>Результат коллектора: все батареи + общие предупреждения.</summary>
public sealed record BatteryCollectionResult(
    IReadOnlyList<BatteryInfo> Batteries,
    BatteryCollectionStatus Status,
    IReadOnlyList<string> Warnings
);