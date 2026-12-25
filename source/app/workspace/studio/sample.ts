// A self-contained starter the user can fork even with no API account.
export const sample = `<!doctype html>
<html lang="bg">
<head>
<meta charset="utf-8">
<style>
*{box-sizing:border-box}
body{margin:0;color:#242b50;font:16px/1.5 system-ui,sans-serif;background:#fff}
main{padding:clamp(12px,4vw,36px);max-width:740px;margin:auto}
h1{font-size:clamp(20px,4vw,28px);margin:0 0 6px;letter-spacing:-.04em}
p{color:#626982;margin:0 0 20px}
.board{border:1px solid #e4e6f5;background:radial-gradient(#cfd5ef 0.8px,transparent 1px) 0 0 / 15px 15px,#f6f7fe;padding:clamp(8px,3vw,24px);border-radius:18px}
.row{display:grid;grid-template-columns:22px repeat(5,1fr) 40px;gap:clamp(3px,1vw,10px);align-items:center;text-align:center;margin:10px 0}
.row span,.row button{min-width:0;font:600 clamp(17px,4vw,24px) ui-monospace,monospace;padding:10px 0;border-radius:10px}
button{color:#4d5575;background:white;border:1px solid #cdd2e9;cursor:pointer;box-shadow:0 2px 2px #25267210}
button:hover{border-color:#7560e8}button:focus-visible{outline:3px solid #e99e33}
button[aria-pressed=true]{background:#6650d9;color:white;border-color:#5545c8}
.carry span{font-size:15px;color:#8e95ac;padding:0}
.carry .on{color:#b95415}
.sum{padding-top:15px;border-top:1px solid #aeb8db;margin-bottom:0}
.sum span{background:#d7f5eb;color:#09675d}
.sum .on{background:#0b867a;color:white}
footer{display:flex;align-items:center;justify-content:space-between;margin-top:18px;gap:8px;flex-wrap:wrap}
footer button{padding:8px 14px;border-radius:9px;font-size:14px}
output{font-weight:700;font-size:20px}
small{font-size:14px;color:#69728a}
</style>
</head>
<body>
<main>
<h1>4-битов суматор</h1>
<p>Превключвай битовете на A и B. Проследи преноса към съседната позиция.</p>
<div class="board">
<small>Пренос към следващия бит</small>
<div class="row carry" id="carry"></div>
<div class="row" id="a"></div>
<div class="row" id="b"></div>
<div class="row sum" id="sum"></div>
</div>
<footer><output id="result" aria-live="polite"></output><button id="reset">Отначало</button></footer>
</main>
<script>
let a = 9, b = 5;
const byId = id => document.getElementById(id);
function field(id) {
  const name = id.toUpperCase();
  byId(id).innerHTML = '<b>'+name+'</b><i></i>';
  for (let bit = 3; bit >= 0; bit--) {
    const key = document.createElement('button');
    key.setAttribute('aria-label', name + ', бит ' + bit);
    key.onclick = () => {
      if (id === 'a') a ^= 1 << bit;
      else b ^= 1 << bit;
      render();
    };
    byId(id).appendChild(key);
  }
  byId(id).appendChild(document.createElement('strong'));
}
function digits(id, label, list, amount) {
  byId(id).innerHTML = '<b>'+label+'</b>' +
    list.map(bit => '<span class="'+(bit ? 'on':'')+'">'+bit+'</span>').join('') +
    '<strong>'+amount+'</strong>';
}
function render() {
  for (const [id,n] of [['a',a],['b',b]]) {
    byId(id).querySelectorAll('button').forEach((el,i) => {
      const bit = (n >> (3-i)) & 1;
      el.textContent = bit;
      el.setAttribute('aria-pressed',String(!!bit));
    });
    byId(id).lastChild.textContent = n;
  }
  let carry = 0;
  const bits = [], carries = [0];
  for (let i=0; i<4; i++) {
    const x = (a >> i) & 1, y = (b >> i) & 1;
    bits.unshift(x ^ y ^ carry);
    carry = (x & y) | ((x ^ y) & carry);
    carries.unshift(carry);
  }
  digits('carry','C',carries,'');
  digits('sum','Σ',[carry,...bits],a+b);
  byId('result').textContent = a+' + '+b+' = '+(a+b);
}
field('a');field('b');render();
byId('reset').onclick = () => {a=9;b=5;render()};
</script>
</body></html>`;
