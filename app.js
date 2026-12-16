"use strict";
const $ = (id) => document.getElementById(id);
const stage = $("stage"), canvas = $("canvas"), ctx = canvas.getContext("2d"), overlay = $("overlay"), toolbar = $("toolbar");

const COLORS = ["#000000", "#ffffff", "#ff0000", "#00ff00", "#0000ff", "#ffff00", "#00ffff", "#ff00ff", "#808080"];
let current = null, cleanup = null, colorIdx = 0, hideTimer = null;

function size() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
const contrast = (hex) => (parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11) > 128 ? "#000" : "#fff";

function fill(color, text) {
  ctx.fillStyle = color; ctx.fillRect(0, 0, innerWidth, innerHeight);
  overlay.style.color = contrast(color); overlay.style.textShadow = "none";
  overlay.textContent = text || "";
}

const tests = {
  colors: {
    name: "🎨 Colores / píxeles muertos",
    start() {
      const draw = () => fill(COLORS[colorIdx], `Toca para cambiar color (${colorIdx + 1}/${COLORS.length})\nBusca píxeles muertos, manchas o tintes`);
      draw();
      return on(canvas, "click", () => { colorIdx = (colorIdx + 1) % COLORS.length; draw(); });
    },
  },
  gradient: {
    name: "🌈 Degradados / banding",
    start() {
      const draw = () => {
        const w = innerWidth, h = innerHeight, bands = ["#fff", "#f00", "#0f0", "#00f"];
        bands.forEach((c, i) => {
          const g = ctx.createLinearGradient(0, 0, w, 0);
          g.addColorStop(0, "#000"); g.addColorStop(1, c);
          ctx.fillStyle = g; ctx.fillRect(0, (h / 4) * i, w, h / 4);
        });
        overlay.textContent = "Los degradados deben verse suaves, sin escalones";
        overlay.style.color = "#fff";
      };
      draw();
      return on(window, "resize", () => { size(); draw(); });
    },
  },
  touch: {
    name: "👆 Multitáctil",
    start() {
      const pts = new Map();
      const draw = () => {
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, innerWidth, innerHeight);
        pts.forEach((p, id) => {
          ctx.fillStyle = `hsl(${(id * 67) % 360},90%,55%)`;
          ctx.beginPath(); ctx.arc(p.x, p.y, 40, 0, 7); ctx.fill();
        });
        overlay.style.color = "#fff";
        overlay.textContent = `Puntos simultáneos: ${pts.size}\nMáximo detectado: ${max}`;
      };
      let max = 0;
      const set = (e) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); max = Math.max(max, pts.size); draw(); };
      const del = (e) => { pts.delete(e.pointerId); draw(); };
      draw();
      return all(on(canvas, "pointerdown", set), on(canvas, "pointermove", (e) => pts.has(e.pointerId) && set(e)),
        on(canvas, "pointerup", del), on(canvas, "pointercancel", del));
    },
  },
  draw: {
    name: "✏️ Dibujo (cobertura táctil)",
    start() {
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, innerWidth, innerHeight);
      overlay.style.color = "#888"; overlay.textContent = "Dibuja por toda la pantalla, sobre todo en bordes y esquinas";
      const last = new Map();
      const move = (e) => {
        const l = last.get(e.pointerId);
        if (!l) return;
        ctx.strokeStyle = "#0f0"; ctx.lineWidth = 6 + (e.pressure || 0) * 10; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(e.clientX, e.clientY); ctx.stroke();
        last.set(e.pointerId, { x: e.clientX, y: e.clientY });
      };
      return all(on(canvas, "pointerdown", (e) => { overlay.textContent = ""; last.set(e.pointerId, { x: e.clientX, y: e.clientY }); move(e); }),
        on(canvas, "pointermove", move), on(canvas, "pointerup", (e) => last.delete(e.pointerId)));
    },
  },
  grid: {
    name: "▦ Cuadrícula / geometría",
    start() {
      const draw = () => {
        const w = innerWidth, h = innerHeight;
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += 40) { ctx.beginPath(); ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, h); ctx.stroke(); }
        for (let y = 0; y <= h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(w, y + .5); ctx.stroke(); }
        ctx.strokeStyle = "#f00"; ctx.lineWidth = 4; ctx.strokeRect(2, 2, w - 4, h - 4);
        ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 3, 0, 7); ctx.stroke();
        overlay.style.color = "#fff";
        overlay.textContent = `${innerWidth}×${innerHeight} CSS px\nLos cuadros deben ser cuadrados; el borde rojo visible en los 4 lados`;
      };
      draw();
      return on(window, "resize", () => { size(); draw(); });
    },
  },
  brightness: {
    name: "💡 Brillo / contraste",
    start() {
      let v = 0;
      const draw = () => {
        const g = `rgb(${v},${v},${v})`; fill(g, `Nivel ${Math.round((v / 255) * 100)}%\nToca: +10%  ·  Mantén: reiniciar`);
      };
      draw();
      let t;
      return all(on(canvas, "pointerdown", () => { t = setTimeout(() => { v = 0; draw(); t = 0; }, 600); }),
        on(canvas, "pointerup", () => { if (t) { clearTimeout(t); v = (v + 26) % 281; v = Math.min(v, 255); draw(); } }));
    },
  },
  sensors: {
    name: "🧭 Sensores (giro/acel.)",
    start() {
      overlay.style.color = "#fff";
      const data = { a: null, o: null };
      const show = () => {
        const f = (n) => (n == null ? "–" : n.toFixed(1));
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, innerWidth, innerHeight);
        if (data.a) {
          ctx.fillStyle = "#0f0"; ctx.beginPath();
          ctx.arc(innerWidth / 2 + (data.a.x || 0) * -20, innerHeight / 2 + (data.a.y || 0) * 20, 30, 0, 7); ctx.fill();
        }
        overlay.textContent = `Aceleración (m/s²)\nx ${f(data.a?.x)}  y ${f(data.a?.y)}  z ${f(data.a?.z)}\n\nOrientación (°)\nα ${f(data.o?.alpha)}  β ${f(data.o?.beta)}  γ ${f(data.o?.gamma)}\n\nInclina y gira el teléfono`;
      };
      const dm = (e) => { data.a = e.accelerationIncludingGravity; show(); };
      const dor = (e) => { data.o = e; show(); };
      const attach = () => { window.addEventListener("devicemotion", dm); window.addEventListener("deviceorientation", dor); };
      show();
      const needsPerm = typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function";
      if (needsPerm) {
        const b = document.createElement("button");
        b.textContent = "Permitir sensores";
        b.style.cssText = "position:absolute;bottom:20%;pointer-events:auto";
        b.onclick = async () => { if ((await DeviceMotionEvent.requestPermission()) === "granted") { attach(); b.remove(); } };
        overlay.appendChild(b);
      } else attach();
      return () => { window.removeEventListener("devicemotion", dm); window.removeEventListener("deviceorientation", dor); };
    },
  },
  audio: {
    name: "🔊 Altavoz / audio",
    start() {
      fill("#111", "Toca para tono (stereo: izquierda / derecha / ambos)\n");
      overlay.style.color = "#fff";
      let ac, n = 0;
      return on(canvas, "click", () => {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null;
        const pans = [-1, 1, 0], names = ["izquierda", "derecha", "ambos"];
        o.frequency.value = 440 * Math.pow(2, n / 3);
        g.gain.value = 0.3; o.connect(g);
        if (p) { p.pan.value = pans[n % 3]; g.connect(p); p.connect(ac.destination); } else g.connect(ac.destination);
        o.start(); o.stop(ac.currentTime + 0.8);
        overlay.textContent = `Reproduciendo: ${names[n % 3]}\nToca de nuevo para el siguiente`;
        n++;
      });
    },
  },
  vibration: {
    name: "📳 Vibración",
    start() {
      const ok = "vibrate" in navigator;
      fill("#111", ok ? "Toca para vibrar" : "Vibración no soportada por este navegador");
      overlay.style.color = "#fff";
      return on(canvas, "click", () => ok && navigator.vibrate([200, 100, 200, 100, 500]));
    },
  },
  camera: {
    name: "📷 Cámara",
    start() {
      const v = document.createElement("video");
      v.autoplay = v.playsInline = v.muted = true;
      v.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover";
      stage.insertBefore(v, overlay);
      let stream, facing = "environment";
      const run = async () => {
        stream && stream.getTracks().forEach((t) => t.stop());
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false });
          v.srcObject = stream; overlay.textContent = "";
        } catch (e) { overlay.style.color = "#f66"; overlay.textContent = "No se pudo abrir la cámara: " + e.message; }
      };
      run();
      const off = on(overlay, "dblclick", () => {});
      const sw = on(canvas, "click", () => { facing = facing === "user" ? "environment" : "user"; run(); });
      return () => { stream && stream.getTracks().forEach((t) => t.stop()); v.remove(); off(); sw(); };
    },
  },
  network: {
    name: "🌐 Prueba de red",
    start() {
      fill("#111", ""); overlay.style.color = "#fff";
      let alive = true, lines = [];
      const net = navigator.connection;
      const show = () => { overlay.textContent = lines.join("\n"); };
      const base = "https://speed.cloudflare.com/__down?bytes=";
      const run = async () => {
        lines = [`En línea: ${navigator.onLine ? "sí" : "no"}`,
          net ? `Conexión: ${{ wifi: "Wi‑Fi", cellular: "Datos móviles", ethernet: "Ethernet", bluetooth: "Bluetooth", none: "ninguna" }[net.type] || "no informada"} · calidad ${net.effectiveType || "?"} · estimado ${net.downlink || "?"} Mbps` : "Tipo de red: no disponible",
          "Nota: la web no puede detectar la SIM. Sin SIM, prueba con Wi‑Fi."];
        show();
        try {
          const p = [];
          for (let i = 0; i < 4; i++) { const t = performance.now(); await fetch(base + "0&r=" + Math.random(), { cache: "no-store" }); p.push(performance.now() - t); }
          lines.push(`Latencia: ${Math.round(Math.min(...p))} ms (mín.) · ${Math.round(p.reduce((a, b) => a + b) / p.length)} ms (prom.)`);
          show();
          lines.push("Midiendo descarga…"); show();
          const t = performance.now();
          const buf = await (await fetch(base + "10000000&r=" + Math.random(), { cache: "no-store" })).arrayBuffer();
          const mbps = (buf.byteLength * 8) / ((performance.now() - t) / 1000) / 1e6;
          lines[lines.length - 1] = `Descarga: ${mbps.toFixed(1)} Mbps`;
        } catch (e) { lines.push("Error en la prueba (¿sin internet?): " + e.message); }
        lines.push("\nToca para repetir"); if (alive) show();
      };
      run();
      const off = on(canvas, "click", run);
      return () => { alive = false; off(); };
    },
  },
  battery: {
    name: "🔋 Batería / red",
    start() {
      fill("#111", "Consultando…"); overlay.style.color = "#fff";
      const net = navigator.connection;
      const render = (b) => {
        overlay.textContent = [
          b ? `Batería: ${Math.round(b.level * 100)}% ${b.charging ? "(cargando)" : ""}` : "Batería: API no disponible",
          `En línea: ${navigator.onLine ? "sí" : "no"}`,
          net ? `Red: ${net.effectiveType || "?"} · ${net.downlink || "?"} Mbps` : "Red: API no disponible",
        ].join("\n");
      };
      if (navigator.getBattery) navigator.getBattery().then((b) => { render(b); b.onlevelchange = b.onchargingchange = () => render(b); });
      else render(null);
      return () => {};
    },
  },
};

function on(el, ev, fn, opt) { el.addEventListener(ev, fn, opt); return () => el.removeEventListener(ev, fn, opt); }
function all(...fns) { return () => fns.forEach((f) => f()); }

function open(id) {
  if (!tests[id]) return;
  close(true);
  current = id;
  $("menu").hidden = true; stage.hidden = false;
  size(); overlay.textContent = ""; ctx.clearRect(0, 0, innerWidth, innerHeight);
  cleanup = tests[id].start();
  history.replaceState(null, "", location.pathname + location.search + "#test=" + id);
  poke();
}
function close(keepStage) {
  cleanup && cleanup(); cleanup = null; current = null;
  overlay.textContent = ""; overlay.style.color = "";
  if (!keepStage) { stage.hidden = true; $("menu").hidden = false; history.replaceState(null, "", location.pathname + location.search); }
}
function step(d) {
  const ids = Object.keys(tests);
  open(ids[(ids.indexOf(current) + d + ids.length) % ids.length]);
}

async function fullscreen() {
  const d = document;
  try {
    if (d.fullscreenElement || d.webkitFullscreenElement) await (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else {
      const el = d.documentElement;
      await (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock("any").catch(() => {});
    }
  } catch (e) { alert("Tu navegador no permite pantalla completa aquí (en iPhone: Compartir → Añadir a pantalla de inicio)."); }
}

function shareUrl() {
  const base = location.origin + location.pathname;
  return base + (current ? "#test=" + current : "");
}
async function share() {
  const url = shareUrl();
  const out = $("share-out");
  out.hidden = false; out.textContent = url;
  try { await navigator.clipboard.writeText(url); out.textContent = url + "  ✓ copiado"; } catch (_) {}
  if (navigator.share) navigator.share({ title: "Prueba Tester", url }).catch(() => {});
}

function poke() {
  toolbar.classList.remove("hide");
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => toolbar.classList.add("hide"), 3000);
}

function info() {
  const rows = {
    "Pantalla": `${screen.width}×${screen.height} (${Math.round(screen.width * devicePixelRatio)}×${Math.round(screen.height * devicePixelRatio)} px físicos)`,
    "Ventana": `${innerWidth}×${innerHeight}`,
    "Densidad (DPR)": devicePixelRatio,
    "Profundidad de color": screen.colorDepth + " bits",
    "Táctil máx.": navigator.maxTouchPoints,
    "Idioma": navigator.language,
    "CPU núcleos": navigator.hardwareConcurrency || "?",
    "Memoria": navigator.deviceMemory ? navigator.deviceMemory + " GB" : "?",
    "Plataforma": navigator.platform,
    "Navegador": navigator.userAgent,
  };
  $("info").innerHTML = Object.entries(rows).map(([k, v]) => `<div><b>${k}:</b> ${String(v).replace(/</g, "&lt;")}</div>`).join("");
}

const MANUAL = {
  buttons: "🔘 Botones físicos: encendido, volumen +/−",
  mic: "🎤 Micrófono: graba una nota de voz y escúchala",
  call: "📞 Llamada, SIM y señal móvil (omitir si no hay SIM)",
  wifi: "📶 Wi‑Fi y Bluetooth conectan bien",
  charge: "⚡ Puerto de carga y carga rápida",
  fingerprint: "🔐 Huella / reconocimiento facial",
  gps: "📍 GPS: ubicación correcta en un mapa",
  flash: "🔦 Linterna / flash de la cámara",
  speaker: "📢 Altavoz de llamada (auricular) y jack/USB audio",
  heat: "🌡️ Sin calentamiento anormal ni golpes/rayones",
};
const results = JSON.parse(localStorage.getItem("pt-results") || "{}");
function mark(id, val) { results[id] = val; localStorage.setItem("pt-results", JSON.stringify(results)); renderList(); }
function renderList() {
  const row = (id, label, canRun) => `<div class="item ${results[id] || ""}"><span class="lbl">${label}</span>
    ${canRun ? `<button data-run="${id}">Probar</button>` : ""}<button data-ok="${id}">✅</button><button data-bad="${id}">❌</button></div>`;
  const ids = [...Object.keys(tests), ...Object.keys(MANUAL)];
  const done = ids.filter((i) => results[i]).length, bad = ids.filter((i) => results[i] === "bad").length;
  $("tests").innerHTML = `<div class="summary">Progreso: ${done}/${ids.length} · Fallos: ${bad} <button data-reset="1">Reiniciar</button></div>
    <h3>Pruebas en pantalla</h3>${Object.entries(tests).map(([i, t]) => row(i, t.name, true)).join("")}
    <h3>Pruebas manuales</h3>${Object.entries(MANUAL).map(([i, l]) => row(i, l, false)).join("")}`;
}
$("tests").addEventListener("click", (e) => {
  const d = e.target.dataset;
  if (d.run) open(d.run); else if (d.ok) mark(d.ok, "ok"); else if (d.bad) mark(d.bad, "bad");
  else if (d.reset && confirm("¿Borrar resultados?")) { for (const k in results) delete results[k]; mark("_", undefined); }
});
renderList();
$("btn-fs").onclick = $("t-fs").onclick = fullscreen;
$("btn-share").onclick = $("t-share").onclick = share;
$("t-back").onclick = () => close();
$("t-ok").onclick = () => { mark(current, "ok"); step(1); };
$("t-bad").onclick = () => { mark(current, "bad"); step(1); };
$("t-prev").onclick = () => step(-1);
$("t-next").onclick = () => step(1);
stage.addEventListener("pointerdown", poke);
addEventListener("resize", () => { if (current && !["gradient", "grid"].includes(current)) size(); info(); });
addEventListener("hashchange", route);

function route() {
  const m = location.hash.match(/test=(\w+)/);
  if (m && tests[m[1]]) open(m[1]); else if (current) close();
}
info();
route();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});

function luhn(n) {
  let sum = 0;
  for (let i = 0; i < n.length; i++) {
    let d = +n[n.length - 1 - i];
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}
$("imei-in").addEventListener("input", (e) => {
  const v = e.target.value.replace(/\D/g, "").slice(0, 15);
  e.target.value = v;
  const out = $("imei-out"), a = $("imei-a"), b = $("imei-b");
  if (v.length < 15) { out.textContent = v ? `Faltan ${15 - v.length} dígitos` : ""; a.removeAttribute("href"); b.removeAttribute("href"); return; }
  out.textContent = luhn(v) ? "✅ IMEI con formato válido. Verifica ahora el reporte en los enlaces." : "❌ IMEI inválido (revisa los dígitos).";
  a.href = "https://www.imei.info/?imei=" + v;
  b.href = "https://www.google.com/search?q=" + encodeURIComponent("consultar IMEI reporte de robo registro oficial");
});
