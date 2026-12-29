import type { Language } from "@/shared/languages";
import { flightModel } from "./orbit";

const texts = {
  bg: {
    title: "От Земята до Марс",
    tabs: ["Теория", "Симулация", "Упражнение"],
    theory: [
      ["Планетите не чакат", "Земята обикаля Слънцето за 365 дни, а Марс – за 687. Затова разстоянието между тях се променя: от около 78 до 378 милиона километра в този модел."],
      ["Целим се в бъдещето", "Полетът трае около 259 дни. Дотогава Марс изминава повече от една трета от орбитата си. Корабът трябва да лети към мястото, където Марс ще бъде."],
      ["Трансферна орбита", "Корабът тръгва от орбитата на Земята и описва половин елипса до орбитата на Марс. Този път се нарича трансфер на Хоман и изисква малко енергия."],
      ["Прозорец за изстрелване", "Планетите застават в подходящо положение приблизително веднъж на 26 месеца."],
    ],
    toSim: "Към симулацията",
    launchDay: "Ден на изстрелване", speed: "Скорост на симулацията", trajectories: "Показвай траекториите",
    launch: "Изстреляй кораба", play: "Пусни", pause: "Пауза", reset: "Начало", best: "Подходящ момент",
    distance: "Земя – Марс", elapsed: "Изминало време", travel: "Продължителност на полета", ship: "Положение на кораба",
    million: "млн. км", days: "дни", day: "Ден", ofFlight: "от пътя",
    waiting: "На Земята", flying: "В полет", arrived: "До Марс", lost: "Без среща",
    plan: "Избери ден и изстреляй кораба. Бледият кръг показва къде ще е Марс при пристигането.",
    success: "Корабът достигна Марс! Пристигна там, където планетата щеше да бъде.",
    ahead: "Марс вече е отминал напред с {n}°. Опитай с по-късен ден или избери подходящ момент.",
    behind: "Марс още не е стигнал дотам – остават му {n}°. Опитай с по-ранен ден или избери подходящ момент.",
    limits: "Опростен модел: кръгови орбити в една равнина и идеален трансфер. Дните са условни и не са прогноза за реален полет.",
    earth: "Земя", mars: "Марс", sun: "Слънце", arrival: "Марс при пристигане",
    question: "Защо трябва да изстреляме кораба към бъдещата позиция на Марс?",
    answers: [
      ["Защото Марс е по-малък от Земята.", "Размерът не променя посоката. Виж в симулацията какво прави Марс по време на полета."],
      ["Защото Марс продължава да се движи по своята орбита.", "Точно така. За около 259 дни Марс се премества с повече от една трета от орбитата си."],
      ["Защото в Космоса няма гравитация.", "Напротив – гравитацията на Слънцето извива пътя на кораба. Проследи извитата траектория в симулацията."],
      ["Защото Земята се върти около оста си.", "Въртенето дава деня и нощта. Тук е важно движението по орбитата – виж го в симулацията."],
    ],
    again: "Върни се към симулацията",
  },
  en: {
    title: "Earth to Mars",
    tabs: ["Theory", "Simulation", "Exercise"],
    theory: [
      ["The planets do not wait", "Earth goes around the Sun in 365 days and Mars in 687. So the distance between them changes: from about 78 to 378 million kilometres in this model."],
      ["Aim at the future", "The flight takes about 259 days. By then Mars has covered more than a third of its orbit. The ship has to fly to where Mars will be."],
      ["Transfer orbit", "The ship leaves Earth's orbit and follows half an ellipse to the orbit of Mars. This path is called a Hohmann transfer and needs little energy."],
      ["Launch window", "The planets line up well about once every 26 months."],
    ],
    toSim: "Go to the simulation",
    launchDay: "Launch day", speed: "Simulation speed", trajectories: "Show trajectories",
    launch: "Launch spacecraft", play: "Play", pause: "Pause", reset: "Reset", best: "Good moment",
    distance: "Earth – Mars", elapsed: "Elapsed time", travel: "Travel time", ship: "Spacecraft",
    million: "million km", days: "days", day: "Day", ofFlight: "of the way",
    waiting: "On Earth", flying: "In flight", arrived: "At Mars", lost: "Missed",
    plan: "Pick a day and launch. The faint circle shows where Mars will be on arrival.",
    success: "The spacecraft reached Mars! It arrived where the planet was going to be.",
    ahead: "Mars has already moved {n}° ahead. Try a later day or pick a good moment.",
    behind: "Mars is not there yet – it still has {n}° to go. Try an earlier day or pick a good moment.",
    limits: "A simplified model: circular orbits in one plane and an ideal transfer. The days are conditional and do not predict a real flight.",
    earth: "Earth", mars: "Mars", sun: "Sun", arrival: "Mars on arrival",
    question: "Why do we have to launch the spacecraft towards the future position of Mars?",
    answers: [
      ["Because Mars is smaller than Earth.", "Its size does not change the direction. See what Mars does during the flight in the simulation."],
      ["Because Mars keeps moving along its orbit.", "Exactly. In about 259 days Mars moves more than a third of its orbit."],
      ["Because there is no gravity in space.", "There is: the Sun's gravity bends the path of the ship. Follow the curved trajectory in the simulation."],
      ["Because Earth spins around its axis.", "Spinning gives us day and night. Here the movement along the orbit matters – watch it in the simulation."],
    ],
    again: "Back to the simulation",
  },
  ko: {
    title: "지구에서 화성으로",
    tabs: ["이론", "시뮬레이션", "연습"],
    theory: [
      ["행성은 기다려 주지 않습니다", "지구는 365일, 화성은 687일에 태양을 한 바퀴 돕니다. 그래서 두 행성 사이의 거리는 이 모델에서 약 7,800만 km에서 3억 7,800만 km까지 달라집니다."],
      ["미래의 위치를 겨냥하기", "비행에는 약 259일이 걸립니다. 그동안 화성은 궤도의 3분의 1 이상을 움직입니다. 우주선은 화성이 있게 될 곳으로 날아가야 합니다."],
      ["전이 궤도", "우주선은 지구 궤도에서 출발해 타원의 절반을 따라 화성 궤도까지 갑니다. 이 경로를 호만 전이라고 하며 에너지가 적게 듭니다."],
      ["발사 가능 시기", "두 행성은 약 26개월마다 적절한 위치에 놓입니다."],
    ],
    toSim: "시뮬레이션으로",
    launchDay: "발사일", speed: "시뮬레이션 속도", trajectories: "궤적 표시",
    launch: "우주선 발사", play: "재생", pause: "일시정지", reset: "처음으로", best: "적절한 시점",
    distance: "지구 – 화성", elapsed: "경과 시간", travel: "비행 시간", ship: "우주선 위치",
    million: "백만 km", days: "일", day: "일차", ofFlight: "진행",
    waiting: "지구", flying: "비행 중", arrived: "화성 도착", lost: "만나지 못함",
    plan: "날짜를 고르고 발사해 보세요. 희미한 원은 도착할 때 화성이 있을 위치입니다.",
    success: "우주선이 화성에 도착했습니다! 화성이 있게 될 곳에 정확히 도착했습니다.",
    ahead: "화성이 이미 {n}° 앞서 지나갔습니다. 더 늦은 날짜나 적절한 시점을 골라 보세요.",
    behind: "화성이 아직 도착하지 않았습니다. {n}° 남았습니다. 더 이른 날짜나 적절한 시점을 골라 보세요.",
    limits: "단순화한 모델입니다. 한 평면의 원 궤도와 이상적인 전이를 가정합니다. 날짜는 가상이며 실제 비행 예측이 아닙니다.",
    earth: "지구", mars: "화성", sun: "태양", arrival: "도착 시 화성",
    question: "왜 화성의 미래 위치를 향해 우주선을 발사해야 할까요?",
    answers: [
      ["화성이 지구보다 작기 때문입니다.", "크기는 방향에 영향을 주지 않습니다. 비행 중 화성의 움직임을 시뮬레이션에서 확인해 보세요."],
      ["화성이 궤도를 따라 계속 움직이기 때문입니다.", "맞습니다. 약 259일 동안 화성은 궤도의 3분의 1 이상을 움직입니다."],
      ["우주에는 중력이 없기 때문입니다.", "중력은 있습니다. 태양의 중력이 우주선의 경로를 휘게 합니다. 시뮬레이션에서 휘어진 궤적을 따라가 보세요."],
      ["지구가 자전하기 때문입니다.", "자전은 낮과 밤을 만듭니다. 여기서는 공전이 중요합니다. 시뮬레이션에서 확인해 보세요."],
    ],
    again: "시뮬레이션으로 돌아가기",
  },
} satisfies Record<Language, unknown>;

const style = `
:root{color-scheme:dark}
html,body{height:100%}
body{margin:0;font:15px/1.5 system-ui,sans-serif;color:#eceffc;background:radial-gradient(ellipse at 45% 45%,#1b2352,#0b0f26 70%);display:flex;flex-direction:column}
button,input{font:inherit;color:inherit}
nav{display:flex;gap:4px;padding:12px 16px 0}
nav button{border:0;background:none;padding:8px 14px;border-radius:9px;cursor:pointer;color:#b3bbde}
nav button[aria-selected=true]{background:#ffffff1c;color:#fff;font-weight:600}
:focus-visible{outline:2px solid #ffb27d;outline-offset:2px}
section{flex:1;min-height:0}
section[hidden]{display:none}
.read{max-width:900px;margin:auto;padding:24px 20px 90px;overflow:auto}
h1{font-size:26px;line-height:1.2;margin:0 0 18px}
h2{font-size:17px;margin:0 0 4px}
p{margin:0;color:#ced5f2}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;margin-bottom:22px}
.facts article{background:#ffffff0d;border:1px solid #ffffff1a;border-radius:14px;padding:16px}
.go,.go:hover{background:#e8703a;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-weight:600;cursor:pointer}
#sim{display:grid;grid-template-columns:minmax(0,1fr) 310px}
#sim[hidden]{display:none}
.scene{position:relative;min-height:0;margin-bottom:76px}
canvas{position:absolute;inset:0;width:100%;height:100%}
aside{padding:6px 20px 80px;overflow:auto;display:flex;flex-direction:column;gap:12px}
label{display:block;font-size:14px;color:#ced5f2}
label output{float:right;color:#fff;font-weight:600}
input[type=range]{width:100%;accent-color:#ff9660;margin:5px 0 0}
input[type=checkbox]{accent-color:#ff9660;width:17px;height:17px;vertical-align:-3px;margin:0 7px 0 0}
.row{display:flex;gap:8px;flex-wrap:wrap}
.row button{flex:1;border:1px solid #ffffff30;background:#ffffff12;border-radius:9px;padding:8px 10px;cursor:pointer;white-space:nowrap}
dl{display:grid;grid-template-columns:1fr auto;gap:5px 10px;margin:0;font-size:14px}
dt{color:#b3bbde}dd{margin:0;font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
#result{border-radius:11px;background:#ffffff10;padding:10px 12px;font-size:14px;color:#eceffc}
#result[data-ok=true]{background:#1f7a5c}#result[data-ok=false]{background:#8a4320}
small{color:#a3abd0;font-size:12.5px;line-height:1.4}
fieldset{border:0;padding:0;margin:0 0 16px;display:grid;gap:10px}
fieldset button{text-align:left;border:1px solid #ffffff2b;background:#ffffff0d;border-radius:12px;padding:13px 16px;cursor:pointer}
fieldset button[data-ok=true]{background:#1f7a5c;border-color:#48b28d}
fieldset button[data-ok=false]{background:#8a4320;border-color:#d08157}
@media(max-width:760px){body{height:auto;min-height:100%}#sim{grid-template-columns:1fr;grid-template-rows:min(82vw,380px) auto}.scene{margin:0}aside{overflow:visible}nav button{padding:8px 11px}}
`;

/** Runs inside the visualization. The parent page only hears which part was tried. */
function run(text: (typeof texts)["en"], model: ReturnType<typeof flightModel>) {
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const tell = (event: string) => parent.postMessage({ mission: event }, "*");
  const range = $<HTMLInputElement>("launch"), speed = $<HTMLInputElement>("speed"), paths = $<HTMLInputElement>("paths");
  const canvas = $<HTMLCanvasElement>("space"), pen = canvas.getContext("2d")!;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let day = 0, launched: number | null = null, playing = false, last = 0, frame = 0;

  const tabs = [...document.querySelectorAll<HTMLButtonElement>("nav button")];
  const parts = ["theory", "sim", "exercise"];
  function open(index: number) {
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      $(parts[i]).hidden = i !== index;
    });
    if (index !== 1) play(false);
    tell("open-" + parts[index]);
    draw();
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => open(i);
    tab.onkeydown = (e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? 2 : 0;
      if (step) { open((i + step) % 3); tabs[(i + step) % 3].focus(); }
    };
  });

  const chosen = () => launched ?? Number(range.value);
  const flown = () => (launched === null ? 0 : Math.min(1, Math.max(0, (day - launched) / model.duration)));
  function play(on: boolean) {
    playing = on;
    $("play").textContent = on ? text.pause : text.play;
    cancelAnimationFrame(frame);
    last = 0;
    if (on) frame = requestAnimationFrame(tick);
  }
  function tick(now: number) {
    if (last) day += (Math.min(60, now - last) / 1000) * Number(speed.value);
    last = now;
    if (launched !== null && flown() === 1) {
      day = launched + model.duration;
      play(false);
    }
    draw();
    if (playing) frame = requestAnimationFrame(tick);
  }
  document.addEventListener("visibilitychange", () => document.hidden && play(false));
  addEventListener("pagehide", () => cancelAnimationFrame(frame));

  function report() {
    const done = launched !== null && flown() === 1;
    const miss = model.miss(chosen());
    const ok = Math.abs(miss) <= model.tolerance;
    $("result").textContent = !done ? text.plan
      : ok ? text.success : (miss > 0 ? text.ahead : text.behind).replace("{n}", String(Math.round(Math.abs(miss))));
    $("result").dataset.ok = done ? String(ok) : "";
    $("launch-out").textContent = text.day + " " + Math.round(chosen());
    $("speed-out").textContent = "×" + speed.value;
    $("distance").textContent = Math.round(model.distance(day) * 149.6) + " " + text.million;
    $("elapsed").textContent = Math.round(launched === null ? day : day - launched) + " " + text.days;
    $("travel").textContent = Math.round(model.duration) + " " + text.days;
    $("ship").textContent = launched === null ? text.waiting
      : !done ? text.flying + " · " + Math.round(flown() * 100) + "% " + text.ofFlight : ok ? text.arrived : text.lost;
    range.disabled = launched !== null;
  }
  function draw() {
    report();
    const w = canvas.clientWidth, h = canvas.clientHeight, ratio = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      pen.fillStyle = "rgba(255,255,255," + (0.15 + (i % 5) * 0.1) + ")";
      pen.fillRect(((i * 0.7548777) % 1) * w, ((i * 0.5698403) % 1) * h, 1.4, 1.4);
    }
    const unit = (Math.min(w, h) / 2 - 34) / model.mars.radius;
    const at = (radius: number, angle: number): [number, number] => {
      const a = (-angle * Math.PI) / 180;
      return [w / 2 + unit * radius * Math.cos(a), h / 2 + unit * radius * Math.sin(a)];
    };
    const ring = (radius: number, color: string) => {
      pen.strokeStyle = color;
      pen.lineWidth = 1.3;
      pen.beginPath();
      pen.arc(w / 2, h / 2, radius * unit, 0, 7);
      pen.stroke();
    };
    const ball = ([x, y]: [number, number], size: number, color: string, name = "") => {
      const glow = pen.createRadialGradient(x, y, 0, x, y, size * 2.6);
      glow.addColorStop(0, color);
      glow.addColorStop(1, "transparent");
      pen.globalAlpha = 0.35;
      pen.fillStyle = glow;
      pen.beginPath(); pen.arc(x, y, size * 2.6, 0, 7); pen.fill();
      pen.globalAlpha = 1;
      pen.fillStyle = color;
      pen.beginPath(); pen.arc(x, y, size, 0, 7); pen.fill();
      pen.fillStyle = "#dfe4fb";
      pen.font = "13px system-ui";
      pen.textAlign = "center";
      if (name) pen.fillText(name, x, y + size + 17);
    };
    const launch = chosen(), now = launched === null && !playing && !day ? launch : day;
    if (paths.checked) {
      ring(1, "#6ea8ff66");
      ring(model.mars.radius, "#ff9b6b66");
      const trace = (from: number, to: number) => {
        pen.beginPath();
        for (let i = 0; i <= 80; i++) {
          const p = model.ship(launch, launch + model.duration * (from + ((to - from) * i) / 80));
          const [x, y] = at(p.radius, p.angle);
          if (i) pen.lineTo(x, y); else pen.moveTo(x, y);
        }
        pen.stroke();
      };
      pen.strokeStyle = "#ffffff80";
      pen.setLineDash([4, 7]);
      trace(0, 1);
      pen.setLineDash([]);
      if (flown()) { pen.strokeStyle = "#fff"; pen.lineWidth = 2.4; trace(0, flown()); }
      const [x, y] = at(model.mars.radius, model.marsAngle(launch + model.duration));
      pen.strokeStyle = "#ff9b6b";
      pen.setLineDash([3, 4]);
      pen.beginPath(); pen.arc(x, y, 13, 0, 7); pen.stroke();
      pen.setLineDash([]);
      pen.fillStyle = "#ffc3a4";
      pen.font = "12px system-ui";
      pen.textAlign = "center";
      if (flown() < 0.85) pen.fillText(text.arrival, Math.min(w - 66, Math.max(66, x)), y - 20);
    }
    ball([w / 2, h / 2], 15, "#ffd06b", text.sun);
    ball(at(1, model.earthAngle(now)), 9, "#5ea2ff", text.earth);
    ball(at(model.mars.radius, model.marsAngle(now)), 8, "#f2733d", text.mars);
    if (launched !== null) {
      const p = model.ship(launched, day), next = model.ship(launched, day + 2);
      const [x, y] = at(p.radius, p.angle), [nx, ny] = at(next.radius, next.angle);
      pen.save();
      pen.translate(x, y);
      pen.rotate(Math.atan2(ny - y, nx - x));
      pen.fillStyle = "#fff";
      pen.beginPath(); pen.moveTo(10, 0); pen.lineTo(-7, -6); pen.lineTo(-3, 0); pen.lineTo(-7, 6); pen.fill();
      pen.restore();
    }
  }
  function reset() {
    play(false);
    launched = null;
    day = 0;
    draw();
  }
  range.oninput = () => { day = 0; play(false); tell("changed"); draw(); };
  speed.oninput = paths.onchange = draw;
  $("play").onclick = () => {
    if (!playing && launched === null && !day) day = Number(range.value);
    if (launched === null || flown() < 1) play(!playing);
    draw();
  };
  $("reset").onclick = reset;
  $("best").onclick = () => {
    reset();
    range.value = String(Math.round(model.windowAfter(0)));
    draw();
  };
  $("go").onclick = () => {
    launched = Number(range.value);
    day = launched;
    tell("launched");
    // Without animations the result appears at once.
    if (still) { day += model.duration; draw(); } else play(true);
  };
  $("to-sim").onclick = $("again").onclick = () => open(1);
  document.querySelectorAll<HTMLButtonElement>("fieldset button").forEach((button, i) => {
    button.onclick = () => {
      document.querySelectorAll<HTMLButtonElement>("fieldset button").forEach((other) => delete other.dataset.ok);
      button.dataset.ok = String(i === 1);
      $("feedback").textContent = text.answers[i][1];
      $("again").hidden = i === 1;
      tell(i === 1 ? "solved" : "answered");
    };
  });
  addEventListener("resize", draw);
  draw();
}

/** The complete page of the visualization. It has no outside resources. */
export function simulationSource(language: Language) {
  const text = texts[language];
  const theory = text.theory.map(([name, body]) => `<article><h2>${name}</h2><p>${body}</p></article>`).join("");
  const control = (id: string, name: string, min: number, max: number, value: number, step: number) =>
    `<label>${name} <output id="${id}-out"></output><input type="range" id="${id}" min="${min}" max="${max}" value="${value}" step="${step}"></label>`;
  return `<!doctype html>
<html lang="${language}"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>${text.title}</title><style>${style}</style></head><body>
<nav role="tablist" aria-label="${text.title}">${text.tabs.map((name, i) => `<button type="button" role="tab" aria-selected="${!i}"${i ? ' tabindex="-1"' : ""}>${name}</button>`).join("")}</nav>
<section id="theory" role="tabpanel" class="read"><h1>${text.title}</h1><div class="facts">${theory}</div><button type="button" class="go" id="to-sim">${text.toSim}</button></section>
<section id="sim" role="tabpanel" hidden><div class="scene"><canvas id="space" role="img" aria-label="${text.title}"></canvas></div>
<aside>${control("launch", text.launchDay, 0, 780, 60, 1)}
<div class="row"><button type="button" class="go" id="go">${text.launch}</button></div>
<div class="row"><button type="button" id="play">${text.play}</button><button type="button" id="reset">${text.reset}</button><button type="button" id="best">${text.best}</button></div>
<div id="result" role="status"></div>
<dl><dt>${text.distance}</dt><dd id="distance"></dd><dt>${text.elapsed}</dt><dd id="elapsed"></dd><dt>${text.travel}</dt><dd id="travel"></dd><dt>${text.ship}</dt><dd id="ship"></dd></dl>
${control("speed", text.speed, 10, 120, 40, 10)}
<label><input type="checkbox" id="paths" checked>${text.trajectories}</label>
<small>${text.limits}</small></aside></section>
<section id="exercise" role="tabpanel" class="read" hidden><h1>${text.question}</h1><fieldset>${text.answers.map(([answer]) => `<button type="button">${answer}</button>`).join("")}</fieldset>
<p id="feedback" role="status"></p><p><button type="button" class="go" id="again" hidden>${text.again}</button></p></section>
<script>(${run})(${JSON.stringify(text)},(${flightModel})())</script></body></html>`;
}
