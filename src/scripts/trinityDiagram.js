// The original motion ran at 30 frames per second. Keep its pace in seconds
// while drawing once per display refresh, including on high-refresh screens.
const outerNodes = [
  { id: "software", angle: (-5 * Math.PI) / 6, phase: 0.2 },
  { id: "commons", angle: -Math.PI / 6, phase: 2.1 },
  { id: "community", angle: Math.PI / 2, phase: 4.2 },
];

const bands = [
  ["software", "commons", "p5.book, p5.export, p5.zine", 27],
  ["commons", "community", "Co-Assembly, Source Code Print, Shared Publishing", 22.5],
  ["community", "software", "Pratt, Workshops, Processing Community Day", 25.5],
  ["munus", "software", "Develop, Research, Hack", -13.2],
  ["munus", "commons", "Publish, Archive, Distribute", -11.7],
  ["munus", "community", "Organize, Facilitate, Collaborate", -12.6],
];

// Rasterize each repeating line once. Constant letter spacing prevents the
// scrolling text from jumping as the endpoints move towards the viewer.
function makeStrip(text, outer, width) {
  const strip = document.createElement("canvas");
  const ink = strip.getContext("2d");
  const phrase = text + "    ";
  const font = `${width * (outer ? 0.05 : 0.0475)}px "Be Vietnam Pro", sans-serif`;
  ink.font = font;
  const period = ink.measureText(phrase).width;
  const copies = Math.ceil(width / period) + 1;
  strip.width = Math.ceil(period * copies * 2);
  strip.height = Math.ceil(width * 0.18);
  ink.scale(2, 2);
  ink.font = font;
  ink.textBaseline = "middle";
  ink.fillStyle = outer ? "white" : "black";
  for (let i = 0; i < copies; i++) {
    ink.fillText(phrase, i * period, strip.height / 4);
  }
  return { strip, period };
}

function createTrinitySketch(container) {
  const wrapper = container.parentElement;
  const links = [...wrapper.querySelectorAll("[data-trinity-link]")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;
  container.append(canvas);

  let width, height, strips;
  let seconds = 0;
  let pointerX = 0, pointerY = 0;
  let targetX = 0, targetY = 0;
  let visible = false;
  let animation;
  let lastTime;

  function positions() {
    const rotation = 0.06 * Math.sin(seconds * 0.42) + pointerX * 0.14;
    const orbitRadius = (0.33 / Math.cos(Math.PI / 6)) * (1 + 0.02 * Math.sin(seconds * 0.6));
    let top = Infinity, bottom = -Infinity;
    function project(x, y, depth, radius) {
      const scale = 2 / (2 - depth);
      const size = width * scale;
      top = Math.min(top, (y - radius) * size);
      bottom = Math.max(bottom, (y + radius) * size);
      return { x: width / 2 + x * size, y: y * size, radius: radius * size };
    }

    const nodes = {
      munus: project(
        Math.sin(seconds * 0.72) * 0.0045 - pointerX * 0.01,
        Math.cos(seconds * 0.66) * 0.0045 - pointerY * 0.012,
        (Math.sin(seconds * 0.51 + 1.2) - pointerY * 0.35) * 0.022,
        0.11625,
      ),
    };
    for (const { id, angle, phase } of outerNodes) {
      const x = Math.cos(angle + rotation);
      const y = Math.sin(angle + rotation);
      nodes[id] = project(
        x * orbitRadius,
        y * orbitRadius + pointerY * 0.018,
        Math.sin(seconds * 0.54 + phase) * 0.04 + (x * pointerX - y * pointerY) * 0.02,
        0.125,
      );
    }
    // Center the visible edges of the moving circles, including their clickable labels.
    const offsetY = (height - top - bottom) / 2;
    for (const id in nodes) nodes[id].y += offsetY;
    return nodes;
  }

  function drawBand(a, b, outer, speed, index) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const thickness = width * 0.15;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = "white";
    ctx.fillRect(0, -thickness / 2, length, thickness);
    if (outer) {
      const inside = thickness - width * 0.0096;
      ctx.fillStyle = "black";
      ctx.fillRect(0, -inside / 2, length, inside);
    }

    const { strip, period } = strips[index];
    const offset = ((seconds * speed) % period + period) % period;
    const baseline = index * (outer ? 0.9 : 0.69);
    ctx.beginPath();
    ctx.rect(0, -thickness / 2, length, thickness);
    ctx.clip();
    ctx.drawImage(strip, -offset, baseline - strip.height / 4, strip.width / 2, strip.height / 2);
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, width, height);
    const nodes = positions();
    bands.forEach(([from, to, , speed], index) => {
      drawBand(nodes[from], nodes[to], from !== "munus", speed, index);
    });

    ctx.fillStyle = "black";
    ctx.strokeStyle = "white";
    ctx.lineWidth = width * 0.0048;
    for (const link of links) {
      const id = link.dataset.trinityLink;
      const { x, y, radius } = nodes[id];
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Keep the label and its native hit target together without relayout.
      link.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    }
  }

  function frame(now) {
    const dt = lastTime == null ? 0 : Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    seconds += dt;
    const ease = 1 - Math.exp(-2.5 * dt);
    pointerX += (targetX - pointerX) * ease;
    pointerY += (targetY - pointerY) * ease;
    draw();
    animation = requestAnimationFrame(frame);
  }

  function updatePlayback() {
    cancelAnimationFrame(animation);
    lastTime = undefined;
    if (visible && width && !document.hidden && !reduced.matches) {
      animation = requestAnimationFrame(frame);
    }
  }

  function resize() {
    width = container.clientWidth;
    height = container.clientHeight;
    if (!width || !height) return updatePlayback();
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    strips = bands.map(([from, , text]) => makeStrip(text, from !== "munus", width));
    draw();
    container.dataset.drawn = "";
    updatePlayback();
  }

  function follow(event) {
    if (reduced.matches || event.pointerType === "touch") return;
    const bounds = container.getBoundingClientRect();
    targetX = 2 * (event.clientX - bounds.left) / bounds.width - 1;
    targetY = 2 * (event.clientY - bounds.top) / bounds.height - 1;
  }

  function reset() {
    targetX = targetY = 0;
  }

  const size = new ResizeObserver(resize);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  });
  size.observe(container);
  visibility.observe(container);
  wrapper.addEventListener("pointermove", follow);
  wrapper.addEventListener("pointerleave", reset);
  reduced.addEventListener("change", updatePlayback);
  document.addEventListener("visibilitychange", updatePlayback);
  document.fonts.ready.then(() => {
    if (container.isConnected) resize();
  });

  document.addEventListener("astro:before-swap", () => {
    cancelAnimationFrame(animation);
    size.disconnect();
    visibility.disconnect();
    reduced.removeEventListener("change", updatePlayback);
    document.removeEventListener("visibilitychange", updatePlayback);
  }, { once: true });
}

function initTrinityDiagrams() {
  document.querySelectorAll("[data-trinity-sketch]").forEach((container) => {
    if (!container.querySelector("canvas")) createTrinitySketch(container);
  });
}

initTrinityDiagrams();
document.addEventListener("astro:page-load", initTrinityDiagrams);
