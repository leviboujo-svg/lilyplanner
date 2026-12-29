s=open('shell/win/Program.cs',encoding='utf-8').read()
def r(s,a,b):
    assert s.count(a)==1,(s.count(a),a); return s.replace(a,b)
def w(n,t): open('ci/'+n+'.cs','w',encoding='utf-8').write(t)
w('base',s)
w('gpusb',r(s,' --disable-gpu-sandbox',''))
# early: environment made while the window is
e=r(s,'      env = await CoreWebView2Environment.CreateAsync(','      env = await (starting ?? Engine()); starting = null;\n@@(')
line=e[e.index('@@('):].split('\n')[0]; e=e.replace(line+'\n','')
sch=[l for l in e.split('\n') if 'var scheme = new' in l or 'var extra = ' in l]
for l in sch: e=e.replace(l+'\n','')
e=r(e,'  async void Open() {','  static Task<CoreWebView2Environment> Engine() {\n'+'\n'.join(l[2:] for l in sch)+'\n    return CoreWebView2Environment.CreateAsync('+line[3:]+'\n  }\n\n  async void Open() {')
e=r(e,'  CoreWebView2Environment env;','  CoreWebView2Environment env;\n  Task<CoreWebView2Environment> starting;')
e=r(e,'    Text = "Lily Planner"; BackColor','    starting = Engine();\n    Text = "Lily Planner"; BackColor')
w('early',e)
def script(t):
    t=r(t,'      await web.AddScriptToExecuteOnDocumentCreatedAsync(Bridge);\n','      await bridge;\n')
    return r(t,'var web = view.CoreWebView2; var set = web.Settings;','var web = view.CoreWebView2; var bridge = web.AddScriptToExecuteOnDocumentCreatedAsync(Bridge); var set = web.Settings;')
w('script',script(s)); w('both',script(e))
