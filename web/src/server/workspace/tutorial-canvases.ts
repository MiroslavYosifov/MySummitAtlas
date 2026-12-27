import { memoryArt, octopusArt } from "@/shared/labs/tutorialArt";

export type Translate = (bg: string, en: string, ko: string) => string;
function frame(title: string, art: string, body: string, controls = "") {
  return `<style>
:root{color-scheme:light dark;--ink:light-dark(#142b40,#f1f5ff);--paper:light-dark(#f5f7fc,#111929);--card:light-dark(white,#202d42);--line:light-dark(#d7dfec,#425470);--accent:light-dark(#4641bd,#c2baff)}
body{background:var(--paper);color:var(--ink);font:16px/1.5 system-ui}
main{width:min(100%,760px);margin:auto;padding:clamp(12px,3vw,26px)}
h1{font-size:clamp(20px,4vw,27px);line-height:1.2;margin:0 0 16px}
article{border:1px solid var(--line);border-radius:20px;overflow:hidden;background:var(--card)}
figure{margin:0;display:grid;place-items:center;background:#0e2b43}
svg{display:block;width:100%;max-height:300px}
section{padding:18px}p{margin:10px 0}nav{display:flex;flex-wrap:wrap;gap:8px}
button{color:inherit;border:1px solid var(--line);border-radius:11px;padding:10px 14px;cursor:pointer;background:var(--paper);font:600 15px system-ui}
button:hover,button[aria-pressed=true],button.primary{color:white;background:#5145ce;border-color:#5145ce}
strong{color:var(--accent)}output{display:block;margin-top:14px}
@media(min-width:650px){article{display:grid;grid-template-columns:52% 1fr}section{align-self:center}}
</style><main><header><h1>${title}</h1>${controls}</header><article><figure>${art}</figure><section>${body}</section></article></main>`;
}

export function octopusCanvas(t: Translate, title: string) {
  const steps = [
    [
      t("Допир", "Touch", "촉각"),
      t("Едно рамо наглася захвата", "One arm adjusts its grip", "팔 하나가 힘을 조절해요"),
      t(
        "Смукателата усещат камъка. Нервните вериги в самото рамо помагат на близките мускули да нагодят захвата. Премести камъка. Кое рамо реагира сега?",
        "The suckers feel the stone. Local nerve circuits help nearby muscles adjust the grip. Move the stone. Which arm responds now?",
        "흡반이 돌을 감지해요. 팔 안의 신경 회로가 주변 근육의 힘을 조절해요. 돌을 옮겨 보세요. 이제 어느 팔이 반응하나요?",
      ),
    ],
    [
      t("Зрение", "Vision", "시각"),
      t("Погледът насочва движението", "Sight guides the reach", "시선이 움직임을 이끌어요"),
      t(
        "Премести рака и проследи златната линия. Очите подават информация към мозъка. Той насочва движението към плячката още преди допира.",
        "Move the crab and follow the gold line. The eyes send information to the brain, which guides the reach before any arm touches the prey.",
        "게를 옮기고 금빛 선을 따라가 보세요. 눈이 뇌에 정보를 보내면 팔이 먹이에 닿기 전에 뇌가 움직일 방향을 정해요.",
      ),
    ],
    [
      t("Координация", "Coordination", "협응"),
      t("Две рамена обхващат рака", "Two arms surround the crab", "두 팔이 게를 감싸요"),
      t(
        "Мозъкът насочва двете рамена заедно. Всяко усеща натиска и наглася своя захват. Какво би станало, ако едното рамо изпусне рака?",
        "The brain directs both arms together. Each senses pressure and adjusts its own grip. What if one arm slips?",
        "뇌가 두 팔의 움직임을 조율해요. 각 팔은 압력을 감지하고 잡는 힘을 조절해요. 한쪽 팔이 게를 놓치면 어떻게 될까요?",
      ),
    ],
  ];
  const sides = [t("Вляво", "Left", "왼쪽"), t("Вдясно", "Right", "오른쪽")];
  const objects = [t("Камък", "Stone", "돌"), t("Рак", "Crab", "게")];
  return (
    frame(
      title,
      octopusArt,
      `<div class="controls"><nav>${steps.map(([name], i) => `<button aria-pressed="${!i}">${name}</button>`).join("")}</nav>
    <div class="target"><span></span>${sides.map((label, i) => `<button aria-pressed="${!i}">${label}</button>`).join("")}</div></div>
    <output aria-live="polite" aria-atomic="true"><strong></strong><p></p><b></b></output>
    <small>${t("Цветовете показват кои части участват, без да измерват активност.", "Colors show which parts are involved, not measured activity.", "색은 관련 부위를 나타내며 측정값이 아닙니다.")}</small>`,
      `<label><input type="checkbox" checked />${t("Сигнали", "Signals", "신호")}</label>`,
    ) +
    `<style>
    *{box-sizing:border-box}body{margin:0;--accent:light-dark(#006a67,#86e4d6)}
    main{width:min(100%,1120px);padding:clamp(8px,2vw,20px)}
    header,label{display:flex;align-items:center;gap:8px}
    header{justify-content:space-between;margin:0 3px 10px}
    h1{margin:0;font-size:clamp(17px,3vw,24px)}
    label{font-size:14px;font-weight:600;cursor:pointer;min-height:36px}
    input{accent-color:#07756d;width:18px;height:18px;margin:0}
    main:has(input:not(:checked)) :is(.nerve,.outline,.pulse,.center,.links,.sight){display:none}
    article{display:block;max-width:740px;margin:auto}
    svg{max-height:none;height:auto}
    section{min-width:0;padding:14px}
    @media(min-width:570px) and (max-width:879px){
      .controls{display:flex;justify-content:space-between;align-items:center;gap:10px}
      .controls .target{margin:0;border:0;padding:0}
      .controls nav{flex:1}
    }
    @media(min-width:880px){
      article{display:grid;grid-template-columns:minmax(0,1fr) clamp(315px,33%,360px);max-width:none}
      section{padding:18px}
    }
    @media(max-width:360px){section{padding:9px}nav button{padding-inline:5px;font-size:13px}}
    nav, .target{display:flex;align-items:center;gap:5px}
    button{padding:10px 8px;font-size:14px;flex:auto}
    button:hover,button[aria-pressed=true]{background:#086a69;border-color:#086a69}
    .target{margin-top:12px;border-top:1px solid var(--line);padding-top:12px}
    .target span{font-weight:600;margin-right:6px}
    .target button[aria-pressed=true]{background:#09695e;border-color:#09695e}
    output strong{font-size:18px}output b{display:block;color:var(--accent);font-size:14px}
    small{display:block;margin-top:12px;opacity:.8}
    .lit .nerve,.lit .outline{opacity:1;stroke-dasharray:84 16}
    .local .nerve,.local .outline{stroke-dasharray:0 55 31 14}
    .lit .pulse{opacity:1;animation:travel 1.65s ease-in-out 2}
    .local .pulse{animation-name:sense;stroke-dashoffset:-81}
    .active{fill:#63fff0;stroke-width:3}
    @keyframes travel{from{stroke-dashoffset:0}to{stroke-dashoffset:-81}}
    @keyframes sense{from{stroke-dashoffset:-81}to{stroke-dashoffset:-55}}
    @media(prefers-reduced-motion:reduce){.lit .pulse{animation:none}}
    </style><script>
    const steps=${JSON.stringify(steps)}, objects=${JSON.stringify(objects)}, sides=${JSON.stringify(sides)};
    const one=s=>document.querySelector(s);
    const modes=document.querySelectorAll('nav button'), positions=document.querySelectorAll('.target button');
    function choose(mode,right){
      modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)));
      positions.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===right)));
      one('.target span').textContent=objects[+!!mode];
      const arms=mode===0?[right?6:1]:mode===1?[]:right?[6,7]:[0,1];
      document.querySelectorAll('.arm').forEach((a,i)=>{
        a.classList.toggle('lit',arms.includes(i));
        a.classList.toggle('local',mode===0);
      });
      one('.center').classList.toggle('active',mode>0);
      one('.stone').setAttribute('transform',right?'translate(338 150)':'translate(23 167)');
      one('.stone').setAttribute('opacity',mode?0:1);
      one('.crab').setAttribute('transform',right?'translate(311 113)':'translate(47 122)');
      one('.crab').setAttribute('opacity',mode?1:0);
      one('.sight').setAttribute('opacity',mode?1:0);
      one('.sight').setAttribute('d',right?'M311 113L210 84L180 92':'M47 122L150 84L180 92');
      document.querySelectorAll('.pupil').forEach(p=>p.setAttribute('transform',mode?(right?'translate(2 2)':'translate(-2 2)'):''));
      one('.links').setAttribute('opacity',mode===2?1:0);
      one('.links').setAttribute('d',right?'M197 111L180 92L198 104':'M166 112L180 92L166 104');
      one('output strong').textContent=steps[mode][1];
      one('output p').textContent=steps[mode][2];
      one('output b').textContent=sides[right]+' · '+[${JSON.stringify(t("Местна реакция", "Local response", "국소 반응"))},${JSON.stringify(t("Око → мозък", "Eye → brain", "눈 → 뇌"))},${JSON.stringify(t("Мозък + две рамена", "Brain + two arms", "뇌 + 두 팔"))}][mode];
    }
    let mode=0,right=0;
    modes.forEach((b,i)=>b.onclick=()=>choose(mode=i,right));
    positions.forEach((b,i)=>b.onclick=()=>choose(mode,right=i));
    choose(mode,right);
    </script>`
  );
}

export function memoryCanvas(t: Translate, title: string) {
  const words = [
    [t("Море", "Sea", "바다"), t("Ключ", "Key", "열쇠")],
    [t("Луна", "Moon", "달"), t("Мост", "Bridge", "다리")],
    [t("Книга", "Book", "책"), t("Лимон", "Lemon", "레몬")],
    [t("Планина", "Mountain", "산"), t("Часовник", "Clock", "시계")],
  ];
  const labels = [
    t(
      "Представи си всяка двойка като необичайна сцена. После скрий думите.",
      "Imagine an unusual scene for each pair. Then hide the words.",
      "각 단어 쌍으로 재미있는 장면을 떠올린 뒤 단어를 가리세요.",
    ),
    t("Скрий и провери", "Hide and recall", "가리고 확인하기"),
    t("Коя дума беше свързана с", "Which word went with", "짝을 이루는 단어는"),
    t("Вярно", "Correct", "정답"),
    t("Верният отговор е", "The answer is", "정답은"),
    t("Напред", "Next", "다음"),
    t("Опитай пак", "Try again", "다시 시도"),
    t(
      "Коя мислена картина ти помогна? Пробвай отново утре, без да гледаш двойките.",
      "Which mental image helped? Try again tomorrow without looking at the pairs.",
      "어떤 장면이 도움이 되었나요? 내일 단어 쌍을 보지 않고 다시 시도하세요.",
    ),
    t("Подсказка", "Hint", "힌트"),
    t("Проверка без преглед", "Recall without review", "복습 없이 확인"),
    t("Покажи вариантите", "Show choices", "선택지 보기"),
    t("Използвани подсказки", "Hints used", "사용한 힌트"),
    t("Виж двойките", "Study the pairs", "단어 쌍 보기"),
    t(
      "Запомни четири двойки думи. Ако вече ги знаеш, започни направо с проверката.",
      "Learn four word pairs. If you have tried this before, test yourself without looking at the list.",
      "단어 네 쌍을 익혀 보세요. 이미 해 봤다면 목록을 보지 않고 도전하세요.",
    ),
  ];
  return (
    frame(title, memoryArt, '<output aria-live="polite"></output><nav></nav>') +
    `
 <style>figure{background:#1e2146}.branch{opacity:.26}.linked{opacity:1}.linked path{stroke:#71e6d0;stroke-width:4}.linked circle:last-child{fill:#71e6d0}output{margin:0 0 14px}</style>
 <script>
 const pairs=${JSON.stringify(words)},labels=${JSON.stringify(labels)},out=document.querySelector('output'),nav=document.querySelector('nav');
 let order,index,score,hints;
 function shuffle(){const a=[0,1,2,3];for(let i=3;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 function line(value,tag='p'){const e=document.createElement(tag);e.textContent=value;out.append(e)}
 function action(name,fn,primary=false){const b=document.createElement('button');b.textContent=name;b.onclick=fn;if(primary)b.className='primary';nav.append(b)}
 function light(i,on){document.querySelectorAll('.branch')[i].classList.toggle('linked',on)}
 function clear(){out.replaceChildren();nav.replaceChildren()}
 function study(){clear();line(labels[0]);pairs.forEach(([a,b],i)=>{line(a+'  →  '+b);light(i,true);light(i+4,true)});action(labels[1],start,true)}
 function start(){order=shuffle();index=score=hints=0;for(let i=0;i<8;i++)light(i,false);ask()}
 function ask(){clear();if(index===4){line(score+' / 4','strong');line(labels[11]+' · '+hints);line(labels[7]);action(labels[9],start,true);action(labels[6],study);return}
 const id=order[index], [cue,answer]=pairs[id];light(id,true);line((index+1)+' / 4','strong');line(labels[2]+' «'+cue+'»?');
 action(labels[10],()=>{
 nav.replaceChildren();
 for(const i of shuffle())action(pairs[i][1],()=>{nav.replaceChildren();if(i===id){score++;light(id+4,true)}line((i===id?labels[3]:labels[4])+' · '+answer,'strong');action(labels[5],()=>{index++;ask()},true)});
 },true);
 action(labels[8],e=>{hints++;e.currentTarget.disabled=true;line(answer[0]+'…')})}
 line(labels[13]);action(labels[12],study,true);action(labels[9],start);
 </script>`
  );
}
