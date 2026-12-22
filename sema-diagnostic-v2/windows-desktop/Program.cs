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

    public MainForm()
    {
        Text = "SЁMA Diagnostic";
        Width = 1440;
        Height = 920;
        MinimumSize = new Size(980, 680);
        StartPosition = FormStartPosition.CenterScreen;
        Controls.Add(browser);
        Shown += async (_, _) => await StartApplicationAsync();
        FormClosing += (_, _) => StopAgent();
    }

    private async Task StartApplicationAsync()
    {
        try
        {
            if (!File.Exists(agentExe))
                throw new FileNotFoundException("Не найден локальный диагностический модуль: " + agentExe);

            if (!await CheckAgentAsync())
            {
                agent = Process.Start(new ProcessStartInfo
                {
                    FileName = agentExe,
                    WorkingDirectory = Path.GetDirectoryName(agentExe)!,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    WindowStyle = ProcessWindowStyle.Hidden
                });
            }

            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(35));
            while (!timeout.IsCancellationRequested && !await CheckAgentAsync())
                await Task.Delay(350, timeout.Token);

            var profile = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "SemaDiagnostic", "WebView2");
            Directory.CreateDirectory(profile);
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: profile);
            await browser.EnsureCoreWebView2Async(environment);
            browser.CoreWebView2.Settings.AreDevToolsEnabled = false;
            browser.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            browser.CoreWebView2.Settings.IsStatusBarEnabled = false;
            browser.Source = new Uri("http://127.0.0.1:8765");
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, "Не удалось запустить SЁMA Diagnostic.\r\n\r\n" + ex.Message,
                "Ошибка запуска", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    private static async Task<bool> CheckAgentAsync()
    {
        try
        {
            using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(1) };
            using var response = await client.GetAsync("http://127.0.0.1:8765/health");
            return response.IsSuccessStatusCode;
        }
        catch { return false; }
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