// Looks at the middle of the window from the moment it is uncloaked: is it ever white or empty?
using System; using System.Collections.Generic; using System.Diagnostics; using System.Drawing; using System.IO; using System.Runtime.InteropServices; using System.Text; using System.Threading;
class F {
  delegate bool Each(IntPtr h, IntPtr l); struct R { public int L,T,Rr,B; }
  [DllImport("user32")] static extern bool EnumWindows(Each f, IntPtr l);
  [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
  [DllImport("user32",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32")] static extern bool PostMessage(IntPtr h, int m, IntPtr a, IntPtr b);
  [DllImport("user32")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("dwmapi")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  [DllImport("dwmapi")] static extern int DwmFlush();
  static IntPtr Win(int pid) { IntPtr f = IntPtr.Zero; EnumWindows((h,l) => { int p,c; GetWindowThreadProcessId(h,out p); if (p!=pid||!IsWindowVisible(h)) return true; DwmGetWindowAttribute(h,14,out c,4); var s=new StringBuilder(99); GetClassName(h,s,99); if (c==0&&s.ToString().StartsWith("WindowsForms10.Window")) f=h; return true; }, IntPtr.Zero); return f; }
  static int Main(string[] a) {
    SetProcessDpiAwarenessContext((IntPtr)(-4)); var root=Path.Combine(Path.GetTempPath(),"lily-flash"); int bad=0;
    for (int i=0;i<6;i++) {
      var s=new ProcessStartInfo(a[0]){UseShellExecute=false}; s.EnvironmentVariables["LILY_DATA"]=root; s.EnvironmentVariables["LILY_OLD"]=root+"-none";
      var p=Process.Start(s); IntPtr h; var w=Stopwatch.StartNew(); while((h=Win(p.Id))==IntPtr.Zero&&w.ElapsedMilliseconds<30000) Thread.Sleep(1);
      if(h==IntPtr.Zero){Console.WriteLine("start "+i+": no window");bad++;p.Kill();continue;}
      DwmFlush(); var seen=new List<string>(); R r; GetWindowRect(h,out r); int W=(r.Rr-r.L)*3/4,H=(r.B-r.T)/2;
      for(int n=0;n<40;n++){ using(var b=new Bitmap(W,H)){ using(var g=Graphics.FromImage(b)) g.CopyFromScreen(r.L+W/6,r.T+H/2,0,0,b.Size);
        if(n==0){Directory.CreateDirectory("flash");b.Save("flash/"+i+".png");}
        var set=new HashSet<int>(); int white=0,all=0; for(int x=0;x<W;x+=9)for(int y=0;y<H;y+=9){int c=b.GetPixel(x,y).ToArgb();set.Add(c);all++;if(c==-1)white++;}
        var k=set.Count<=12?"EMPTY(#"+b.GetPixel(9,9).ToArgb().ToString("x")+")":white>all*0.9?"WHITE":"drawn"; if(seen.Count==0||seen[seen.Count-1]!=k)seen.Add(k);} DwmFlush(); }
      if(seen.Count!=1||seen[0]!="drawn")bad++; Console.WriteLine("start "+i+": "+string.Join(" -> ",seen)); Thread.Sleep(3000); PostMessage(h,16,IntPtr.Zero,IntPtr.Zero); if(!p.WaitForExit(9000))p.Kill(); Thread.Sleep(1500);
    }
    Console.WriteLine(bad==0?"NO FLASH":"FLASH in "+bad); return bad;
  }
}
