# Portable Windows package

The portable package is built by the GitHub Actions workflow
`.github/workflows/sema-diagnostic-portable.yml`.

The package layout is:

- `SemaDiagnostic.exe` — desktop shell with an embedded WebView2 window.
- `agent/SemaDiagnostic.Agent.exe` and its runtime files — local read-only telemetry API.
- `agent/wwwroot/` — the bundled web interface served only to the embedded window.

Launch `SemaDiagnostic.exe`. Do not launch the agent executable directly for normal desktop use.
The agent must not open the system browser; the desktop shell owns UI navigation.
