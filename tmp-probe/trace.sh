# page processor use every half second next to what the bear was doing
T=$(mktemp -d); d=$T/d; mkdir -p "$d"; cat > $T/s.js <<'S'
let seed=42; Math.random=()=>(seed=seed*16807%2147483647)/2147483647; Bear.set(false); S.look.lights='off'; lamps(); const L=[], el=document.querySelector('#teddy'), log=()=>L.push([Date.now()/1000, el.className+(document.querySelector('#says.up')?' BUBBLE':'')+' h'+document.querySelectorAll('.heart').length, document.getAnimations().map(a=>(a.effect.target.getAttribute('class')||a.effect.target.id||a.effect.target.tagName)+':'+(a.animationName||a.transitionProperty||'js')+':'+a.playState[0]).join(' ')]);
new MutationObserver(log).observe(document.body,{attributes:true,subtree:true,childList:true,attributeFilter:['class']}); setInterval(log,500); await new Promise(r=>setTimeout(r,75000)); return L;
S
LILY_OLD=/var/empty LILY_DATA=$d LILY_TEST=$T/s.js "apps/new.app/Contents/MacOS/Lily Planner" & sleep 8
P=$(pgrep -f WebKit.WebContent | tail -1); mkdir -p out/idle; pgrep -fl WebKit.WebContent
python3 - $P > out/idle/cpu.txt <<'S'
import subprocess,sys,time
end=time.time()+62
while time.time()<end:
    t=subprocess.run(['ps','-o','time=','-p',sys.argv[1]],capture_output=True,text=True).stdout.strip(); print(time.time(),t,flush=True); time.sleep(.5)
S
wait; cp $d/test.json out/idle/trace.json
