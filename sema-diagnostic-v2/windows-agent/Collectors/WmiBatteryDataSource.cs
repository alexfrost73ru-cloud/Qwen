using System;
using System.Collections.Generic;
using System.Management;
using System.Threading;
using System.Threading.Tasks;

namespace SemaDiagnostic.Agent.Collectors;

public sealed class WmiBatteryDataSource : IBatteryDataSource
{
    private const string Namespace = @"root\WMI";

    public Task<IReadOnlyList<BatteryRaw>> ReadAsync(CancellationToken cancellationToken)
    {
        return Task.Run(() =>
        {
            cancellationToken.ThrowIfCancellationRequested();

            var staticData = ReadStaticData(cancellationToken);

            if (staticData.Count == 0)
                return (IReadOnlyList<BatteryRaw>)new List<BatteryRaw>();

            var sharedNotes = new List<string>();

            var fullMap = TryReadFullChargedCapacity(cancellationToken, sharedNotes);
            var statusMap = TryReadStatus(cancellationToken, sharedNotes);
            var cycleMap = TryReadCycleCount(cancellationToken, sharedNotes);

            var results = new List<BatteryRaw>(staticData.Count);

            foreach (var entry in staticData)
            {
                cancellationToken.ThrowIfCancellationRequested();

                fullMap.TryGetValue(entry.InstanceName, out var full);
                statusMap.TryGetValue(entry.InstanceName, out var status);
                cycleMap.TryGetValue(entry.InstanceName, out var cycles);

                var notes = new List<string>(sharedNotes);
                notes.AddRange(entry.Notes);

                var raw = new BatteryRaw(
                    Present: true,
                    DesignCapacityMwh: entry.DesignCapacity,
                    FullChargeCapacityMwh: full,
                    CycleCount: cycles,
                    Status: status?.Status,
                    VoltageMv: status?.VoltageMv,
                    ChargeRateMw: status?.ChargeRateMw,
                    DischargeRateMw: status?.DischargeRateMw,
                    Manufacturer: entry.Manufacturer,
                    SerialNumber: entry.SerialNumber,
                    Chemistry: entry.Chemistry,
                    Notes: notes);

                raw = BatteryValueConverter.NormalizeForCapabilities(
                    raw,
                    unitsKnown: entry.UnitsKnown,
                    relativeUnits: entry.RelativeUnits);

                results.Add(raw);
            }

            return (IReadOnlyList<BatteryRaw>)results;
        }, cancellationToken);
    }

    private static List<StaticEntry> ReadStaticData(CancellationToken cancellationToken)
    {
        var list = new List<StaticEntry>();
        using var searcher = new ManagementObjectSearcher(
            Namespace,
            "SELECT InstanceName, Capabilities, DesignedCapacity, ManufactureName, SerialNumber, Chemistry FROM BatteryStaticData");

        foreach (ManagementObject item in searcher.Get())
        {
            using (item)
            {
                cancellationToken.ThrowIfCancellationRequested();

                var notes = new List<string>();
                var capabilities = ToDouble(item["Capabilities"]);
                var unitsKnown = BatteryCapabilities.UnitsKnown(capabilities);
                var relativeUnits = BatteryCapabilities.IsRelative(capabilities);

                var design = ToDouble(item["DesignedCapacity"]);
                if (design is <= 0)
                {
                    design = null;
                    notes.Add("DesignedCapacity отсутствует или равно 0 — значение не используется.");
                }

                list.Add(new StaticEntry(
                    InstanceName: item["InstanceName"]?.ToString() ?? string.Empty,
                    RelativeUnits: relativeUnits,
                    UnitsKnown: unitsKnown,
                    DesignCapacity: design,
                    Manufacturer: item["ManufactureName"]?.ToString(),
                    SerialNumber: item["SerialNumber"]?.ToString(),
                    Chemistry: item["Chemistry"]?.ToString(),
                    Notes: notes));
            }
        }

        return list;
    }

    private static Dictionary<string, double?> TryReadFullChargedCapacity(
        CancellationToken cancellationToken,
        List<string> notes)
    {
        var map = new Dictionary<string, double?>(StringComparer.OrdinalIgnoreCase);
        try
        {
            using var searcher = new ManagementObjectSearcher(
                Namespace,
                "SELECT InstanceName, FullChargedCapacity FROM BatteryFullChargedCapacity");

            foreach (ManagementObject item in searcher.Get())
            {
                using (item)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    var instance = item["InstanceName"]?.ToString();
                    if (string.IsNullOrEmpty(instance)) continue;
                    var value = ToDouble(item["FullChargedCapacity"]);
                    map[instance] = value is > 0 ? value : null;
                }
            }
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception exception)
        {
            notes.Add($"BatteryFullChargedCapacity недоступен: {exception.GetType().Name}. Полная ёмкость не определена.");
        }

        return map;
    }

    private static Dictionary<string, StatusEntry> TryReadStatus(
        CancellationToken cancellationToken,
        List<string> notes)
    {
        var map = new Dictionary<string, StatusEntry>(StringComparer.OrdinalIgnoreCase);
        try
        {
            using var searcher = new ManagementObjectSearcher(
                Namespace,
                "SELECT InstanceName, Charging, Discharging, PowerOnline, Voltage, ChargeRate, DischargeRate FROM BatteryStatus");

            foreach (ManagementObject item in searcher.Get())
            {
                using (item)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    var instance = item["InstanceName"]?.ToString();
                    if (string.IsNullOrEmpty(instance)) continue;

                    var charging = ToBool(item["Charging"]);
                    var discharging = ToBool(item["Discharging"]);
                    var online = ToBool(item["PowerOnline"]);

                    var status = charging ? "charging"
                        : discharging ? "discharging"
                        : online ? "ac"
                        : "unknown";

                    map[instance] = new StatusEntry(
                        Status: status,
                        VoltageMv: ToDouble(item["Voltage"]),
                        ChargeRateMw: ToDouble(item["ChargeRate"]),
                        DischargeRateMw: ToDouble(item["DischargeRate"]));
                }
            }
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception exception)
        {
            notes.Add($"BatteryStatus недоступен: {exception.GetType().Name}. Статус, напряжение и мощность не определены.");
        }

        return map;
    }

    private static Dictionary<string, int?> TryReadCycleCount(
        CancellationToken cancellationToken,
        List<string> notes)
    {
        var map = new Dictionary<string, int?>(StringComparer.OrdinalIgnoreCase);
        try
        {
            using var searcher = new ManagementObjectSearcher(
                Namespace,
                "SELECT InstanceName, CycleCount FROM BatteryCycleCount");

            foreach (ManagementObject item in searcher.Get())
            {
                using (item)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    var instance = item["InstanceName"]?.ToString();
                    if (string.IsNullOrEmpty(instance)) continue;
                    var value = ToInt(item["CycleCount"]);
                    map[instance] = value is > 0 ? value : null;
                }
            }
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception exception)
        {
            notes.Add($"BatteryCycleCount недоступен: {exception.GetType().Name}. Счётчик циклов не определён.");
        }

        return map;
    }

    private static double? ToDouble(object? value)
    {
        if (value is null) return null;
        try { return Convert.ToDouble(value); }
        catch { return null; }
    }

    private static int? ToInt(object? value)
    {
        if (value is null) return null;
        try
        {
            var d = Convert.ToDouble(value);
            if (d < int.MinValue || d > int.MaxValue) return null;
            return (int)d;
        }
        catch { return null; }
    }

    private static bool ToBool(object? value) =>
        value is not null && Convert.ToBoolean(value);

    private sealed record StaticEntry(
        string InstanceName,
        bool RelativeUnits,
        bool UnitsKnown,
        double? DesignCapacity,
        string? Manufacturer,
        string? SerialNumber,
        string? Chemistry,
        IReadOnlyList<string> Notes);

    private sealed record StatusEntry(
        string? Status,
        double? VoltageMv,
        double? ChargeRateMw,
        double? DischargeRateMw);
}
