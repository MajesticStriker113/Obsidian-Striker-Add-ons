const { Plugin, PluginSettingTab, Setting, Modal, setIcon } = require("obsidian");

const LOGO_PATHS = ["M5884.217,6427.542l-159.722,700.378l3200.478,-818.67l-1648.744,-912.87l-1392.013,1031.162Z", "M9854.944,7801.276l-1889.74,-959.785l1313.995,-336.115l2579.821,1428.385l-2004.076,-132.485Z", "M10372.133,6792.979l-1089.291,-1495.355l3384.23,1854.272l1901.314,1964.448l-4196.253,-2323.365Z", "M11401.876,6141.918l1023.006,560.521l-1836.223,-3614.461l-2144.777,-1438.559l626.921,1868.799l2331.073,2623.701Z", "M6324.272,3676.578l1035.807,1448.699l2436.06,1348.788l-1085.269,-1489.833l-2386.598,-1307.654Z", "M5944.264,3151.609l4733.531,2593.574l-2271.001,-2556.089l-1773.34,-1221.656l-3577.17,-1967.438l2887.982,3151.609Z", "M0,2387.981l5777.525,1001.525l1295.399,1811.77l-918.507,680.403l-6154.417,-3493.698Z", "M3640.776,2737.169l-1134.872,-1252.824l1810.575,302.066l1163.36,1269.557l-1839.063,-318.799Z"];
const SVG_NS = "http://www.w3.org/2000/svg";
const LOGO_WIDTH = 80;
const LOGO_HEIGHT = LOGO_WIDTH * 9117 / 14569;
const SPEED = 80;

function createLogo() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 14569 9117");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("striker-addons-logo");
  for (const d of LOGO_PATHS) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}

function direction() {
  return Math.random() < 0.5 ? -1 : 1;
}

// The logo paths consist of straight segments, with relative coordinates after M.
function triangulate(points) {
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) -
    (b[1] - a[1]) * (c[0] - a[0]);
  const area = points.reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length];
    return sum + p[0] * q[1] - q[0] * p[1];
  }, 0);
  const sign = area >= 0 ? 1 : -1;
  const vertices = points.slice(), triangles = [];
  while (vertices.length > 3) {
    let clipped = false;
    for (let i = 0; i < vertices.length; i++) {
      const a = vertices[(i + vertices.length - 1) % vertices.length];
      const b = vertices[i], c = vertices[(i + 1) % vertices.length];
      if (sign * cross(a, b, c) <= 0) continue;
      if (vertices.some(p => p !== a && p !== b && p !== c &&
        sign * cross(a, b, p) >= 0 && sign * cross(b, c, p) >= 0 &&
        sign * cross(c, a, p) >= 0)) continue;
      triangles.push([a, b, c]);
      vertices.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) break;
  }
  if (vertices.length === 3) triangles.push(vertices);
  return triangles;
}

const LOGO_POLYGONS = LOGO_PATHS.map(path => {
  const numbers = path.match(/-?\d+(?:\.\d+)?/g).map(Number);
  const points = [];
  let x = 0, y = 0;
  for (let i = 0; i < numbers.length; i += 2) {
    x += numbers[i];
    y += numbers[i + 1];
    points.push([(x / 14569 - 0.5) * LOGO_WIDTH, (y / 9117 - 0.5) * LOGO_HEIGHT]);
  }
  return points;
}).flatMap(triangulate);

// Area-weighted centroid of the filled triangles, in local logo coordinates.
const LOGO_MASS = LOGO_POLYGONS.reduce((mass, [a, b, c]) => {
  const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) -
    (b[1] - a[1]) * (c[0] - a[0])) / 2;
  mass.x += area * (a[0] + b[0] + c[0]) / 3;
  mass.y += area * (a[1] + b[1] + c[1]) / 3;
  mass.area += area;
  return mass;
}, { x: 0, y: 0, area: 0 });
LOGO_MASS.x /= LOGO_MASS.area;
LOGO_MASS.y /= LOGO_MASS.area;

// Bounds of the filled SVG paths, relative to the unrotated SVG element.
const SVG_POINTS = LOGO_POLYGONS.flat();
const SVG_BOUNDS = {
  left: Math.min(...SVG_POINTS.map(p => p[0])) + LOGO_WIDTH / 2,
  right: Math.max(...SVG_POINTS.map(p => p[0])) + LOGO_WIDTH / 2,
  top: Math.min(...SVG_POINTS.map(p => p[1])) + LOGO_HEIGHT / 2,
  bottom: Math.max(...SVG_POINTS.map(p => p[1])) + LOGO_HEIGHT / 2
};

function scaledBounds(logo) {
  const scale = logo.scale || 1;
  const cx = LOGO_WIDTH / 2, cy = LOGO_HEIGHT / 2;
  return {
    left: cx + (SVG_BOUNDS.left - cx) * scale,
    right: cx + (SVG_BOUNDS.right - cx) * scale,
    top: cy + (SVG_BOUNDS.top - cy) * scale,
    bottom: cy + (SVG_BOUNDS.bottom - cy) * scale
  };
}

function randomizeLogoColor(logo) {
  logo.svg.style.fill = `hsl(${Math.floor(Math.random() * 360)}, 80%, 70%)`;
}

function checkDvdCorner(logo, startX, startY, endX, endY, width, height) {
  const bounds = scaledBounds(logo);
  const corners = [
    [-bounds.left, -bounds.top],
    [width - bounds.right, -bounds.top],
    [-bounds.left, height - bounds.bottom],
    [width - bounds.right, height - bounds.bottom]
  ];
  const dx = endX - startX, dy = endY - startY;
  const lengthSquared = dx * dx + dy * dy;
  let hit = false, near = false;
  for (const [x, y] of corners) {
    const t = lengthSquared
      ? Math.max(0, Math.min(1, ((x - startX) * dx + (y - startY) * dy) / lengthSquared))
      : 0;
    if (Math.hypot(startX + t * dx - x, startY + t * dy - y) <= 1) hit = true;
    if (Math.hypot(logo.x - x, logo.y - y) <= 1) near = true;
  }
  if (hit && !logo.cornerNear) {
    randomizeLogoColor(logo);
  }
  logo.cornerNear = near;
}

function tipOnSupport(logo, dt, gravity) {
  const points = logoPolygons(logo).flat();
  const bottom = Math.max(...points.map(p => p[1]));
  const support = points.filter(p => bottom - p[1] < 0.5);
  const left = Math.min(...support.map(p => p[0]));
  const right = Math.max(...support.map(p => p[0]));
  const angle = (logo.angle || 0) * Math.PI / 180;
  const scale = logo.scale || 1;
  const massX = logo.x + LOGO_WIDTH / 2 +
    scale * (LOGO_MASS.x * Math.cos(angle) - LOGO_MASS.y * Math.sin(angle));
  let lever = massX - Math.max(left, Math.min(right, massX));
  if (right - left < 2 && Math.abs(lever) < 0.1) {
    lever = (logo.spin || 0) < 0 ? -0.1 : 0.1;
  }
  // Approximate moment of inertia per unit mass about the support point.
  const inertia = (LOGO_WIDTH ** 2 + LOGO_HEIGHT ** 2) * scale ** 2 / 12 + lever ** 2;
  logo.spin = (logo.spin || 0) * Math.exp(-2 * dt) +
    gravity * lever / inertia * 180 / Math.PI * dt;
}

function logoPolygons(logo) {
  const angle = (logo.angle || 0) * Math.PI / 180;
  const c = Math.cos(angle), s = Math.sin(angle);
  const x = logo.x + LOGO_WIDTH / 2, y = logo.y + LOGO_HEIGHT / 2;
  const scale = logo.scale || 1;
  return LOGO_POLYGONS.map(poly => poly.map(([px, py]) =>
    [x + scale * (px * c - py * s), y + scale * (px * s + py * c)]));
}

function polygonContact(a, b) {
  for (let axis = 0; axis < 2; axis++) {
    const amin = Math.min(...a.map(p => p[axis])), amax = Math.max(...a.map(p => p[axis]));
    const bmin = Math.min(...b.map(p => p[axis])), bmax = Math.max(...b.map(p => p[axis]));
    if (amax <= bmin || bmax <= amin) return null;
  }
  let depth = Infinity, nx = 0, ny = 0;
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (!length) continue;
      const x = -(q[1] - p[1]) / length, y = (q[0] - p[0]) / length;
      const ap = a.map(v => v[0] * x + v[1] * y);
      const bp = b.map(v => v[0] * x + v[1] * y);
      const positive = Math.max(...bp) - Math.min(...ap);
      const negative = Math.max(...ap) - Math.min(...bp);
      if (positive <= 0 || negative <= 0) return null;
      const overlap = Math.min(positive, negative);
      if (overlap < depth) {
        depth = overlap;
        const sign = positive < negative ? 1 : -1;
        nx = x * sign; ny = y * sign;
      }
    }
  }
  return { depth, nx, ny };
}

function logoContact(a, b, shaped) {
  if (shaped) {
    let contact = null;
    const aa = logoPolygons(a), bb = logoPolygons(b);
    for (const p of aa) for (const q of bb) {
      const hit = polygonContact(p, q);
      if (hit && (!contact || hit.depth > contact.depth)) contact = hit;
    }
    return contact;
  }
  const dx = a.x - b.x, dy = a.y - b.y;
  const scale = ((a.scale || 1) + (b.scale || 1)) / 2;
  const x = LOGO_WIDTH * scale - Math.abs(dx), y = LOGO_HEIGHT * scale - Math.abs(dy);
  if (x <= 0 || y <= 0) return null;
  return x < y ? { depth: x, nx: dx < 0 ? -1 : 1, ny: 0 }
    : { depth: y, nx: 0, ny: dy < 0 ? -1 : 1 };
}

function constrainToView(logo, width, height, shaped, gravity) {
  const scale = logo.scale || 1;
  let minX = (1 - scale) * LOGO_WIDTH / 2, minY = (1 - scale) * LOGO_HEIGHT / 2;
  let maxX = LOGO_WIDTH - minX, maxY = LOGO_HEIGHT - minY;
  if (shaped) {
    const points = logoPolygons(logo).flat();
    minX = Math.min(...points.map(p => p[0])) - logo.x;
    maxX = Math.max(...points.map(p => p[0])) - logo.x;
    minY = Math.min(...points.map(p => p[1])) - logo.y;
    maxY = Math.max(...points.map(p => p[1])) - logo.y;
  }
  if (logo.x + minX < 0) {
    logo.x = -minX;
    if (logo.dx < 0) logo.dx = 0;
  } else if (logo.x + maxX > width) {
    logo.x = width - maxX;
    if (logo.dx > 0) logo.dx = 0;
  }
  if (logo.y + minY < 0) {
    logo.y = -minY;
    if (logo.dy < 0) logo.dy = 0;
  } else if (logo.y + maxY > height) {
    logo.y = height - maxY;
    if (logo.dy > 0) logo.dy = gravity && logo.dy < 0.8 ? 0 : -logo.dy * 0.75;
  }
}

// Iterative impulses and position correction allow a pile to transmit contacts
// through its neighbors. Rebuild the spatial grid after each correction pass.
function solveCollisions(logos, shaped, width, height, settings) {
  const maxScale = logos.reduce((max, logo) => Math.max(max, logo.scale || 1), 1);
  const cellSize = Math.hypot(LOGO_WIDTH, LOGO_HEIGHT) * maxScale;
  const impacts = new Set();
  for (let pass = 0; pass < 6; pass++) {
    const cells = new Map();
    let corrected = false;
    for (const logo of logos) {
      const cx = Math.floor((logo.x + LOGO_WIDTH / 2) / cellSize);
      const cy = Math.floor((logo.y + LOGO_HEIGHT / 2) / cellSize);
      for (let x = cx - 1; x <= cx + 1; x++) {
        for (let y = cy - 1; y <= cy + 1; y++) {
          for (const other of cells.get(`${x},${y}`) || []) {
            if (Math.abs(logo.x - other.x) >= cellSize ||
                Math.abs(logo.y - other.y) >= cellSize) continue;
            const hit = logoContact(logo, other, shaped);
            if (!hit) continue;
            const { nx, ny, depth } = hit;
            const correction = Math.max(0, depth - 0.05) * 0.45;
            if (correction) {
              logo.x += nx * correction; logo.y += ny * correction;
              other.x -= nx * correction; other.y -= ny * correction;
              corrected = true;
            }
            const relative = (logo.dx - other.dx) * nx + (logo.dy - other.dy) * ny;
            if (relative < 0) {
              if (relative < -0.01) {
                impacts.add(logo);
                impacts.add(other);
              }
              // Suppress bounce at low speed to keep resting piles stable.
              const restitution = relative < -0.8 ? 0.75 : 0;
              const impulse = -(1 + restitution) * relative / 2;
              logo.dx += impulse * nx; logo.dy += impulse * ny;
              other.dx -= impulse * nx; other.dy -= impulse * ny;
            }
          }
        }
      }
      const key = `${cx},${cy}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(logo);
    }
    for (const logo of logos) {
      const { x, y, dx, dy } = logo;
      constrainToView(logo, width, height,
        shaped || (settings.rotation && settings.gravity), settings.gravity);
      if ((logo.x !== x && dx !== 0) || (logo.y !== y && dy !== 0)) impacts.add(logo);
    }
    if (!corrected) break;
  }
  return impacts;
}

function parseAmounts(value) {
  return [...new Set(String(value).split(",").map(s => s.trim())
    .filter(s => /^\d+$/.test(s)).map(Number).filter(n => Number.isSafeInteger(n) && n > 0))];
}

class AmountModal extends Modal {
  constructor(app, value, save) {
    super(app);
    this.value = value;
    this.save = save;
  }

  onOpen() {
    const { contentEl } = this;
    this.setTitle(this.value ? "Edit spawn amount" : "Add spawn amount");
    let inputValue = String(this.value || "");
    new Setting(contentEl).setName("Logo amount")
      .setDesc("Values over 100 can cause lag.")
      .addText(text => {
        text.setPlaceholder("Enter a whole number").setValue(inputValue)
          .onChange(value => { inputValue = value; });
        text.inputEl.type = "number";
        text.inputEl.min = "1";
        text.inputEl.step = "1";
      });
    const error = contentEl.createDiv({ cls: "striker-addons-error" });
    new Setting(contentEl).addButton(button => button.setButtonText("Save").setCta()
      .onClick(() => {
        const n = Number(inputValue);
        if (!/^\d+$/.test(inputValue.trim()) || !Number.isSafeInteger(n) || n < 1) {
          error.setText("Enter a positive whole number within JavaScript's safe integer range.");
          return;
        }
        if (!this.save(n)) {
          error.setText("That amount already exists.");
          return;
        }
        this.close();
      }));
  }

  onClose() { this.contentEl.empty(); }
}

class SpawnSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  async update(amounts) {
    this.plugin.settings.amounts = amounts.join(", ");
    await this.plugin.saveData(this.plugin.settings);
    this.plugin.refreshControls();
    this.display();
  }

  edit(index) {
    const amounts = parseAmounts(this.plugin.settings.amounts);
    new AmountModal(this.app, amounts[index], n => {
      if (amounts.some((v, i) => v === n && i !== index)) return false;
      if (index === undefined) amounts.push(n);
      else amounts[index] = n;
      this.update(amounts);
      return true;
    }).open();
  }

  display() {
    this.containerEl.empty();
    this.containerEl.createEl("p", {
      text: "Requires the Striker theme."
    });
    new Setting(this.containerEl).setName("Appearance").setHeading();
    const appearanceBox = this.containerEl.createDiv({ cls: "striker-addons-physics-box" });
    new Setting(appearanceBox).setName("Logo opacity")
      .setDesc("Opacity of spawned mini logos, from 0% to 100%.")
      .addSlider(slider => slider.setLimits(0, 100, 1)
        .setValue(this.plugin.settings.logoOpacity).setDynamicTooltip()
        .onChange(async value => {
          this.plugin.settings.logoOpacity = value;
          for (const state of this.plugin.views.values()) {
            state.layer.style.setProperty("--striker-mini-opacity", String(value / 100));
          }
          await this.plugin.saveData(this.plugin.settings);
        }));
    const defaultSizeGroup = appearanceBox.createDiv({ cls: "striker-addons-size-group" });
    defaultSizeGroup.inert = this.plugin.settings.randomSizes;
    defaultSizeGroup.classList.toggle("is-disabled", this.plugin.settings.randomSizes);
    new Setting(defaultSizeGroup).setName("Default logo size")
      .setDesc("Width in pixels when random logo sizes are disabled.")
      .addSlider(slider => slider.setLimits(20, 240, 5)
        .setValue(this.plugin.settings.defaultSize).setDynamicTooltip()
        .onChange(async value => {
          this.plugin.settings.defaultSize = value;
          this.plugin.refreshSizes();
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(appearanceBox).setName("Random logo sizes")
      .setDesc("Give each mini logo a random width within the selected range.")
      .addToggle(toggle => toggle.setValue(this.plugin.settings.randomSizes)
        .onChange(async value => {
          this.plugin.settings.randomSizes = value;
          this.plugin.refreshSizes();
          await this.plugin.saveData(this.plugin.settings);
          this.display();
        }));
    const sizeGroup = appearanceBox.createDiv({ cls: "striker-addons-size-group" });
    sizeGroup.inert = !this.plugin.settings.randomSizes;
    sizeGroup.classList.toggle("is-disabled", !this.plugin.settings.randomSizes);
    new Setting(sizeGroup).setName("Minimum logo size")
      .setDesc("Minimum SVG width in pixels.")
      .addSlider(slider => slider.setLimits(20, 240, 5)
        .setValue(this.plugin.settings.sizeMin).setDynamicTooltip()
        .onChange(async value => {
          const size = Math.min(value, this.plugin.settings.sizeMax);
          slider.setValue(size);
          this.plugin.settings.sizeMin = size;
          this.plugin.refreshSizes();
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(sizeGroup).setName("Maximum logo size")
      .setDesc("Maximum SVG width in pixels.")
      .addSlider(slider => slider.setLimits(20, 240, 5)
        .setValue(this.plugin.settings.sizeMax).setDynamicTooltip()
        .onChange(async value => {
          const size = Math.max(value, this.plugin.settings.sizeMin);
          slider.setValue(size);
          this.plugin.settings.sizeMax = size;
          this.plugin.refreshSizes();
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(this.containerEl).setName("Physics").setHeading();
    const physicsBox = this.containerEl.createDiv({ cls: "striker-addons-physics-box" });
    new Setting(physicsBox).setName("Enable physics")
      .setDesc("Enable advanced effects. When off, logos keep bouncing in DVD mode.")
      .addToggle(toggle => toggle.setValue(this.plugin.settings.physics)
        .onChange(async value => {
          this.plugin.settings.physics = value;
          if (!value) {
            for (const state of this.plugin.views.values()) {
              for (const logo of state.logos) {
                logo.dx = logo.dx ? Math.sign(logo.dx) : direction();
                logo.dy = logo.dy ? Math.sign(logo.dy) : direction();
                logo.angle = 0;
                logo.spin = 0;
              }
            }
          }
          this.plugin.updateInteraction();
          this.plugin.resumeAnimation();
          this.display();
          await this.plugin.saveData(this.plugin.settings);
        }));
    const physicsGroup = physicsBox.createDiv({ cls: "striker-addons-physics" });
    physicsGroup.classList.toggle("is-disabled", !this.plugin.settings.physics);
    physicsGroup.inert = !this.plugin.settings.physics;
    new Setting(physicsGroup).setName("Logo rotation")
      .setDesc("Allow spawned logos to spin and tip when they hit an edge.")
      .addToggle(toggle => toggle.setValue(this.plugin.settings.rotation)
        .onChange(async value => {
          this.plugin.settings.rotation = value;
          for (const state of this.plugin.views.values()) {
            for (const logo of state.logos) {
              logo.angle = 0;
              logo.spin = value ? (Math.random() - 0.5) * 90 : 0;
            }
          }
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(physicsGroup).setName("Logo gravity")
      .setDesc("Pull spawned logos toward the bottom of the view.")
      .addToggle(toggle => toggle.setValue(this.plugin.settings.gravity)
        .onChange(async value => {
          this.plugin.settings.gravity = value;
          if (!value) {
            for (const state of this.plugin.views.values()) {
              for (const logo of state.logos) logo.dy = logo.dy < 0 ? -1 : 1;
            }
          }
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(physicsGroup).setName("Gravity strength")
      .setDesc("Downward acceleration as a percentage of the default strength. Requires Logo gravity.")
      .addSlider(slider => slider.setLimits(0, 300, 5)
        .setValue(this.plugin.settings.gravityStrength).setDynamicTooltip()
        .onChange(async value => {
          this.plugin.settings.gravityStrength = value;
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(physicsGroup).setName("Edge friction")
      .setDesc("Slows movement along a window edge on impact. 0% preserves sideways speed, 100% stops it.")
      .addSlider(slider => slider.setLimits(0, 100, 5)
        .setValue(this.plugin.settings.edgeFriction).setDynamicTooltip()
        .onChange(async value => {
          this.plugin.settings.edgeFriction = value;
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(this.containerEl).setName("DVD mode").setHeading();
    const dvdBox = this.containerEl.createDiv({ cls: "striker-addons-physics-box" });
    new Setting(dvdBox).setName("Corner color change")
      .setDesc("Change a logo's color when its SVG bounding box passes within 1 px of a corner.")
      .addToggle(toggle => toggle.setValue(this.plugin.settings.dvdCornerColor)
        .onChange(async value => {
          this.plugin.settings.dvdCornerColor = value;
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(this.containerEl).setName("Interaction").setHeading();
    const interactionBox = this.containerEl.createDiv({ cls: "striker-addons-physics-box" });
    new Setting(interactionBox).setName("Tap to bump")
      .setDesc("Tap a spawned logo to bump it. DVD mode uses a random direction and speed.")
      .addToggle(toggle => toggle.setValue(this.plugin.settings.tapBump)
        .onChange(async value => {
          this.plugin.settings.tapBump = value;
          this.plugin.updateInteraction();
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(interactionBox).setName("Minimum bump speed")
      .setDesc("Lowest launch speed in pixels per second.")
      .addSlider(slider => slider.setLimits(20, 1600, 20)
        .setValue(this.plugin.settings.bumpMin).setDynamicTooltip()
        .onChange(async value => {
          const speed = Math.min(value, this.plugin.settings.bumpMax);
          slider.setValue(speed);
          this.plugin.settings.bumpMin = speed;
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(interactionBox).setName("Maximum bump speed")
      .setDesc("Highest launch speed in pixels per second.")
      .addSlider(slider => slider.setLimits(20, 1600, 20)
        .setValue(this.plugin.settings.bumpMax).setDynamicTooltip()
        .onChange(async value => {
          const speed = Math.max(value, this.plugin.settings.bumpMin);
          slider.setValue(speed);
          this.plugin.settings.bumpMax = speed;
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(this.containerEl).setName("Collisions").setHeading();
    const collisionBox = this.containerEl.createDiv({ cls: "striker-addons-physics-box" });
    new Setting(collisionBox).setName("Logo collisions")
      .setDesc("Make spawned logos bounce off each other. This can increase lag with many logos.")
      .addToggle(toggle => toggle.setValue(this.plugin.settings.collisions)
        .onChange(async value => {
          this.plugin.settings.collisions = value;
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(collisionBox).setName("SVG-shaped collisions")
      .setDesc("Use the visible logo paths for edge and logo contacts. More accurate and more expensive than rectangles.")
      .addToggle(toggle => toggle.setValue(this.plugin.settings.svgCollisions)
        .onChange(async value => {
          this.plugin.settings.svgCollisions = value;
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(collisionBox).setName("Random collision colors")
      .setDesc("Change a logo's color on impact with an edge or another logo.")
      .addToggle(toggle => toggle.setValue(this.plugin.settings.collisionColors)
        .onChange(async value => {
          this.plugin.settings.collisionColors = value;
          await this.plugin.saveData(this.plugin.settings);
        }));
    new Setting(this.containerEl).setName("Logo spawn amounts").setHeading();
    this.containerEl.createEl("p", {
      cls: "striker-addons-amount-warning", text: "Values over 100 can cause lag."
    });
    const group = this.containerEl.createDiv({
      cls: "striker-addons-physics-box striker-addons-settings-list"
    });
    const amounts = parseAmounts(this.plugin.settings.amounts);
    amounts.forEach((amount, index) => {
      const row = new Setting(group).setName(String(amount))
        .setDesc(`Spawn ${amount} logo${amount === 1 ? "" : "s"}`);
      row.addExtraButton(button => button.setIcon("pencil").setTooltip("Edit")
        .onClick(() => this.edit(index)));
      row.addExtraButton(button => button.setIcon("x").setTooltip("Remove")
        .onClick(() => { amounts.splice(index, 1); this.update(amounts); }));
      if (index > 0) row.addExtraButton(button => button.setIcon("arrow-up").setTooltip("Move up")
        .onClick(() => {
          [amounts[index - 1], amounts[index]] = [amounts[index], amounts[index - 1]];
          this.update(amounts);
        }));
      if (index < amounts.length - 1) row.addExtraButton(button => button.setIcon("arrow-down").setTooltip("Move down")
        .onClick(() => {
          [amounts[index + 1], amounts[index]] = [amounts[index], amounts[index + 1]];
          this.update(amounts);
        }));
    });
    new Setting(group).setClass("striker-addons-add-amount")
      .addExtraButton(button => button.setIcon("plus").setTooltip("Add amount")
        .onClick(() => this.edit(undefined)));
  }
}

module.exports = class StrikerAddons extends Plugin {
  async onload() {
    this.settings = Object.assign({
      amounts: "1, 5, 10", collisions: false, gravity: false,
      gravityStrength: 100, edgeFriction: 0, rotation: false, svgCollisions: false,
      physics: true, tapBump: false, bumpMin: 240, bumpMax: 560,
      dvdCornerColor: true, collisionColors: false, logoOpacity: 10,
      randomSizes: false, defaultSize: 80, sizeMin: 40, sizeMax: 120
    }, await this.loadData());
    this.addSettingTab(new SpawnSettings(this.app, this));
    this.views = new Map();
    this.frame = 0;
    this.scanFrame = 0;
    this.lastTime = 0;
    this.stopped = false;
    this.motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.observer = new MutationObserver(() => this.scheduleScan());
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => {
      this.updateNavbar();
      this.resumeAnimation();
    }));
    this.app.workspace.onLayoutReady(() => {
      if (this.stopped) return;
      this.observer.observe(document.body, { childList: true, subtree: true });
      this.scan();
    });
  }

  scheduleScan() {
    if (this.scanFrame || this.stopped) return;
    this.scanFrame = requestAnimationFrame(() => {
      this.scanFrame = 0;
      this.scan();
    });
  }

  scan() {
    for (const [view, state] of this.views) {
      if (!view.isConnected || !view.contains(state.list)) {
        state.wrapper.remove();
        state.layer.remove();
        if (state.positionChanged) state.host.style.position = state.previousPosition;
        view.classList.remove("striker-addons-hide-builtin-logo");
        view.classList.remove("striker-addons-play-mode");
        this.views.delete(view);
      } else {
        // Obsidian can rebuild the actions inside the same view and list.
        if (state.wrapper.parentElement !== state.host) state.host.appendChild(state.wrapper);
        if (!state.wrapper.hasChildNodes()) this.renderControls(state, view);
        if (state.layer.parentElement !== view) view.appendChild(state.layer);
      }
    }
    for (const list of document.querySelectorAll(".empty-state .empty-state-action-list")) {
      const view = list.closest(".empty-state");
      if (this.views.has(view)) continue;
      const wrapper = document.createElement("div");
      wrapper.className = "striker-addons-spawn-row";
      // Anchor the controls to the page, independently of the centered action list.
      const host = view.closest(".view-content") || view;
      const previousPosition = host.style.position;
      const positionChanged = getComputedStyle(host).position === "static";
      if (positionChanged) host.style.position = "relative";
      wrapper.style.position = "absolute";
      wrapper.style.top = "12px";
      wrapper.style.bottom = "auto";
      host.appendChild(wrapper);
      const layer = document.createElement("div");
      layer.className = "striker-addons-layer";
      layer.style.setProperty("--striker-mini-opacity", String(this.settings.logoOpacity / 100));
      layer.setAttribute("aria-hidden", "true");
      layer.classList.toggle("is-tappable", this.settings.tapBump);
      view.appendChild(layer);
      const state = { list, wrapper, layer, logos: [], host, previousPosition, positionChanged };
      this.views.set(view, state);
      // The theme's CSS logo cannot participate in the plugin's collision solver.
      // Replace it with one managed logo from the start.
      view.classList.add("striker-addons-hide-builtin-logo");
      state.needsInitialPlacement = layer.clientWidth < LOGO_WIDTH || layer.clientHeight < LOGO_HEIGHT;
      this.spawn(state);
      this.renderControls(state, view);
    }
    this.updateNavbar();
  }

  updateNavbar() {
    const active = this.app.workspace.activeLeaf?.view?.containerEl;
    const hide = Boolean(active?.querySelector(".empty-state.striker-addons-play-mode"));
    document.body.classList.toggle("striker-addons-hide-navbar", hide);
  }

  renderControls(state, view) {
    state.wrapper.replaceChildren();
    for (const amount of parseAmounts(this.settings.amounts)) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "empty-state-action striker-addons-spawn-button";
      const icon = document.createElement("span");
      icon.className = "striker-addons-icon";
      setIcon(icon, "plus");
      button.append(icon);
      if (amount !== 1) {
        const count = document.createElement("span");
        count.textContent = String(amount);
        button.append(count);
      }
      const label = `Spawn ${amount} logo${amount === 1 ? "" : "s"}`;
      button.title = label;
      button.setAttribute("aria-label", label);
      button.addEventListener("click", () => {
        this.queueSpawn(state, amount);
      });
      state.wrapper.append(button);
    }
    const keepButton = document.createElement("button");
    keepButton.type = "button";
    keepButton.className = "empty-state-action striker-addons-spawn-button";
    const icon = document.createElement("span");
    icon.className = "striker-addons-icon";
    setIcon(icon, "minimize-2");
    keepButton.append(icon);
    keepButton.title = "Keep one logo";
    keepButton.setAttribute("aria-label", keepButton.title);
    keepButton.addEventListener("click", () => {
      state.pending = 0;
      for (const logo of state.logos.splice(1)) logo.svg.remove();
      view.classList.toggle("striker-addons-hide-builtin-logo", state.logos.length > 0);
    });
    state.wrapper.append(keepButton);
    const playButton = document.createElement("button");
    playButton.type = "button";
    playButton.className = "empty-state-action striker-addons-spawn-button";
    const playIcon = document.createElement("span");
    playIcon.className = "striker-addons-icon";
    const update = () => {
      const hidden = view.classList.contains("striker-addons-play-mode");
      setIcon(playIcon, hidden ? "eye" : "eye-off");
      playButton.title = hidden ? "Show actions and navbar" : "Hide actions and navbar";
      playButton.setAttribute("aria-label", playButton.title);
      playButton.setAttribute("aria-pressed", String(hidden));
    };
    update();
    playButton.append(playIcon);
    playButton.addEventListener("click", () => {
      view.classList.toggle("striker-addons-play-mode");
      update();
      this.updateNavbar();
    });
    state.wrapper.append(playButton);
  }

  refreshControls() {
    for (const [view, state] of this.views) this.renderControls(state, view);
  }

  queueSpawn(state, amount) {
    state.pending = (state.pending || 0) + amount;
    if (state.spawning) return;
    state.spawning = true;
    const batch = () => {
      if (this.stopped || !state.layer.isConnected || !state.pending) {
        state.spawning = false;
        state.pending = 0;
        return;
      }
      const count = Math.min(50, state.pending);
      state.pending -= count;
      for (let i = 0; i < count; i++) this.spawn(state);
      requestAnimationFrame(batch);
    };
    batch();
  }

  spawn(state) {
    const scale = this.randomScale();
    const width = Math.max(0, state.layer.clientWidth - LOGO_WIDTH * scale);
    const height = Math.max(0, state.layer.clientHeight - LOGO_HEIGHT * scale);
    const svg = createLogo();
    const logo = {
      svg, scale,
      x: Math.random() * width + (scale - 1) * LOGO_WIDTH / 2,
      y: Math.random() * height + (scale - 1) * LOGO_HEIGHT / 2,
      dx: direction(), dy: direction(), angle: 0,
      spin: this.settings.physics && this.settings.rotation ? (Math.random() - 0.5) * 90 : 0
    };
    svg.addEventListener("pointerdown", event => {
      if (!this.settings.tapBump || this.motion.matches) return;
      event.preventDefault();
      event.stopPropagation();
      const angle = this.settings.physics ? -Math.random() * Math.PI : Math.random() * Math.PI * 2;
      const speed = (this.settings.bumpMin +
        Math.random() * (this.settings.bumpMax - this.settings.bumpMin)) / SPEED;
      logo.dx = Math.cos(angle) * speed;
      logo.dy = Math.sin(angle) * speed;
      if (this.settings.physics && this.settings.rotation) logo.spin = direction() * (90 + Math.random() * 180);
      this.resumeAnimation();
    });
    state.layer.appendChild(svg);
    state.logos.push(logo);
    this.paint(logo);
    this.resumeAnimation();
  }

  randomScale() {
    if (!this.settings.randomSizes) return this.settings.defaultSize / LOGO_WIDTH;
    return (this.settings.sizeMin + Math.random() *
      (this.settings.sizeMax - this.settings.sizeMin)) / LOGO_WIDTH;
  }

  refreshSizes() {
    for (const state of this.views.values()) {
      for (const logo of state.logos) {
        logo.scale = this.randomScale();
        this.paint(logo);
      }
    }
    this.resumeAnimation();
  }

  updateInteraction() {
    for (const state of this.views.values()) {
      state.layer.classList.toggle("is-tappable", this.settings.tapBump);
    }
  }

  resumeAnimation() {
    if (!this.frame && !this.motion.matches && !this.stopped) {
      this.lastTime = 0;
      this.frame = requestAnimationFrame(t => this.tick(t));
    }
  }

  paint(logo) {
    logo.svg.style.transform = `translate(${logo.x}px, ${logo.y}px) rotate(${logo.angle || 0}deg) scale(${logo.scale || 1})`;
  }

  tick(time) {
    this.frame = 0;
    if (this.stopped || this.motion.matches) {
      this.lastTime = 0;
      return;
    }
    const dt = this.lastTime ? Math.min((time - this.lastTime) / 1000, 0.05) : 0;
    const settings = this.settings.physics ? this.settings : {
      gravity: false, rotation: false, collisions: this.settings.collisions,
      svgCollisions: this.settings.svgCollisions, edgeFriction: 0
    };
    this.lastTime = time;
    let active = false;
    for (const state of this.views.values()) {
      if (!state.logos.length || !state.layer.isConnected ||
          !state.layer.getClientRects().length ||
          state.layer.clientWidth < LOGO_WIDTH || state.layer.clientHeight < LOGO_HEIGHT) continue;
      active = true;
      const maxX = Math.max(0, state.layer.clientWidth - LOGO_WIDTH);
      const maxY = Math.max(0, state.layer.clientHeight - LOGO_HEIGHT);
      if (state.needsInitialPlacement && state.logos.length) {
        const scale = state.logos[0].scale || 1;
        state.logos[0].x = Math.random() * Math.max(0, maxX + LOGO_WIDTH * (1 - scale)) +
          (scale - 1) * LOGO_WIDTH / 2;
        state.logos[0].y = Math.random() * Math.max(0, maxY + LOGO_HEIGHT * (1 - scale)) +
          (scale - 1) * LOGO_HEIGHT / 2;
        state.needsInitialPlacement = false;
      }
      for (const logo of state.logos) {
        const startX = logo.x, startY = logo.y;
        if (settings.gravity) {
          logo.dy = Math.min(8, logo.dy + 600 / SPEED * (settings.gravityStrength / 100) * dt);
        }
        logo.x += logo.dx * SPEED * dt;
        logo.y += logo.dy * SPEED * dt;
        const endX = logo.x, endY = logo.y;
        const grip = 1 - settings.edgeFriction / 100;
        const scale = logo.scale || 1;
        let insetX = LOGO_WIDTH * (scale - 1) / 2;
        let insetY = LOGO_HEIGHT * (scale - 1) / 2;
        if (settings.rotation) {
          logo.angle = ((logo.angle || 0) + (logo.spin || 0) * dt) % 360;
          const radians = logo.angle * Math.PI / 180;
          const c = Math.abs(Math.cos(radians)), s = Math.abs(Math.sin(radians));
          insetX = (scale * (LOGO_WIDTH * c + LOGO_HEIGHT * s) - LOGO_WIDTH) / 2;
          insetY = (scale * (LOGO_WIDTH * s + LOGO_HEIGHT * c) - LOGO_HEIGHT) / 2;
        }
        let left = Math.min(insetX, maxX / 2);
        let right = Math.max(maxX - insetX, maxX / 2);
        let top = Math.min(insetY, maxY / 2);
        let bottom = Math.max(maxY - insetY, maxY / 2);
        if (settings.svgCollisions || (settings.rotation && settings.gravity)) {
          const points = logoPolygons(logo).flat();
          left = logo.x - Math.min(...points.map(p => p[0]));
          right = maxX + LOGO_WIDTH + logo.x - Math.max(...points.map(p => p[0]));
          top = logo.y - Math.min(...points.map(p => p[1]));
          bottom = maxY + LOGO_HEIGHT + logo.y - Math.max(...points.map(p => p[1]));
        }
        if (logo.x < left || logo.x > right) {
          if (this.settings.collisionColors) randomizeLogoColor(logo);
          const side = logo.x < left ? -1 : 1;
          logo.x = side < 0 ? left : right;
          logo.dx = -side * Math.abs(logo.dx);
          if (settings.rotation) logo.spin = side * logo.dy * SPEED * 1.2;
          logo.dy *= grip;
        }
        if (logo.y < top || logo.y > bottom) {
          const side = logo.y < top ? -1 : 1;
          if (this.settings.collisionColors && !(side > 0 && settings.gravity && Math.abs(logo.dy) < 0.8)) {
            randomizeLogoColor(logo);
          }
          logo.y = side < 0 ? top : bottom;
          if (settings.rotation && !(side > 0 && settings.gravity)) {
            logo.spin = -side * logo.dx * SPEED * 1.2;
          }
          logo.dy = side < 0 ? Math.abs(logo.dy)
            : settings.gravity
              ? (Math.abs(logo.dy) < 0.8 ? 0 : -Math.abs(logo.dy) * 0.75)
              : -Math.abs(logo.dy);
          logo.dx *= grip;
          if (side > 0 && settings.rotation && settings.gravity) {
            tipOnSupport(logo, dt, 600 * settings.gravityStrength / 100);
          }
        }
        if (!this.settings.physics && this.settings.dvdCornerColor) {
          checkDvdCorner(logo, startX, startY, endX, endY,
            maxX + LOGO_WIDTH, maxY + LOGO_HEIGHT);
        } else {
          logo.cornerNear = false;
        }
      }
      if (settings.collisions) {
        const impacts = solveCollisions(state.logos, settings.svgCollisions,
          maxX + LOGO_WIDTH, maxY + LOGO_HEIGHT, settings);
        if (this.settings.collisionColors) {
          for (const logo of impacts) randomizeLogoColor(logo);
        }
      }
      for (const logo of state.logos) this.paint(logo);
    }
    if (active) this.frame = requestAnimationFrame(t => this.tick(t));
  }

  onunload() {
    this.stopped = true;
    document.body.classList.remove("striker-addons-hide-navbar");
    this.observer.disconnect();
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.scanFrame);
    for (const [view, state] of this.views) {
      state.wrapper.remove();
      state.layer.remove();
      if (state.positionChanged) state.host.style.position = state.previousPosition;
    }
    for (const view of this.views.keys()) {
      view.classList.remove("striker-addons-hide-builtin-logo", "striker-addons-play-mode");
    }
    this.views.clear();
  }
};
