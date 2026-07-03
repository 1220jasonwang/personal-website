const canvas = document.querySelector("#starfield");
const ctx = canvas.getContext("2d");
const trailCanvas = document.querySelector("#cursorTrail");
const trailCtx = trailCanvas.getContext("2d");
const form = document.querySelector("#contactForm");
const statusText = document.querySelector("#formStatus");
const cursorGlow = document.querySelector(".cursor-glow");
const pointerRipple = document.querySelector(".pointer-ripple");
const bgVideo = document.querySelector(".site-bg-video");
const navLinks = [...document.querySelectorAll(".nav-links a")];
const themeToggle = document.querySelector(".theme-toggle");
const cubeStage = document.querySelector(".creator-cube-stage");
const creatorCube = document.querySelector(".creator-cube");
const cubeScene = document.querySelector(".cube-scene");
const cubeReload = document.querySelector(".cube-reload");
const skillCards = [...document.querySelectorAll(".skill-card")];
const projectCards = [...document.querySelectorAll(".project-card")];
const modal = document.querySelector("#projectModal");
const modalTitle = document.querySelector("#modalTitle");
const modalTag = document.querySelector("#modalTag");
const modalBody = document.querySelector("#modalBody");
const modalHighlights = document.querySelector("#modalHighlights");

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const projectDetails = {
  "llm-evaluation": {
    tag: "LLM Evaluation",
    title: "中文大模型回答质量评估",
    body: "围绕真实业务问题建立回答质量评估框架，覆盖事实准确性、指令遵循、语气一致性和安全边界，帮助团队更快定位模型输出风险。",
    highlights: ["评分表设计", "错误样例库", "人工评估流程"],
  },
  "prompt-system": {
    tag: "Prompt System",
    title: "客服场景提示词体系",
    body: "为客服知识问答场景搭建可复用提示词结构，拆分角色、上下文、工具调用和升级转人工策略，让模型输出更稳定。",
    highlights: ["角色设定", "拒答策略", "知识调用"],
  },
  "data-pipeline": {
    tag: "Data Pipeline",
    title: "训练数据清洗与标签规范",
    body: "梳理原始语料、标签层级和质量检查标准，将复杂人工判断转化为可协作、可复盘的训练数据流程。",
    highlights: ["标签体系", "数据清洗", "团队协同"],
  },
};

let stars = [];
let ripples = [];
let exhaustParticles = [];
let width = 0;
let height = 0;
let pointer = { x: 0, y: 0, px: 0, py: 0, active: false, vx: -1, vy: 0, speed: 0, lastMove: 0 };
let cubeDrag = {
  active: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  baseTransform: "",
  currentX: 0,
  currentY: 0,
  targetX: 0,
  targetY: 0,
  frame: 0,
  resumeTimer: 0,
};
let cubeAuto = { frame: 0, baseTransform: "", startTime: 0 };
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

function requestNebulaPlayback() {
  if (!bgVideo) return;

  bgVideo.muted = true;
  bgVideo.loop = true;
  bgVideo.playsInline = true;

  const playRequest = bgVideo.play();
  if (playRequest && typeof playRequest.catch === "function") {
    playRequest.catch(() => {
      document.body.classList.remove("bg-video-ready");
    });
  }
}

function initNebulaBackground() {
  if (!bgVideo) return;

  const markReady = () => document.body.classList.add("bg-video-ready");
  const markFallback = () => document.body.classList.remove("bg-video-ready");

  bgVideo.addEventListener("playing", markReady);
  bgVideo.addEventListener("canplay", requestNebulaPlayback);
  bgVideo.addEventListener("pause", () => {
    if (!document.hidden) requestNebulaPlayback();
  });
  bgVideo.addEventListener("error", markFallback);

  window.addEventListener("pageshow", requestNebulaPlayback);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    requestNebulaPlayback();
  });

  ["pointerdown", "touchstart", "keydown"].forEach((eventName) => {
    window.addEventListener(eventName, requestNebulaPlayback, { passive: true, once: true });
  });

  requestNebulaPlayback();
}

function resizeCanvas() {
  width = window.innerWidth;
  height = window.innerHeight;
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * pixelRatio);
  canvas.height = Math.floor(height * pixelRatio);
  trailCanvas.width = Math.floor(width * pixelRatio);
  trailCanvas.height = Math.floor(height * pixelRatio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  trailCanvas.style.width = `${width}px`;
  trailCanvas.style.height = `${height}px`;
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  trailCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  const count = Math.min(width < 720 ? 90 : 220, Math.floor((width * height) / 7200));
  stars = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    radius: Math.random() * 1.5 + 0.25,
    speed: Math.random() * 0.2 + 0.04,
    drift: Math.random() * 0.18 - 0.09,
    opacity: Math.random() * 0.72 + 0.22,
  }));
}

function drawStars() {
  ctx.clearRect(0, 0, width, height);

  for (const star of stars) {
    const dx = pointer.x - star.x;
    const dy = pointer.y - star.y;
    const distance = Math.hypot(dx, dy);
    const influence = pointer.active ? Math.max(0, 1 - distance / 180) : 0;

    star.x += star.drift - dx * influence * 0.002;
    star.y += star.speed - dy * influence * 0.002;

    if (star.y > height + 6) star.y = -6;
    if (star.x > width + 6) star.x = -6;
    if (star.x < -6) star.x = width + 6;

    ctx.beginPath();
    ctx.fillStyle = `rgba(220, 248, 255, ${star.opacity + influence * 0.3})`;
    ctx.arc(star.x, star.y, star.radius + influence * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!reduceMotion) requestAnimationFrame(drawStars);
}

function drawExhaust() {
  trailCtx.clearRect(0, 0, width, height);

  const recentlyMoved = performance.now() - pointer.lastMove < 260;
  if (pointer.active && recentlyMoved) {
    emitExhaust(pointer.x, pointer.y, pointer.vx, pointer.vy, pointer.speed * 0.7);
  }

  // Aurora exhaust particles: bright near cursor, wider and softer toward the tail.
  for (const particle of exhaustParticles) {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.life -= particle.decay;
    particle.radius += particle.expand;

    const alpha = Math.max(0, particle.life);
    const glow = trailCtx.createRadialGradient(
      particle.x,
      particle.y,
      0,
      particle.x,
      particle.y,
      particle.radius * 3.2
    );
    glow.addColorStop(0, `rgba(245, 255, 255, ${alpha * 0.9})`);
    glow.addColorStop(0.28, `rgba(101, 228, 255, ${alpha * 0.5})`);
    glow.addColorStop(0.62, `rgba(167, 139, 250, ${alpha * 0.22})`);
    glow.addColorStop(1, "rgba(101, 228, 255, 0)");
    trailCtx.beginPath();
    trailCtx.fillStyle = glow;
    trailCtx.arc(particle.x, particle.y, particle.radius * 3.2, 0, Math.PI * 2);
    trailCtx.fill();
  }
  exhaustParticles = exhaustParticles.filter((particle) => particle.life > 0);

  if (!reduceMotion) requestAnimationFrame(drawExhaust);
}

function drawRipples() {
  for (const ripple of ripples) {
    ripple.radius += 1.4;
    ripple.alpha -= 0.012;
    ctx.beginPath();
    ctx.strokeStyle = `rgba(101, 228, 255, ${Math.max(0, ripple.alpha)})`;
    ctx.lineWidth = 1;
    ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ripples = ripples.filter((ripple) => ripple.alpha > 0);
}

function movePointer(event) {
  const previousX = pointer.x || event.clientX;
  const previousY = pointer.y || event.clientY;
  const dx = event.clientX - previousX;
  const dy = event.clientY - previousY;
  const speed = Math.min(34, Math.hypot(dx, dy));
  const directionX = speed > 0.5 ? -dx / speed : pointer.vx;
  const directionY = speed > 0.5 ? -dy / speed : pointer.vy;

  pointer = {
    x: event.clientX,
    y: event.clientY,
    px: previousX,
    py: previousY,
    active: true,
    vx: directionX,
    vy: directionY,
    speed,
    lastMove: performance.now(),
  };

  cursorGlow.style.opacity = "1";
  cursorGlow.style.transform = `translate3d(${event.clientX - 17}px, ${event.clientY - 17}px, 0)`;
  pointerRipple.style.opacity = "1";
  pointerRipple.style.transform = `translate3d(${event.clientX - 5}px, ${event.clientY - 5}px, 0) scale(${1 + speed / 36})`;

  if (!reduceMotion) {
    emitExhaust(event.clientX, event.clientY, directionX, directionY, speed);
  }
}

function hidePointer() {
  pointer.active = false;
  cursorGlow.style.opacity = "0";
  pointerRipple.style.opacity = "0";
}

function emitExhaust(x, y, tailX, tailY, speed) {
  const sideX = -tailY;
  const sideY = tailX;
  const amount = Math.min(16, Math.max(4, Math.floor(speed * 0.7)));

  for (let i = 0; i < amount; i += 1) {
    const depth = Math.random() ** 1.6 * 120;
    const spread = (Math.random() - 0.5) * (depth * 0.42 + 8);
    const nozzleJitter = (Math.random() - 0.5) * 6;
    const baseX = x + tailX * depth + sideX * spread + tailX * nozzleJitter;
    const baseY = y + tailY * depth + sideY * spread + tailY * nozzleJitter;
    const thrust = 0.45 + Math.random() * 1.35 + speed * 0.018;

    exhaustParticles.push({
      x: baseX,
      y: baseY,
      vx: tailX * thrust + sideX * (Math.random() - 0.5) * 0.55,
      vy: tailY * thrust + sideY * (Math.random() - 0.5) * 0.55,
      radius: 1.1 + Math.random() * 3.2 + depth * 0.012,
      expand: 0.02 + Math.random() * 0.08,
      life: 0.7 - depth / 260 + Math.random() * 0.18,
      decay: 0.014 + Math.random() * 0.012,
    });
  }

  // Keep the particle budget bounded for mobile and long sessions.
  if (exhaustParticles.length > 420) {
    exhaustParticles.splice(0, exhaustParticles.length - 420);
  }
}

function setActiveNav() {
  const sections = ["profile", "skills", "projects", "contact"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const current = sections
    .filter((section) => section.getBoundingClientRect().top < window.innerHeight * 0.42)
    .pop();

  navLinks.forEach((link) => {
    const active = current && link.getAttribute("href") === `#${current.id}`;
    link.classList.toggle("active", Boolean(active));
  });
}

function initTheme() {
  const saved = localStorage.getItem("portfolio-theme");
  const useLight = saved === "light";
  document.body.classList.toggle("light-theme", useLight);
  themeToggle.setAttribute("aria-pressed", String(useLight));
}

function toggleTheme() {
  const useLight = !document.body.classList.contains("light-theme");
  document.body.classList.toggle("light-theme", useLight);
  themeToggle.setAttribute("aria-pressed", String(useLight));
  localStorage.setItem("portfolio-theme", useLight ? "light" : "dark");
}

function reloadCube() {
  if (!cubeStage) return;

  window.clearTimeout(cubeDrag.resumeTimer);
  stopCubeAutoFlip();
  if (cubeDrag.frame) {
    cancelAnimationFrame(cubeDrag.frame);
    cubeDrag.frame = 0;
  }
  cubeStage.classList.remove("is-dragging", "is-user-rotated");
  creatorCube?.style.removeProperty("transform");
  cubeStage.classList.add("is-reloading");
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      cubeStage.classList.remove("is-reloading");
    });
  });
}

function stopCubeAutoFlip() {
  if (cubeAuto.frame) {
    cancelAnimationFrame(cubeAuto.frame);
    cubeAuto.frame = 0;
  }
  cubeAuto.baseTransform = "";
  cubeAuto.startTime = 0;
}

function smoothStep(value) {
  const clamped = Math.max(0, Math.min(1, value));
  return clamped * clamped * (3 - 2 * clamped);
}

function getAutoFlipDelta(elapsed) {
  const cycle = 14000;
  const stops = [
    { at: 0, x: 0, y: 0, z: 0 },
    { at: 0.18, x: 0, y: -90, z: 2 },
    { at: 0.36, x: -90, y: -90, z: 0 },
    { at: 0.55, x: -90, y: -180, z: 2 },
    { at: 0.76, x: 0, y: -270, z: 0 },
    { at: 1, x: 0, y: -360, z: 0 },
  ];
  const progress = (elapsed % cycle) / cycle;
  const nextIndex = stops.findIndex((stop) => progress <= stop.at);
  const end = stops[Math.max(1, nextIndex)];
  const start = stops[Math.max(0, nextIndex - 1)];
  const span = end.at - start.at || 1;
  const eased = smoothStep((progress - start.at) / span);
  const x = start.x + (end.x - start.x) * eased;
  const y = start.y + (end.y - start.y) * eased;
  const z = start.z + (end.z - start.z) * eased;
  return `rotateX(${x.toFixed(3)}deg) rotateY(${y.toFixed(3)}deg) rotateZ(${z.toFixed(3)}deg)`;
}

function renderCubeAutoFlip(time) {
  if (!creatorCube || !cubeAuto.baseTransform) return;

  const elapsed = time - cubeAuto.startTime;
  creatorCube.style.transform = `${getAutoFlipDelta(elapsed)} ${cubeAuto.baseTransform}`;
  cubeAuto.frame = requestAnimationFrame(renderCubeAutoFlip);
}

function startCubeAutoFlipFromCurrent() {
  if (!creatorCube || !cubeStage || cubeDrag.active) return;

  stopCubeAutoFlip();
  cubeStage.classList.add("is-user-rotated");
  cubeAuto.baseTransform = getComputedStyle(creatorCube).transform;
  if (cubeAuto.baseTransform === "none") {
    cubeAuto.baseTransform = creatorCube.style.transform || "rotateX(-18deg) rotateY(-36deg) rotateZ(4deg)";
  }
  creatorCube.style.transform = cubeAuto.baseTransform;
  cubeAuto.startTime = performance.now();
  cubeAuto.frame = requestAnimationFrame(renderCubeAutoFlip);
}

function resumeCubeAutoFlip(delay = 1000) {
  window.clearTimeout(cubeDrag.resumeTimer);
  cubeDrag.resumeTimer = window.setTimeout(() => {
    if (cubeDrag.active) return;
    startCubeAutoFlipFromCurrent();
    cubeDrag.resumeTimer = 0;
  }, delay);
}

function getCubeTrackballTransform(deltaX, deltaY, baseTransform) {
  const distance = Math.hypot(deltaX, deltaY);
  if (distance < 0.1) return baseTransform;

  const axisX = (-deltaY / distance).toFixed(5);
  const axisY = (deltaX / distance).toFixed(5);
  const angle = Math.min(720, distance * 0.48).toFixed(3);
  return `rotate3d(${axisX}, ${axisY}, 0, ${angle}deg) ${baseTransform}`;
}

function renderCubeDrag() {
  if (!creatorCube || !cubeDrag.baseTransform) return;

  cubeDrag.currentX += (cubeDrag.targetX - cubeDrag.currentX) * 0.24;
  cubeDrag.currentY += (cubeDrag.targetY - cubeDrag.currentY) * 0.24;
  creatorCube.style.transform = getCubeTrackballTransform(cubeDrag.currentX, cubeDrag.currentY, cubeDrag.baseTransform);

  const remaining = Math.hypot(cubeDrag.targetX - cubeDrag.currentX, cubeDrag.targetY - cubeDrag.currentY);
  if (cubeDrag.active || remaining > 0.35) {
    cubeDrag.frame = requestAnimationFrame(renderCubeDrag);
  } else {
    cubeDrag.currentX = cubeDrag.targetX;
    cubeDrag.currentY = cubeDrag.targetY;
    creatorCube.style.transform = getCubeTrackballTransform(cubeDrag.currentX, cubeDrag.currentY, cubeDrag.baseTransform);
    cubeDrag.frame = 0;
    resumeCubeAutoFlip(1000);
  }
}

function startCubeDrag(event) {
  if (!creatorCube || !cubeStage) return;

  event.preventDefault();
  window.clearTimeout(cubeDrag.resumeTimer);
  stopCubeAutoFlip();
  if (cubeDrag.frame) cancelAnimationFrame(cubeDrag.frame);
  const currentTransform = getComputedStyle(creatorCube).transform;
  creatorCube.style.transform = currentTransform === "none" ? "rotateX(-18deg) rotateY(-36deg) rotateZ(4deg)" : currentTransform;

  cubeDrag = {
    active: true,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    baseTransform: creatorCube.style.transform,
    currentX: 0,
    currentY: 0,
    targetX: 0,
    targetY: 0,
    frame: 0,
    resumeTimer: 0,
  };
  cubeStage.classList.add("is-dragging", "is-user-rotated");
  cubeDrag.frame = requestAnimationFrame(renderCubeDrag);
  if (cubeScene?.setPointerCapture) cubeScene.setPointerCapture(event.pointerId);
}

function dragCube(event) {
  if (!cubeDrag.active || event.pointerId !== cubeDrag.pointerId || !creatorCube) return;

  event.preventDefault();
  cubeDrag.targetX = event.clientX - cubeDrag.startX;
  cubeDrag.targetY = event.clientY - cubeDrag.startY;
}

function stopCubeDrag(event) {
  if (!cubeDrag.active || (event.pointerId && event.pointerId !== cubeDrag.pointerId)) return;

  cubeDrag.active = false;
  cubeDrag.pointerId = null;
  cubeStage?.classList.remove("is-dragging");

  if (event.pointerId && cubeScene?.releasePointerCapture) {
    try {
      cubeScene.releasePointerCapture(event.pointerId);
    } catch {
      // The browser may already release capture before the window-level pointerup runs.
    }
  }
}

function openProjectModal(projectId) {
  const detail = projectDetails[projectId];
  if (!detail) return;

  modalTag.textContent = detail.tag;
  modalTitle.textContent = detail.title;
  modalBody.textContent = detail.body;
  modalHighlights.innerHTML = detail.highlights.map((item) => `<span>${item}</span>`).join("");
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeProjectModal() {
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function initObservers() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) entry.target.classList.add("is-visible");
      });
    },
    { threshold: 0.28 }
  );

  skillCards.forEach((card) => observer.observe(card));
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const name = data.get("name").trim();
  const email = data.get("email").trim();
  const message = data.get("message").trim();

  if (!name || !email || !message) {
    statusText.textContent = "请完整填写信息后再发送。";
    return;
  }

  const subject = encodeURIComponent(`来自个人网站的联系请求：${name}`);
  const body = encodeURIComponent(`姓名：${name}\n邮箱：${email}\n\n${message}`);
  window.location.href = `mailto:jarin_1220@163.com?subject=${subject}&body=${body}`;
  statusText.textContent = "已为你打开邮件客户端。";
  form.reset();
});

projectCards.forEach((card) => {
  card.querySelector(".project-open").addEventListener("click", () => {
    openProjectModal(card.dataset.project);
  });
});

document.querySelectorAll("[data-close-modal]").forEach((button) => {
  button.addEventListener("click", closeProjectModal);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && modal.classList.contains("is-open")) {
    closeProjectModal();
  }
});

themeToggle.addEventListener("click", toggleTheme);
if (cubeReload) cubeReload.addEventListener("click", reloadCube);
if (cubeScene) {
  cubeScene.addEventListener("pointerdown", startCubeDrag);
  cubeScene.addEventListener("pointermove", dragCube);
  cubeScene.addEventListener("pointerup", stopCubeDrag);
  cubeScene.addEventListener("pointercancel", stopCubeDrag);
}
window.addEventListener("resize", resizeCanvas);
window.addEventListener("scroll", setActiveNav, { passive: true });
window.addEventListener("mousemove", movePointer, { passive: true });
window.addEventListener("mouseleave", hidePointer);
window.addEventListener("pointerup", stopCubeDrag);

initTheme();
initNebulaBackground();
resizeCanvas();
drawStars();
drawExhaust();
initObservers();
setActiveNav();
