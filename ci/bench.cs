using System; using System.Collections.Generic; using System.Diagnostics; using System.IO; using System.Linq; using System.Runtime.InteropServices; using System.Text; using System.Threading;
class B {
  delegate bool Each(IntPtr h, IntPtr l);
  struct R { public int L,T,Rr,B; }
  [DllImport("user32")] static extern bool EnumWindows(Each f, IntPtr l);
  [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
  [DllImport("user32",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32")] static extern bool PostMessage(IntPtr h, int m, IntPtr a, IntPtr b);
  [DllImport("user32")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("user32")] static extern IntPtr GetForegroundWindow();
  [DllImport("dwmapi")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  [DllImport("winmm")] static extern int timeBeginPeriod(int n);
  [DllImport("user32")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int t, int f);
  static Dictionary<string,List<double>> tr=new Dictionary<string,List<double>>();
  static int DW=int.Parse(Environment.GetEnvironmentVariable("DW")??"900");
  static IntPtr Win(int pid) { IntPtr f = IntPtr.Zero; EnumWindows((h,l) => { int p; GetWindowThreadProcessId(h, out p); if (p!=pid||!IsWindowVisible(h)) return true; int c; DwmGetWindowAttribute(h,14,out c,4); if (c!=0) return true; var s=new StringBuilder(99); GetClassName(h,s,99); if (s.ToString().StartsWith("WindowsForms10.Window")||s.ToString().StartsWith("Chrome_WidgetWin_1")) f=h; return true; }, IntPtr.Zero); return f; }
  static bool Drawn(IntPtr h) { R r; GetWindowRect(h,out r); int w=r.Rr-r.L, t=r.B-r.T; using (var b=new System.Drawing.Bitmap(w/2,8)) { using (var g=System.Drawing.Graphics.FromImage(b)) g.CopyFromScreen(r.L+w/4, r.T+t/2, 0, 0, b.Size); var set=new HashSet<int>(); for(int x=0;x<b.Width;x+=3) for(int y=0;y<8;y+=3) set.Add(b.GetPixel(x,y).ToArgb()); return set.Count>12; } }
  static double Med(List<double> a) { a.Sort(); int n=a.Count; return n==0?double.NaN:(a[(n-1)/2]+a[n/2])/2; }
  // bench rounds name=exe ...
  static void Main(string[] a) {
    SetProcessDpiAwarenessContext((IntPtr)(-4)); timeBeginPeriod(1);
    int rounds=int.Parse(a[0]); var apps=a.Skip(1).Select(x=>x.Split(new[]{'='},2)).ToArray(); var root=Path.Combine(Path.GetTempPath(),"lily-bench-"+Process.GetCurrentProcess().Id);
    var vis=apps.ToDictionary(x=>x[0],x=>new List<double>()); var con=apps.ToDictionary(x=>x[0],x=>new List<double>());
    for (int i=-1;i<rounds;i++) for (int j=0;j<apps.Length;j++) { var x=apps[(j+Math.Max(i,0))%apps.Length];
      var s=new ProcessStartInfo(x[1].Split('|')[0]){UseShellExecute=false}; s.EnvironmentVariables["LILY_DATA"]=Path.Combine(root,x[0]); if(x[1].Contains("|")) s.EnvironmentVariables["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"]=x[1].Split('|')[1]; s.EnvironmentVariables["LILY_OLD"]=Path.Combine(root,"none");
      var w=Stopwatch.StartNew(); var p=Process.Start(s); IntPtr h; while((h=Win(p.Id))==IntPtr.Zero&&w.ElapsedMilliseconds<15000) Thread.Sleep(1); double v=w.Elapsed.TotalMilliseconds; SetWindowPos(h,(IntPtr)(-1),0,0,0,0,0x13); double c=double.NaN;
      while(w.ElapsedMilliseconds<v+3000) if(Drawn(h)){c=w.Elapsed.TotalMilliseconds;break;}
      if(i>=0){vis[x[0]].Add(v); if(!double.IsNaN(c)) con[x[0]].Add(c);} else Console.WriteLine("{0} first ever {1:0} / {2:0}",x[0],v,c);
      SetWindowPos(h,(IntPtr)(-1),0,0,0,0,0x13); Thread.Sleep(i<0?12000:DW); PostMessage(h,16,IntPtr.Zero,IntPtr.Zero); if(!p.WaitForExit(8000)) p.Kill(); Thread.Sleep(900); var tf=Path.Combine(root,x[0],"trace.txt"); if(File.Exists(tf)&&i>=0) foreach(var l in File.ReadAllLines(tf)){int q=l.LastIndexOf(' ');var k=x[0]+"|"+l.Substring(0,q).Trim();if(!tr.ContainsKey(k)){tr[k]=new List<double>();}tr[k].Add(double.Parse(l.Substring(q+1)));} }
    foreach(var g in tr.Where(z=>!z.Key.Contains("req ")&&!z.Key.Contains(".js")||z.Key.Contains("app.js-")).GroupBy(z=>z.Key.Split('|')[0])) Console.WriteLine(g.Key+": "+string.Join(" ",g.OrderBy(z=>Med(z.Value)).Select(z=>z.Key.Split('|')[1]+"="+(int)Med(z.Value)))); foreach(var x in apps){ var v=vis[x[0]]; var c=con[x[0]]; Console.WriteLine("{0,-10} window med {1:0} ({2:0}-{3:0})  content on screen med {4:0} ({5:0}-{6:0}) n={7}/{8}",x[0],Med(v),v.Min(),v.Max(),Med(c),c.DefaultIfEmpty().Min(),c.DefaultIfEmpty().Max(),v.Count,c.Count); }
    Thread.Sleep(1500); try{Directory.Delete(root,true);}catch(Exception e){Console.WriteLine(e.Message);}
  }
}
