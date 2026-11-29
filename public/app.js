import * as THREE from "three";

const $ = (selector) => document.querySelector(selector);
const feedGrid = $("#feedGrid");
const searchInput = $("#searchInput");
const categoryFilter = $("#categoryFilter");
const sourceFilter = $("#sourceFilter");
const statusText = $("#statusText");
const resultCount = $("#resultCount");
const updatedAt = $("#updatedAt");
const sourceCount = $("#sourceCount");
const loadMoreButton = $("#loadMoreButton");
const toast = $("#toast");

let allItems = [];
let filteredItems = [];
let visibleCount = 8;
let sourceStatus = [];

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function relativeTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "RECENT";
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return "JUST NOW";
  if (minutes < 60) return `${minutes}M AGO`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}H AGO`;
  return `${Math.floor(hours / 24)}D AGO`;
}
function populateFilters(items) {
  const categories = [...new Set(items.map(item => item.category))].sort();
  const publishers = [...new Set(items.map(item => item.platform))].sort();
  categoryFilter.innerHTML = '<option value="">All categories</option>' + categories.map(x => `<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join("");
  sourceFilter.innerHTML = '<option value="">All publishers</option>' + publishers.map(x => `<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join("");
}
function card(item) {
  return `<article class="story-card">
    <div class="card-meta"><span class="source-pill">${escapeHtml(item.source)}</span><span class="card-category">${escapeHtml(item.category)} · ${escapeHtml(item.region || "Global")}</span></div>
    <h3>${escapeHtml(item.title)}</h3>
    <p>${escapeHtml(item.excerpt)}</p>
    <div class="card-footer"><span>${relativeTime(item.publishedAt)}</span><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">READ SOURCE ↗</a></div>
  </article>`;
}
function render() {
  const visible = filteredItems.slice(0, visibleCount);
  feedGrid.innerHTML = visible.length ? visible.map(card).join("") : `<div class="empty-state"><div>✳</div><h3>No signals found.</h3><p>Try another keyword or loosen your filters.</p><button id="clearFilters" type="button">Clear filters</button></div>`;
  $("#clearFilters")?.addEventListener("click", clearFilters);
  resultCount.textContent = `${filteredItems.length} SIGNALS FOUND`;
  loadMoreButton.hidden = visibleCount >= filteredItems.length;
}
function applyFilters() {
  const term = searchInput.value.trim().toLowerCase();
  const category = categoryFilter.value;
  const publisher = sourceFilter.value;
  filteredItems = allItems.filter(item => {
    const matchesTerm = !term || `${item.title} ${item.excerpt} ${item.source} ${item.category}`.toLowerCase().includes(term);
    return matchesTerm && (!category || item.category === category) && (!publisher || item.platform === publisher);
  });
  visibleCount = 8;
  render();
}
function clearFilters() {
  searchInput.value = "";
  categoryFilter.value = "";
  sourceFilter.value = "";
  document.querySelectorAll(".side-link").forEach(button => button.classList.toggle("selected", !button.dataset.category));
  applyFilters();
}
function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2400);
}
async function loadFeed(force = false) {
  statusText.textContent = force ? "REFRESHING SOURCES" : "CONNECTING TO SOURCES";
  feedGrid.innerHTML = '<div class="loading-card"><div class="loader"></div>Mapping the signal...</div>';
  try {
    const response = await fetch(`/api/feed${force ? "?refresh=1" : ""}`);
    if (!response.ok) throw new Error(`Feed API returned ${response.status}`);
    const data = await response.json();
    allItems = data.items || [];
    sourceStatus = data.sources || [];
    sourceCount.textContent = `${data.sourcesOnline || 0} / ${data.sourceCount || 0} SOURCES ONLINE`;
    statusText.textContent = data.items?.length ? "LIVE SIGNAL CONNECTED" : "NO ITEMS RETURNED";
    updatedAt.textContent = data.updatedAt ? `SYNC ${new Date(data.updatedAt).toLocaleTimeString()}` : "SYNC COMPLETE";
    populateFilters(allItems);
    applyFilters();
  } catch (error) {
    statusText.textContent = "SIGNAL UNAVAILABLE";
    sourceCount.textContent = "API CONNECTION REQUIRED";
    feedGrid.innerHTML = `<div class="empty-state"><div>◎</div><h3>Could not connect to the feed.</h3><p>${escapeHtml(error.message)}. Start the Node.js server with <code>npm install</code> and <code>npm start</code>.</p></div>`;
    resultCount.textContent = "WAITING FOR API";
    notify("Feed service is not reachable.");
  }
}

searchInput.addEventListener("input", applyFilters);
categoryFilter.addEventListener("change", applyFilters);
sourceFilter.addEventListener("change", applyFilters);
$("#shuffleButton").addEventListener("click", () => {
  for (let i = allItems.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [allItems[i], allItems[j]] = [allItems[j], allItems[i]];
  }
  applyFilters();
  notify("Discovery shuffled.");
});
loadMoreButton.addEventListener("click", () => { visibleCount += 8; render(); });
document.querySelectorAll(".side-link").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".side-link").forEach(x => x.classList.remove("selected"));
    button.classList.add("selected");
    categoryFilter.value = button.dataset.category || "";
    applyFilters();
  });
});
document.addEventListener("keydown", event => {
  if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    searchInput.focus();
  }
});

function initGlobe() {
  const mount = $("#globe");
  if (!mount || !("WebGLRenderingContext" in window)) return;
  try {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.z = 4.6;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    mount.appendChild(renderer.domElement);
    const group = new THREE.Group();
    scene.add(group);
    const globeGeometry = new THREE.IcosahedronGeometry(1.22, 4);
    const globeMaterial = new THREE.MeshBasicMaterial({ color: 0x9c8cff, wireframe: true, transparent: true, opacity: 0.2 });
    group.add(new THREE.Mesh(globeGeometry, globeMaterial));
    const core = new THREE.Mesh(new THREE.SphereGeometry(1.18, 48, 48), new THREE.MeshBasicMaterial({ color: 0x6556a8, transparent: true, opacity: 0.09 }));
    group.add(core);
    const points = [];
    for (let i = 0; i < 120; i++) {
      const y = 1 - (i / 119) * 2;
      const radius = Math.sqrt(1 - y * y);
      const theta = Math.PI * (3 - Math.sqrt(5)) * i;
      points.push(new THREE.Vector3(Math.cos(theta) * radius, y, Math.sin(theta) * radius).multiplyScalar(1.245));
    }
    const pointGeometry = new THREE.BufferGeometry().setFromPoints(points);
    group.add(new THREE.Points(pointGeometry, new THREE.PointsMaterial({ color: 0xbbb0ff, size: 0.025, transparent: true, opacity: 0.95 })));
    const linePositions = [];
    for (let i = 0; i < points.length; i += 3) {
      const a = points[i], b = points[(i + 17) % points.length];
      linePositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute("position", new THREE.Float32BufferAttribute(linePositions, 3));
    group.add(new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({ color: 0x8b7aff, transparent: true, opacity: 0.22 })));
    const resize = () => {
      const width = Math.max(1, mount.clientWidth), height = Math.max(1, mount.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    new ResizeObserver(resize).observe(mount);
    resize();
    const animate = () => {
      requestAnimationFrame(animate);
      group.rotation.y += 0.0018;
      group.rotation.x = Math.sin(Date.now() * 0.00025) * 0.07;
      renderer.render(scene, camera);
    };
    animate();
  } catch (error) {
    console.warn("3D globe unavailable:", error);
  }
}

initGlobe();
loadFeed();
