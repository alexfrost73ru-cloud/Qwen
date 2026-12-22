# SЁMA Diagnostic Desktop Host

A portable Windows desktop shell for the existing local diagnostic agent.

## Build

```powershell
dotnet publish .\SemaDiagnostic.Desktop.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o .\publish
```

Package the output executable alongside an `agent\` directory containing the self-contained Windows Agent publish output and its `wwwroot\` directory.

Requirements: Windows 10/11 x64 and Microsoft Edge WebView2 Runtime. .NET and Node.js do not need to be installed.

The desktop host starts the local agent, waits for its health endpoint, embeds its UI in a native window, and stops the agent when the window closes. WebView2 profile data is stored under the current user's Local AppData, not beside the portable application. The agent binds only to 127.0.0.1.
