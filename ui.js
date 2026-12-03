/* Easy3DHome — interface enhancements (command palette + quick theme).
   Additive only: no model, storage or rendering behaviour is changed. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const palette = $("commandPalette");
  const input = $("paletteInput");
  const list = $("paletteList");
  if (!palette || !input || !list) return;
  if (window.EasyHomeI18n) input.placeholder = window.EasyHomeI18n.t("搜尋指令…");

  const ICONS = {
    view2d: "i-2d",
    view3d: "i-3d",
    addFurnitureButton: "i-sofa",
    buildButton: "i-wand",
    checkButton: "i-check",
    projectsButton: "i-layers",
    exportButton: "i-download",
    fitButton: "i-fit",
    undoButton: "i-undo",
    redoButton: "i-redo",
    snapButton: "i-magnet",
    dimsButton: "i-ruler",
    helpButton: "i-help",
    themeToggle: "i-theme"
  };
  const ORDER = [
    "view2d", "view3d", "addFurnitureButton", "buildButton", "checkButton",
    "projectsButton", "exportButton", "fitButton", "undoButton", "redoButton",
    "snapButton", "dimsButton", "helpButton", "themeToggle"
  ];

  function labelOf(el) {
    if (!el) return "";
    const span = el.querySelector("span");
    const text = (span ? span.textContent : el.textContent) || "";
    return (text.trim() || el.getAttribute("aria-label") || el.title || "").trim();
  }

  function iconOf(el, id) {
    const use = el && el.querySelector("svg use");
    const href = use ? use.getAttribute("href") : "";
    return (href || "#" + (ICONS[id] || "i-search")).replace("#", "");
  }

  let items = [];
  let selected = 0;
  let lastFocus = null;

  function build() {
    items = ORDER.map((id) => {
      const el = $(id);
      if (!el) return null;
      return { id, el, label: labelOf(el), icon: iconOf(el, id), disabled: !!el.disabled };
    }).filter((item) => item && item.label && !item.disabled);
  }

  function render() {
    const query = input.value.trim().toLocaleLowerCase();
    const visible = items.filter((item) => !query || item.label.toLocaleLowerCase().includes(query));
    if (selected >= visible.length) selected = Math.max(0, visible.length - 1);
    list.replaceChildren();
    if (!visible.length) {
      const empty = document.createElement("p");
      empty.className = "palette-empty";
      empty.textContent = "—";
      list.append(empty);
      return;
    }
    visible.forEach((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "palette-item";
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", String(index === selected));
      button.dataset.paletteId = item.id;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "ic");
      svg.setAttribute("aria-hidden", "true");
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", "#" + item.icon);
      svg.append(use);
      const span = document.createElement("span");
      span.textContent = item.label;
      button.append(svg, span);
      button.addEventListener("click", () => run(item));
      list.append(button);
    });
    list.dataset.count = String(visible.length);
  }

  function run(item) {
    close();
    setTimeout(() => item.el.click(), 0);
  }

  function open() {
    if (document.querySelector("dialog[open]")) return;
    lastFocus = document.activeElement;
    build();
    input.value = "";
    selected = 0;
    render();
    palette.showModal();
    requestAnimationFrame(() => input.focus());
  }

  function close() {
    if (palette.open) palette.close();
  }

  function move(step) {
    const count = Number(list.dataset.count || 0);
    if (!count) return;
    selected = (selected + step + count) % count;
    render();
    const active = list.querySelector('[aria-selected="true"]');
    if (active) active.scrollIntoView({ block: "nearest" });
  }

  input.addEventListener("input", () => { selected = 0; render(); });
  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "ArrowDown") { event.preventDefault(); move(1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); move(-1); }
    else if (event.key === "Enter") {
      event.preventDefault();
      const active = list.querySelector('[aria-selected="true"]');
      if (active) active.click();
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  });
  palette.addEventListener("close", () => {
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  });

  const trigger = $("paletteButton");
  if (trigger) trigger.addEventListener("click", open);
  const mac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || "");
  const keyHint = mac ? "⌘K" : "Ctrl K";
  const hint = trigger && trigger.querySelector("kbd");
  if (hint) hint.textContent = keyHint;
  if (trigger) { trigger.title = keyHint; trigger.setAttribute("aria-label", keyHint); }

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === "k") {
      event.preventDefault();
      palette.open ? close() : open();
    }
  }, true);

  const rail = document.querySelector(".tool-scroll");
  const more = $("toolMore");
  if (rail && more) {
    const box = rail.closest(".tool-rail");
    const sync = () => {
      const max = rail.scrollWidth - rail.clientWidth;
      const overflow = max > 4;
      more.classList.toggle("show", overflow);
      if (box) box.classList.toggle("has-overflow", overflow);
      more.classList.toggle("at-end", !overflow || rail.scrollLeft >= max - 4);
    };
    more.addEventListener("click", () => {
      rail.scrollBy({ left: Math.max(180, rail.clientWidth * 0.7), behavior: "smooth" });
    });
    rail.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    sync();
    setTimeout(sync, 350);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(sync);
  }

  const scrim = $("inspectorScrim");
  let sheetOpenedAt = 0;
  const sheetEl = $("inspector");
  if (sheetEl) {
    new MutationObserver(() => {
      if (sheetEl.classList.contains("open")) sheetOpenedAt = performance.now();
    }).observe(sheetEl, { attributes: true, attributeFilter: ["class"] });
  }
  if (scrim) {
    scrim.addEventListener("click", () => {
      // Ignore the tap that just opened the sheet (it lands on the new scrim).
      if (performance.now() - sheetOpenedAt < 450) return;
      const close = $("closeInspector");
      if (close) close.click();
      else if (sheetEl) sheetEl.classList.remove("open");
    });
  }


  // Contextual selection bar: mirrors the inspector's action buttons.
  const bar = $("selectionBar");
  const panel = $("inspectorContent");
  if (bar && panel) {
    const sync = () => {
      if (!panel.querySelector(".item-summary")) { bar.classList.remove("show"); return; }
      let any = false;
      bar.querySelectorAll("[data-bar-act]").forEach((b) => {
        const act = b.dataset.barAct;
        let label = "";
        if (act === "properties") {
          const props = $("propertiesButton");
          if (!props) { b.hidden = true; return; }
          label = props.title || props.textContent || "";
        } else {
          const src = panel.querySelector('[data-act="' + act + '"]');
          if (!src) { b.hidden = true; return; }
          label = (src.textContent || "").trim();
          const use = b.querySelector("use");
          if (use && act === "lock") use.setAttribute("href", src.classList.contains("lock") ? "#i-unlock" : "#i-lock");
        }
        b.hidden = false;
        any = true;
        b.title = label;
        b.setAttribute("aria-label", label);
        const span = b.querySelector("span");
        if (span) span.textContent = label;
      });
      bar.classList.toggle("show", any);
    };
    new MutationObserver(sync).observe(panel, { childList: true, subtree: true });
    bar.addEventListener("click", (event) => {
      const b = event.target.closest("[data-bar-act]");
      if (!b || b.hidden) return;
      if (b.dataset.barAct === "properties") { const p = $("propertiesButton"); if (p) p.click(); return; }
      const src = panel.querySelector('[data-act="' + b.dataset.barAct + '"]');
      if (src) src.click();
    });
    sync();
  }

  // Mobile sheet: drag the grabber down to dismiss.
  const sheet = $("inspector");
  const grabber = $("sheetGrabber");
  if (sheet && grabber) {
    let startY = null;
    const move = (e) => {
      if (startY === null) return;
      const dy = Math.max(0, e.clientY - startY);
      sheet.style.transform = "translateY(" + dy + "px)";
    };
    const finish = (e) => {
      if (startY === null) return;
      const dy = Math.max(0, e.clientY - startY);
      startY = null;
      sheet.style.transition = "";
      sheet.style.transform = "";
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      if (dy > 70) {
        const close = $("closeInspector");
        if (close) close.click(); else sheet.classList.remove("open");
      }
    };
    grabber.addEventListener("pointerdown", (e) => {
      if (!sheet.classList.contains("open")) return;
      e.preventDefault();
      startY = e.clientY;
      sheet.style.transition = "none";
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    });
  }

  const themeButton = $("themeToggle");
  const themeSelect = $("themeSelect");
  if (themeButton && themeSelect) {
    themeButton.addEventListener("click", () => {
      const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
      themeSelect.value = current === "light" ? "dark" : "light";
      themeSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
})();
