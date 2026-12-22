using System.Diagnostics;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace SemaDiagnostic.Desktop;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new MainForm());
    }
}

internal sealed class MainForm : Form
{
    private readonly WebView2 browser = new() { Dock = DockStyle.Fill };
    private Process? agent;
    private readonly string agentExe = Path.Combine(AppContext.BaseDirectory, "agent", "SemaDiagnostic.Agent.exe");
    private static readonly string LogPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SemaDiagnostic", "startup.log");
    private static readonly HttpClient AgentClient = new(new HttpClientHandler { UseProxy = false }) { Timeout = TimeSpan.FromSeconds(2) };

    public MainForm()
    {
        Text = "SЁMA Diagnostic";
        Width = 1440;
        Height = 920;
        MinimumSize = new Size(980, 680);
        StartPosition = FormStartPosition.CenterScreen;
        Controls.Add(browser);
        browser.CoreWebView2InitializationCompleted += (_, e) => Log("WebView2 initialization event: " + (e.IsSuccess ? "success" : e.InitializationException?.ToString()));
        Shown += async (_, _) => await StartApplicationAsync();
        FormClosing += (_, _) => StopAgent();
    }

    private static void Log(string message)
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(LogPath)!);
            File.AppendAllText(LogPath, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss.fff} {message}{Environment.NewLine}");
        }
        catch { }
    }

    private async Task StartApplicationAsync()
    {
        Log("Startup entered. BaseDirectory=" + AppContext.BaseDirectory);
        try
        {
            if (!File.Exists(agentExe))
                throw new FileNotFoundException("Не найден локальный диагностический модуль: " + agentExe);

            var agentReady = await CheckAgentAsync();
            Log("Initial agent health=" + agentReady);
            if (!agentReady)
            {
                agent = Process.Start(new ProcessStartInfo
                {
                    FileName = agentExe,
                    WorkingDirectory = Path.GetDirectoryName(agentExe)!,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    WindowStyle = ProcessWindowStyle.Hidden
                });
                Log("Agent process started PID=" + agent?.Id);
            }

            var deadline = DateTime.UtcNow.AddSeconds(90);
            var checks = 0;
            while (DateTime.UtcNow < deadline)
            {
                checks++;
                if (await CheckAgentAsync())
                {
                    agentReady = true;
                    break;
                }
                await Task.Delay(350);
            }
            Log($"Agent wait finished. Ready={agentReady}; checks={checks}");
            if (!agentReady)
                throw new TimeoutException("Локальный диагностический модуль не ответил за 90 секунд. Проверьте запуск агента и порт 8765.");

            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SemaDiagnostic", "WebView2");
            Directory.CreateDirectory(profile);
            Log("Creating WebView2 environment. Profile=" + profile);
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: profile).WaitAsync(TimeSpan.FromSeconds(30));
            Log("WebView2 environment created.");
            await browser.EnsureCoreWebView2Async(environment).WaitAsync(TimeSpan.FromSeconds(30));
            Log("EnsureCoreWebView2Async completed.");
            browser.CoreWebView2.Settings.AreDevToolsEnabled = false;
            browser.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            browser.CoreWebView2.Settings.IsStatusBarEnabled = false;
            browser.Source = new Uri("http://127.0.0.1:8765");
            Log("Navigation requested to local UI.");
        }
        catch (Exception ex)
        {
            Log("STARTUP ERROR: " + ex);
            MessageBox.Show(this, "Не удалось запустить SЁMA Diagnostic.\r\n\r\n" + ex.Message,
                "Ошибка запуска", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    private static async Task<bool> CheckAgentAsync()
    {
        try
        {
            using var response = await AgentClient.GetAsync("http://127.0.0.1:8765/health");
            return response.IsSuccessStatusCode;
        }
        catch (Exception ex)
        {
            Log("Agent health probe: " + ex.GetType().Name + " " + ex.Message);
            return false;
        }
    }

    private void StopAgent()
    {
        try
        {
            if (agent is { HasExited: false })
                agent.Kill(entireProcessTree: true);
        }
        catch { }
    }
}