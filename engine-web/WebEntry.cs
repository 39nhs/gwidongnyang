using System.Runtime.InteropServices.JavaScript;
using System.IO;
using System.Text;

/// Runs the notewright renderer inside the browser: files live in the in-memory file system.
public static partial class WebEntry
{
    public static void Main() { }

    [JSExport]
    public static void Put(string path, byte[] data)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        File.WriteAllBytes(path, data);
    }

    [JSExport]
    public static byte[] Take(string path) { var b = File.ReadAllBytes(path); File.Delete(path); return b; }

    [JSExport]
    public static string Run(string[] args)
    {
        string report = "/tmp/report.json";
        if (File.Exists(report)) File.Delete(report);
        var all = new string[args.Length + 2];
        args.CopyTo(all, 0); all[args.Length] = "--report"; all[args.Length + 1] = report;
        int code = GrazePlugin.Program.Main(all);
        return File.Exists(report) ? File.ReadAllText(report) : "{\"ok\":false,\"code\":" + code + "}";
    }
}
