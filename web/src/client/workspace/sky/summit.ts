import { cloud, moon, type Scene, type SceneOptions } from "./textures";

type Color = [number, number, number];
const rgba = (color: Color, opacity: number) => `rgba(${color.join(",")},${opacity})`;
const rest = 0.5;

function ridge(u: number, seed: number, rough: number) {
  let v = 0,
    strength = 1,
    f = 0.021;
  for (let octave = 0; octave < 4; octave++) {
    const phase = (((u * f + seed * 0.37 + octave * 0.29) % 1) + 1) % 1;
    v += strength * (Math.abs(phase * 2 - 1) - 0.5);
    strength *= 0.42;
    f *= 2.3;
  }
  return v * rough;
}

/** A flag on the summit under a sun, or a moon at night, that follows the pointer. */
export function summitScene({ brush: g, width: W, height: H, dark }: SceneOptions): Scene {
  let time = 0,
    over = false,
    sun = rest,
    goal = rest;
  // The card's own background, so the scene melts into the text below it.
  const body: Color = dark ? [38, 45, 71] : [255, 255, 255];
  const peakX = W * 0.44;
  const peak = (u: number) => {
    const d = Math.abs(u - peakX);
    return 68 + d * 0.62 - Math.min(d, 40) * 0.1 + ridge(u, 1, 7) * Math.min(1, d / 14);
  };

  function mountains(shape: (u: number) => number, shift: number, top: number, color: Color, opacity: number) {
    const fill = g.createLinearGradient(0, top, 0, 142);
    fill.addColorStop(0, rgba(color, opacity));
    fill.addColorStop(1, rgba(color, 0));
    g.beginPath();
    g.moveTo(-10, 150);
    for (let u = -10; u <= W + 10; u += 1.5) g.lineTo(u, shape(u - shift));
    g.lineTo(W + 10, 150);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }

  function draw() {
    g.globalAlpha = 1;
    const sky = g.createLinearGradient(0, 0, 0, 150);
    const colors = dark ? ["#1f2642", "#303a62", "#484f7b"] : ["#b9dbf3", "#e3f0fa", "#f8f4ef"];
    [0, 0.7, 1].forEach((at, i) => sky.addColorStop(at, colors[i]));
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    if (dark) {
      g.fillStyle = "#ffffff";
      for (let i = 0; i < 70; i++) {
        const x = ((i * 0.61803) % 1) * (W + 20) - 10,
          y = ((i * 0.75488) % 1) * 92;
        if (y > 50 + Math.abs(x - peakX) * 0.5) continue;
        g.globalAlpha = 0.4 + 0.3 * Math.sin(i * 2.1 + time * 1.3);
        g.beginPath();
        g.arc(x - sun * (1 + (i % 3) * 2), y, i % 11 ? 0.45 + (i % 3) * 0.15 : 1.1, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    const x = W / 2 + sun * W * 0.36,
      y = 40 + sun * sun * 22;
    const glow = (r: number, stops: [number, string][]) => {
      const light = g.createRadialGradient(x, y, 0, x, y, r);
      for (const [at, color] of stops) light.addColorStop(at, color);
      g.fillStyle = light;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    if (dark) {
      glow(95, [
        [0, "rgba(190,210,245,0.34)"],
        [0.25, "rgba(170,195,240,0.16)"],
        [1, "rgba(150,180,235,0)"],
      ]);
      g.drawImage(moon(), x - 18, y - 18, 36, 36);
    } else {
      glow(120, [
        [0, "rgba(255,236,190,0.9)"],
        [0.24, "rgba(255,240,208,0.5)"],
        [0.6, "rgba(255,246,228,0.16)"],
        [1, "rgba(255,250,240,0)"],
      ]);
      glow(19, [
        [0, "#fff3cf"],
        [0.55, "#ffdf9c"],
        [0.9, "#ffd282"],
        [1, "rgba(255,210,130,0)"],
      ]);
    }

    mountains(
      (u) => 108 - 12 * Math.sin(u / 47 + 1.2) + ridge(u, 3, 9),
      -sun * 3,
      88,
      dark ? [104, 116, 164] : [164, 196, 220],
      dark ? 0.55 : 0.5,
    );
    mountains(peak, -sun * 7, 62, dark ? [78, 92, 138] : [124, 162, 194], dark ? 0.95 : 0.72);

    const flagX = peakX - sun * 7,
      flagY = peak(peakX) + 0.5;
    g.beginPath();
    g.moveTo(flagX, flagY);
    g.lineTo(flagX, flagY - 10);
    g.lineWidth = 1;
    g.lineCap = "round";
    g.strokeStyle = dark ? "#c9d3e8" : "#4b6484";
    g.stroke();
    g.beginPath();
    g.moveTo(flagX, flagY - 10);
    g.lineTo(flagX + 6.5, flagY - 7.6 + Math.sin(time * 3) * 0.6);
    g.lineTo(flagX, flagY - 5.2);
    g.closePath();
    g.fillStyle = dark ? "#ff9d6e" : "#ec7a3c";
    g.fill();

    // At night only a hint of the clouds is left. A wide card needs more of them to stay covered.
    const count = Math.max(26, Math.round(W / 12.4));
    g.globalAlpha = dark ? 0.07 : 0.72;
    for (let i = 0; i < count; i++) {
      const a = Math.sin(i * 127.1) * 43758.5453,
        r = a - Math.floor(a),
        near = i % 2,
        s = 22 + r * 20 + near * 8;
      const cx = -20 + (i / (count - 1)) * (W + 40) - sun * (10 + near * 9) + Math.sin(time * 0.35 + i) * 3;
      const cy = 128 + near * 13 + r * 8 - Math.sin(i * 0.55 + 0.4) * 7;
      g.drawImage(cloud(i % 5), cx - s, cy - s * 0.62, s * 2, s * 1.3);
    }
    g.globalAlpha = 1;
    // Finish above the lower edge at any height, or the scene ends in a visible line.
    const fade = g.createLinearGradient(0, H - 36, 0, H - 2);
    fade.addColorStop(0, rgba(body, 0));
    fade.addColorStop(1, rgba(body, 1));
    g.fillStyle = fade;
    g.fillRect(0, H - 36, W, 36);
  }

  return {
    move(x) {
      over = true;
      goal = Math.max(-1, Math.min(1, (x / W) * 2 - 1));
    },
    leave() {
      over = false;
      goal = rest;
    },
    step(seconds) {
      sun += (goal - sun) * (1 - Math.exp(-seconds * 3.5));
      time += seconds;
      return over || Math.abs(goal - sun) > 0.002;
    },
    settle() {
      sun = goal;
    },
    draw,
  };
}
