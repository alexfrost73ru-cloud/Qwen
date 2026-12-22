using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace SemaDiagnostic.Agent.Collectors;

public interface IBatteryDataSource
{
    Task<IReadOnlyList<BatteryRaw>> ReadAsync(CancellationToken cancellationToken);
}