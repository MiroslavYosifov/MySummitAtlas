import type { Language } from "@/shared/languages";

const texts = {
  bg: { title: "Вибрираща струна", length: "Дължина на струната", cm: "см", tension: "Опъване", hz: "трептения в секунда", pluck: "Дръпни струната", tip: "Скъси струната или я опъни. Тонът се качва." },
  en: { title: "Vibrating string", length: "String length", cm: "cm", tension: "Tension", hz: "vibrations per second", pluck: "Pluck the string", tip: "Shorten the string or tighten it. The pitch goes up." },
  ko: { title: "진동하는 줄", length: "줄의 길이", cm: "cm", tension: "장력", hz: "초당 진동수", pluck: "줄 튕기기", tip: "줄을 짧게 하거나 더 팽팽하게 당기면 음이 높아집니다." },
} satisfies Record<Language, unknown>;

/**
 * The lab from the film: a guitar string whose pitch depends on its length and tension.
 * It is a normal visualization, so it runs in the same sandboxed frame as in the labs.
 */
export function stringLab(language: Language) {
  const t = texts[language];
  return `<!doctype html><html lang="${language}"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>${t.title}</title><style>
:root{color-scheme:light}*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;align-content:center;gap:14px;padding:22px 26px 84px;font:16px/1.45 system-ui,sans-serif;color:#2b1d12;background:#fbf3e6}
header{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:4px 20px}
h1{margin:0;font-size:24px}#note{font-size:40px;font-weight:750;line-height:1;color:#b8430f}
#hz{font-variant-numeric:tabular-nums;color:#6b5442}
canvas{display:block;width:100%;height:min(34vh,230px);border-radius:16px;background:#5a3218}
.row{display:grid;grid-template-columns:1fr 1fr auto;align-items:end;gap:14px 24px}
label{font-weight:600}output{float:right;color:#b8430f}
input{display:block;width:100%;height:30px;margin:2px 0 0;accent-color:#b8430f}
button{min-height:46px;padding:0 20px;border:0;border-radius:12px;background:#b8430f;color:#fff;font:inherit;font-weight:650;cursor:pointer}
button:hover{background:#9c360a}p{margin:0;color:#6b5442}:focus-visible{outline:3px solid #2f6fd6;outline-offset:2px}
@media(max-width:560px){body{padding:14px 14px 76px;gap:10px}.row{grid-template-columns:1fr 1fr;gap:8px 16px}button{grid-column:1/-1}label{font-size:14px}h1{font-size:20px}#note{font-size:32px}}
</style></head><body>
<header><h1>${t.title}</h1><div><span id="note"></span> <span id="hz"></span></div></header>
<canvas></canvas>
<div class="row"><label>${t.length}<output id="lo"></output><input id="l" type="range" min="30" max="65" value="65"></label>
<label>${t.tension}<output id="to"></output><input id="t" type="range" min="60" max="160" value="100"></label>
<button type="button">${t.pluck}</button></div><p>${t.tip}</p>
<script>
const $=q=>document.querySelector(q),L=$("#l"),T=$("#t"),c=$("canvas"),g=c.getContext("2d");
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;let hit=-9,sound;
const pitch=()=>110*(64.8/L.value)*Math.sqrt(T.value/100);
function show(){const f=pitch(),n=Math.round(12*Math.log2(f/440))+69;
$("#note").textContent=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"][n%12]+(Math.floor(n/12)-1);
$("#hz").textContent=Math.round(f)+" ${t.hz}";$("#lo").textContent=L.value+" ${t.cm}";$("#to").textContent=T.value+"%"}
function draw(now){const r=devicePixelRatio||1,w=c.clientWidth,h=c.clientHeight;if(c.width!==Math.round(w*r)||c.height!==Math.round(h*r)){c.width=Math.round(w*r);c.height=Math.round(h*r)}
g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);const a=22,full=w-2*a,y=h/2,x=a+full*(1-L.value/65);
for(let i=0;i<=12;i++){const p=a+full*(1-Math.pow(2,-i/12));g.fillStyle="#d8bd98";g.fillRect(p-1.5,12,3,h-24);if([3,5,7,9].includes(i)){g.fillStyle="#f3e3c8";g.beginPath();g.arc(p-15,h-26,5,0,7);g.fill()}}
g.lineWidth=2.5;g.strokeStyle="#c9b08d";g.beginPath();g.moveTo(a,y);g.lineTo(x,y);g.stroke();
const s=now/1000-hit,size=Math.min(54,h*.27)*Math.exp(-s*.75),f=pitch(),turn=calm?1:Math.cos(s*f*.16);
g.fillStyle="rgba(255,214,150,"+Math.min(.42,size/90)+")";g.beginPath();g.moveTo(x,y);for(let i=0;i<=60;i++)g.lineTo(x+(w-a-x)*i/60,y-size*Math.sin(Math.PI*i/60));for(let i=60;i>=0;i--)g.lineTo(x+(w-a-x)*i/60,y+size*Math.sin(Math.PI*i/60));g.fill();
g.lineWidth=3.5;g.strokeStyle="#ffe9c7";g.beginPath();for(let i=0;i<=80;i++)g.lineTo(x+(w-a-x)*i/80,y-size*turn*Math.sin(Math.PI*i/80));g.stroke();
g.fillStyle="#ff9450";g.beginPath();g.arc(x,y,9,0,7);g.fill();requestAnimationFrame(draw)}
function pluck(tone){hit=performance.now()/1000;if(!tone)return;try{sound=sound||new AudioContext();const o=sound.createOscillator(),v=sound.createGain(),n=sound.currentTime;o.type="triangle";o.frequency.value=pitch()*2;v.gain.setValueAtTime(.25,n);v.gain.exponentialRampToValueAtTime(.001,n+1.6);o.connect(v).connect(sound.destination);o.start();o.stop(n+1.6)}catch(e){}}
for(const e of [L,T]){e.oninput=()=>{show();if(performance.now()/1000-hit>.35)pluck(false)};e.onchange=()=>pluck(true)}
$("button").onclick=()=>pluck(true);show();pluck(false);requestAnimationFrame(draw);
</script></body></html>`;
}
