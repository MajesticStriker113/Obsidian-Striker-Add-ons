const { Plugin, setIcon } = require("obsidian");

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

module.exports = class StrikerAddons extends Plugin {
  onload() {
    this.views = new Map();
    this.frame = 0;
    this.scanFrame = 0;
    this.lastTime = 0;
    this.stopped = false;
    this.motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.observer = new MutationObserver(() => this.scheduleScan());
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
        view.classList.remove("striker-addons-hide-builtin-logo");
        this.views.delete(view);
      } else {
        // Obsidian can rebuild the actions inside the same view and list.
        if (state.wrapper.parentElement !== state.list) state.list.appendChild(state.wrapper);
        if (state.layer.parentElement !== view) view.appendChild(state.layer);
      }
    }
    for (const list of document.querySelectorAll(".empty-state .empty-state-action-list")) {
      const view = list.closest(".empty-state");
      if (this.views.has(view)) continue;
      const wrapper = document.createElement("div");
      wrapper.className = "striker-addons-spawn-row";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "empty-state-action striker-addons-spawn-button";
      const icon = document.createElement("span");
      icon.className = "striker-addons-icon";
      setIcon(icon, "plus");
      button.setAttribute("aria-label", "Spawn logo");
      button.title = "Spawn logo";
      button.append(icon);
      wrapper.appendChild(button);
      const keepButton = document.createElement("button");
      keepButton.type = "button";
      keepButton.className = "empty-state-action striker-addons-spawn-button";
      const keepIcon = document.createElement("span");
      keepIcon.className = "striker-addons-icon";
      setIcon(keepIcon, "minimize-2");
      keepButton.setAttribute("aria-label", "Keep one logo");
      keepButton.title = "Keep one logo";
      keepButton.append(keepIcon);
      wrapper.appendChild(keepButton);
      list.appendChild(wrapper);
      const layer = document.createElement("div");
      layer.className = "striker-addons-layer";
      layer.setAttribute("aria-hidden", "true");
      view.appendChild(layer);
      const state = { list, wrapper, layer, logos: [] };
      this.views.set(view, state);
      button.addEventListener("click", () => this.spawn(state));
      keepButton.addEventListener("click", () => {
        for (const logo of state.logos.splice(1)) logo.svg.remove();
        view.classList.toggle("striker-addons-hide-builtin-logo", state.logos.length > 0);
      });
    }
  }

  spawn(state) {
    const width = Math.max(0, state.layer.clientWidth - LOGO_WIDTH);
    const height = Math.max(0, state.layer.clientHeight - LOGO_HEIGHT);
    const svg = createLogo();
    const logo = {
      svg, x: Math.random() * width, y: Math.random() * height,
      dx: direction(), dy: direction()
    };
    state.layer.appendChild(svg);
    state.logos.push(logo);
    this.paint(logo);
    if (!this.frame && !this.motion.matches) {
      this.lastTime = 0;
      this.frame = requestAnimationFrame(t => this.tick(t));
    }
  }

  paint(logo) {
    logo.svg.style.transform = `translate(${logo.x}px, ${logo.y}px)`;
  }

  tick(time) {
    this.frame = 0;
    if (this.stopped || this.motion.matches) {
      this.lastTime = 0;
      return;
    }
    const dt = this.lastTime ? Math.min((time - this.lastTime) / 1000, 0.05) : 0;
    this.lastTime = time;
    let active = false;
    for (const state of this.views.values()) {
      if (!state.logos.length || !state.layer.isConnected ||
          !state.layer.getClientRects().length ||
          state.layer.clientWidth < LOGO_WIDTH || state.layer.clientHeight < LOGO_HEIGHT) continue;
      active = true;
      const maxX = Math.max(0, state.layer.clientWidth - LOGO_WIDTH);
      const maxY = Math.max(0, state.layer.clientHeight - LOGO_HEIGHT);
      for (const logo of state.logos) {
        logo.x += logo.dx * SPEED * dt;
        logo.y += logo.dy * SPEED * dt;
        if (logo.x <= 0) { logo.x = 0; logo.dx = 1; }
        else if (logo.x >= maxX) { logo.x = maxX; logo.dx = -1; }
        if (logo.y <= 0) { logo.y = 0; logo.dy = 1; }
        else if (logo.y >= maxY) { logo.y = maxY; logo.dy = -1; }
        this.paint(logo);
      }
    }
    if (active) this.frame = requestAnimationFrame(t => this.tick(t));
  }

  onunload() {
    this.stopped = true;
    this.observer.disconnect();
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.scanFrame);
    for (const state of this.views.values()) {
      state.wrapper.remove();
      state.layer.remove();
    }
    for (const view of this.views.keys()) {
      view.classList.remove("striker-addons-hide-builtin-logo");
    }
    this.views.clear();
  }
};
