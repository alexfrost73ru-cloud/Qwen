using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace SemaDiagnostic.Agent.Collectors;

public sealed class BatteryCollector
{
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(5);
    private readonly IBatteryDataSource _source;

    public BatteryCollector(IBatteryDataSource source)
    {
        _source = source;
    }

    public async Task<BatteryCollectionResult> CollectAsync(CancellationToken cancellationToken = default)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(Timeout);

        try
        {
            var rawList = await _source.ReadAsync(timeout.Token).ConfigureAwait(false);

            if (rawList is null || rawList.Count == 0)
            {
                return new BatteryCollectionResult(
                    Batteries: Array.Empty<BatteryInfo>(),
                    Status: BatteryCollectionStatus.Absent,
                    Warnings: new[] { "Батарея не обнаружена: WMI не вернул ни одного экземпляра BatteryStaticData." });
            }

            var infos = rawList.Select(BatteryValueConverter.ToInfo).ToArray();
            var warnings = rawList
                .SelectMany(r => r.Notes)
                .Where(n => !string.IsNullOrWhiteSpace(n))
                .Distinct()
                .ToArray();

            return new BatteryCollectionResult(
                Batteries: infos,
                Status: BatteryCollectionStatus.Ok,
                Warnings: warnings);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            // Внешняя отмена запроса (клиент разорвал соединение) — не наш тайм-аут.
            return new BatteryCollectionResult(
                Batteries: Array.Empty<BatteryInfo>(),
                Status: BatteryCollectionStatus.Cancelled,
                Warnings: Array.Empty<string>());
        }
        catch (OperationCanceledException)
        {
            // Сработал наш собственный лимит 5 с.
            return new BatteryCollectionResult(
                Batteries: Array.Empty<BatteryInfo>(),
                Status: BatteryCollectionStatus.Timeout,
                Warnings: new[] { $"Сбор батареи не завершился за {Timeout.TotalSeconds:0} с." });
        }
        catch (Exception exception)
        {
            return new BatteryCollectionResult(
                Batteries: Array.Empty<BatteryInfo>(),
                Status: BatteryCollectionStatus.Error,
                Warnings: new[] { $"Сбор батареи через WMI завершился ошибкой: {exception.GetType().Name}." });
        }
    }
}