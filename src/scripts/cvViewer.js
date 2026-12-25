const tools = document.getElementById("reader-tools");
const view = document.getElementById("cv-viewport");
const frame = document.getElementById("cv-frame");
const paper = document.getElementById("cv-paper");
const zoom = document.getElementById("zoom");
const zoomIn = document.getElementById("zoom-in");
const zoomOut = document.getElementById("zoom-out");
const levels = [...zoom.options].map(option => Number(option.value)).filter(Number.isFinite);

document.getElementById("print-resume-btn").addEventListener("click", () => window.print());
const title = document.title;
window.addEventListener("beforeprint", () => {
  document.title = `Munus_Shih_CV_${new Date().toLocaleDateString("sv-SE")}`;
});
window.addEventListener("afterprint", () => { document.title = title; });

const sizeButton = document.getElementById("paper-size");
const dialog = document.getElementById("paper-dialog");
const presets = [...dialog.querySelectorAll(".preset")];
const unit = document.getElementById("paper-unit");
const fields = ["width", "height"].map(key => document.getElementById("paper-" + key));
const printStyle = document.createElement("style");
document.head.append(printStyle);

let current = presets[0].dataset;
let width, height, pageHeight;
let scale = 1;

function setFields(values, units) {
  unit.value = units;
  const mm = units === "mm";
  fields.forEach((field, index) => {
    // Keep enough room for the introduction and at least one full entry.
    field.min = mm ? "88.9" : "3.5";
    field.max = mm ? "1219.2" : "48";
    field.value = values[index];
  });
}

sizeButton.addEventListener("click", () => {
  setFields([current.width, current.height], current.unit);
  dialog.showModal();
});
document.getElementById("paper-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
});
unit.addEventListener("change", () => {
  const factor = unit.value === "mm" ? 25.4 : 1 / 25.4;
  setFields(fields.map(field => field.value ? +(field.valueAsNumber * factor).toFixed(4) : ""), unit.value);
});
presets.forEach(button => button.addEventListener("click", () => applySize(button.dataset)));
document.getElementById("custom-size").addEventListener("submit", event => {
  event.preventDefault();
  applySize({
    name: "Custom",
    width: fields[0].valueAsNumber,
    height: fields[1].valueAsNumber,
    unit: unit.value,
  });
});

function applySize(size) {
  current = size;
  const label = size.name + ", " + size.width + " × " + size.height + " " + size.unit;
  sizeButton.title = "Paper size: " + label;
  sizeButton.setAttribute("aria-label", sizeButton.title);
  document.getElementById("paper-label").textContent = size.name;
  presets.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.name === size.name)));
  dialog.close();

  const w = size.width + size.unit;
  const h = size.height + size.unit;
  // Keep the page margin boxes empty. The CV supplies its own inset on each page.
  printStyle.textContent = `@page { size: ${w} ${h}; margin: 0; }`;
  paper.style.setProperty("--sheet-width", w);
  paper.style.setProperty("--sheet-height", h);
  paginate();
  resize();
}

// Measure at 100% after a paper change, never on zoom. The same entries
// start each new sheet on screen and in print.
function paginate() {
  frame.style.setProperty("--zoom", "1");
  for (const start of paper.querySelectorAll(".page-start")) {
    start.classList.remove("page-start");
    start.style.removeProperty("--page-skip");
  }
  const style = getComputedStyle(paper);
  pageHeight = parseFloat(style.minHeight);
  const margin = parseFloat(style.paddingTop);
  width = parseFloat(style.width);
  const gap = 24;
  const top = paper.getBoundingClientRect().top;
  let pageStart = 0;
  let added = 0;
  const breaks = [];
  for (const entry of paper.querySelectorAll(".cv-entry")) {
    const bottom = entry.getBoundingClientRect().bottom - top + added;
    if (bottom <= pageStart + pageHeight - margin) continue;
    const start = entry.previousElementSibling ? entry : entry.closest("section");
    const y = start.getBoundingClientRect().top - top + added;
    pageStart += pageHeight + gap;
    const skip = pageStart + margin - y;
    breaks.push([start, skip]);
    added += skip;
  }
  for (const [element, skip] of breaks) {
    element.classList.add("page-start");
    element.style.setProperty("--page-skip", skip + "px");
  }
  height = pageStart + pageHeight;
  paper.style.setProperty("--gap", gap + "px");
  paper.style.setProperty("--paper-height", height + "px");
}

function resize() {
  if (matchMedia("print").matches) return;
  const inset = parseFloat(getComputedStyle(view).paddingLeft);
  const fitWidth = (view.clientWidth - inset * 2) / width;
  const fitPage = Math.min(fitWidth, (view.clientHeight - inset * 2) / pageHeight);
  const modes = { auto: Math.min(fitWidth, 1.5), width: fitWidth, page: fitPage };
  const next = modes[zoom.value] ?? Number(zoom.value) / 100;
  if (next <= 0) return;

  // Keep the same passage in view when magnifying a long CV.
  const midX = view.clientWidth / 2;
  const midY = view.clientHeight / 2;
  const x = (view.scrollLeft + midX - frame.offsetLeft) / scale;
  const y = view.scrollTop ? (view.scrollTop + midY - inset) / scale : 0;
  scale = next;
  frame.style.setProperty("--scaled-width", width * scale + "px");
  frame.style.setProperty("--scaled-height", height * scale + "px");
  frame.style.setProperty("--zoom", scale);
  view.scrollLeft = frame.offsetLeft + x * scale - midX;
  view.scrollTop = y ? y * scale - midY + inset : 0;

  const percent = Math.round(scale * 100);
  document.getElementById("zoom-value").textContent = percent + "%";
  zoomOut.disabled = percent <= levels[0];
  zoomIn.disabled = percent >= levels.at(-1);
}

function setZoom(value) {
  zoom.value = String(value);
  resize();
}
zoom.addEventListener("change", resize);
zoomOut.addEventListener("click", () => setZoom(levels.filter(n => n < Math.round(scale * 100)).at(-1)));
zoomIn.addEventListener("click", () => setZoom(levels.find(n => n > Math.round(scale * 100))));
document.getElementById("fit-width").addEventListener("click", () => setZoom("width"));

document.fonts.ready.then(() => {
  document.body.dataset.viewer = "";
  tools.hidden = false;
  applySize(current);
  new ResizeObserver(resize).observe(view);
});
