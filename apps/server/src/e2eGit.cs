using System; using System.Diagnostics; using System.IO; using System.Threading;
class G { static void Log(string s) { for (int i = 0; i < 50; i++) try { File.AppendAllText(@"C:\gitshim\log", s + "\n"); return; } catch { Thread.Sleep(5); } }
 static int Main(string[] a) { string c = Environment.CommandLine; int i = c.StartsWith("\"") ? c.IndexOf('"', 1) + 1 : c.IndexOf(' '); if (i < 0) i = c.Length; string rest = c.Substring(i).TrimStart(), all = Directory.GetCurrentDirectory() + " " + rest; bool hold = false;
  if (all.Contains("greeter")) { Log(DateTime.Now.ToString("HH:mm:ss.fff") + " " + rest); if (rest.Contains("rev-list") && rest.Contains("--left-right") && rest.Contains("refs/heads/feature")) try { File.Move(@"C:\gitshim\hold", @"C:\gitshim\used"); hold = true; } catch { } }
  var s = new ProcessStartInfo(@"C:\Program Files\Git\mingw64\bin\git.exe", rest); s.UseShellExecute = false; s.RedirectStandardOutput = hold; var p = Process.Start(s); string o = hold ? p.StandardOutput.ReadToEnd() : null; p.WaitForExit();
  if (hold) { Log("HELD " + o.Trim()); for (int k = 0; k < 250 && !File.Exists(@"C:\gitshim\release"); k++) Thread.Sleep(100); Console.Out.Write(o); Console.Out.Flush(); Log("RELEASED"); }
  return p.ExitCode; } }
