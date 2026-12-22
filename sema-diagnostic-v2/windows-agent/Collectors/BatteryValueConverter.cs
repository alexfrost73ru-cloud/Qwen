using System;
using System.Collections.Generic;
using System.Linq;

namespace SemaDiagnostic.Agent.Collectors;

public static class BatteryValueConverter
{
    public static BatteryInfo ToInfo(BatteryRaw raw)
    {
        if (!raw.Present)
            return new BatteryInfo(false, null, null, null, null, null, null, null, null, null, null, null);

        double? wear = null;
        if (raw.DesignCapacityMwh is > 0 && raw.FullChargeCapacityMwh is not null)
        {
            wear = Math.Round(
                (1.0 - raw.FullChargeCapacityMwh.Value / raw.DesignCapacityMwh.Value) * 100.0,
                1);
        }

        return new BatteryInfo(
            Present: true,
            DesignCapacityMwh: raw.DesignCapacityMwh,
            FullChargeCapacityMwh: raw.FullChargeCapacityMwh,
            WearPercent: wear,
            CycleCount: raw.CycleCount,
            Status: raw.Status,
            VoltageV: raw.VoltageMv is null ? null : Math.Round(raw.VoltageMv.Value / 1000.0, 3),
            ChargeRateW: raw.ChargeRateMw is null ? null : Math.Round(raw.ChargeRateMw.Value / 1000.0, 3),
            DischargeRateW: raw.DischargeRateMw is null ? null : Math.Round(raw.DischargeRateMw.Value / 1000.0, 3),
            Manufacturer: raw.Manufacturer,
            SerialNumber: raw.SerialNumber,
            Chemistry: raw.Chemistry);
    }

    public static BatteryRaw NormalizeForCapabilities(BatteryRaw raw, bool unitsKnown, bool relativeUnits)
    {
        if (!unitsKnown)
        {
            return raw with
            {
                DesignCapacityMwh = null,
                FullChargeCapacityMwh = null,
                ChargeRateMw = null,
                DischargeRateMw = null,
                Notes = raw.Notes
                    .Concat(new[] { "Capabilities не получен: единицы ёмкости и скорости нельзя подтвердить, значения не публикуются." })
                    .ToArray()
            };
        }

        if (relativeUnits)
        {
            return raw with
            {
                DesignCapacityMwh = null,
                FullChargeCapacityMwh = null,
                ChargeRateMw = null,
                DischargeRateMw = null,
                Notes = raw.Notes
                    .Concat(new[] { "Драйвер сообщает BATTERY_CAPACITY_RELATIVE: единицы ёмкости и скорости относительные, поэтому значения mWh/mW не публикуются." })
                    .ToArray()
            };
        }

        return raw;
    }

    public static IReadOnlyList<Metric> ToMetrics(IReadOnlyList<BatteryInfo> batteries, DateTimeOffset observedAt)
    {
        var metrics = new List<Metric>();
        var timestamp = observedAt.ToString("O");

        for (int i = 0; i < batteries.Count; i++)
        {
            var battery = batteries[i];
            if (!battery.Present) continue;

            var prefix = $"battery.{i}";

            void Add(string field, string label, double? value, string unit)
            {
                if (value is null) return;
                metrics.Add(new Metric(
                    Id: $"{prefix}.{field}",
                    Label: label,
                    Value: Math.Round(value.Value, 2),
                    Unit: unit,
                    Source: "WMI root\\wmi",
                    Origin: "LIVE",
                    ObservedAt: timestamp));
            }

            Add("design-capacity", "Батарея: паспортная ёмкость", battery.DesignCapacityMwh, "mWh");
            Add("full-charge-capacity", "Батарея: полная ёмкость", battery.FullChargeCapacityMwh, "mWh");
            Add("wear-percent", "Батарея: износ", battery.WearPercent, "%");
            Add("cycle-count", "Батарея: циклы", battery.CycleCount, "цикл.");
            Add("voltage", "Батарея: напряжение", battery.VoltageV, "V");
            Add("charge-rate", "Батарея: мощность заряда", battery.ChargeRateW, "W");
            Add("discharge-rate", "Батарея: мощность разряда", battery.DischargeRateW, "W");
        }

        return metrics;
    }
}
