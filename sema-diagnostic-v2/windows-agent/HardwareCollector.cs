using System.Management;
using LibreHardwareMonitor.Hardware;

namespace SemaDiagnostic.Agent;

public sealed class HardwareCollector : IDisposable
{
    private readonly Computer _computer;
    private readonly object _sync = new();

    public HardwareCollector()
    {
        _computer = new Computer
        {
            IsCpuEnabled = true,
            IsGpuEnabled = true,
            IsMemoryEnabled = true,
            IsMotherboardEnabled = true,
            IsControllerEnabled = true,
            IsStorageEnabled = true,
            IsNetworkEnabled = false
        };
        _computer.Open();
    }

    public SystemSnapshot Collect()
    {
        lock (_sync)
        {
            var now = DateTimeOffset.UtcNow;
            var metrics = new List<Metric>();
            var notes = new List<string>
            {
                "Сбор выполняется в режиме READ-ONLY. Изменения конфигурации и управление питанием не выполняются.",
                "Наличие и полнота датчиков зависят от модели оборудования, драйверов и прав Windows.",
                "Пороговые значения не назначаются универсально: их необходимо сверять со спецификацией конкретного компонента."
            };

            foreach (var hardware in _computer.Hardware)
                CollectHardware(hardware, metrics, notes, now);

            var (manufacturer, model) = ReadComputerIdentity(notes);
            var snapshot = new SystemSnapshot(
                Origin: "LIVE",
                CollectedAt: now.ToString("O"),
                Device: new DeviceInfo(manufacturer, model, Environment.OSVersion.VersionString),
                Metrics: metrics,
                Notes: notes);

            return snapshot;
        }
    }

    private static void CollectHardware(
        IHardware hardware,
        List<Metric> metrics,
        List<string> notes,
        DateTimeOffset observedAt)
    {
        try
        {
            hardware.Update();
            foreach (var sensor in hardware.Sensors)
            {
                if (sensor.Value is not float value || !float.IsFinite(value))
                    continue;

                var unit = UnitFor(sensor.SensorType);
                if (unit is null)
                    continue;

                var identifier = $"{hardware.Identifier}/{sensor.Identifier}";
                var isComputeHardware = hardware.HardwareType.ToString() is "Cpu" or "Gpu";
                metrics.Add(new Metric(
                    Id: Slug(identifier),
                    Label: $"{hardware.Name}: {sensor.Name}",
                    Value: Math.Round(value, 2),
                    Unit: unit,
                    Source: "LibreHardwareMonitor",
                    Origin: "LIVE",
                    ObservedAt: observedAt.ToString("O"),
                    WarningAbove: sensor.SensorType == SensorType.Temperature && isComputeHardware ? 85d : sensor.SensorType == SensorType.Load && isComputeHardware ? 95d : null,
                    CriticalAbove: sensor.SensorType == SensorType.Temperature && isComputeHardware ? 95d : sensor.SensorType == SensorType.Load && isComputeHardware ? 99d : null));
            }

            foreach (var subHardware in hardware.SubHardware)
                CollectHardware(subHardware, metrics, notes, observedAt);
        }
        catch (Exception exception)
        {
            notes.Add($"Не удалось прочитать датчики {hardware.Name}: {exception.GetType().Name}.");
        }
    }

    private static string? UnitFor(SensorType type) => type switch
    {
        SensorType.Temperature => "°C",
        SensorType.Load => "%",
        SensorType.Clock => "MHz",
        SensorType.Power => "W",
        SensorType.Voltage => "V",
        SensorType.Fan => "RPM",
        SensorType.Data => "GB",
        SensorType.SmallData => "MB",
        _ => null
    };

    private static string Slug(string value)
    {
        var chars = value.ToLowerInvariant()
            .Select(character => char.IsLetterOrDigit(character) ? character : '-')
            .ToArray();
        return string.Join('-', new string(chars).Split('-', StringSplitOptions.RemoveEmptyEntries));
    }

    private static (string Manufacturer, string Model) ReadComputerIdentity(List<string> notes)
    {
        try
        {
            using var searcher = new ManagementObjectSearcher(
                "SELECT Manufacturer, Model FROM Win32_ComputerSystem");
            using var results = searcher.Get();
            foreach (ManagementObject item in results)
            {
                using (item)
                {
                    var manufacturer = item["Manufacturer"]?.ToString();
                    var model = item["Model"]?.ToString();
                    return (
                        string.IsNullOrWhiteSpace(manufacturer) ? "Unknown" : manufacturer,
                        string.IsNullOrWhiteSpace(model) ? "Unknown" : model);
                }
            }
        }
        catch (Exception exception)
        {
            notes.Add($"Не удалось получить модель ПК через WMI: {exception.GetType().Name}.");
        }

        return ("Unknown", "Unknown");
    }

    public void Dispose()
    {
        _computer.Close();
    }
}
