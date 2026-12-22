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

  const mac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || "");
  const SHORTCUTS = {
    view2d: "2", view3d: "3", fitButton: "F", snapButton: "G",
    undoButton: mac ? "⌘Z" : "Ctrl Z", redoButton: mac ? "⇧⌘Z" : "Ctrl Y",
    cutaway: "C", select: "V", room: "B", wall: "W", measure: "M", pan: "H"
  };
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
    bluetoothButton: "i-bluetooth",
    lidarButton: "i-lidar",
    helpButton: "i-help",
    templatesButton:"i-2d", traceButton:"i-wall", planStatsButton:"i-ruler",
    exportPngButton:"i-download", pdfButton:"i-download", versionsButton:"i-layers",
    shoppingButton:"i-sofa", budgetButton:"i-layers", cutaway:"i-layers",
    themeToggle: "i-theme"
  };
  const ORDER = [
    "view2d", "view3d", "addFurnitureButton", "buildButton", "checkButton",
    "projectsButton", "exportButton", "fitButton", "undoButton", "redoButton",
    "snapButton", "dimsButton", "bluetoothButton", "lidarButton",
    "templatesButton", "traceButton", "planStatsButton",
    "exportPngButton", "pdfButton", "versionsButton", "shoppingButton", "budgetButton",
    "cutaway", "helpButton", "themeToggle"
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
      if (!el || el.hidden) return null;
      return { id, el, label: labelOf(el), icon: iconOf(el, id), disabled: !!el.disabled };
    }).filter((item) => item && item.label && !item.disabled);
    for(const el of document.querySelectorAll(".tool-scroll [data-tool]")){
      const id=el.dataset.tool;
      items.push({id,el,label:labelOf(el),icon:iconOf(el,id)});
    }
  }

  function render() {
    const query = input.value.trim().toLocaleLowerCase();
    const visible = items.filter((item) => !query || item.label.toLocaleLowerCase().includes(query));
    if (selected >= visible.length) selected = Math.max(0, visible.length - 1);
    list.replaceChildren();
    list.dataset.count=String(visible.length);
    input.removeAttribute("aria-activedescendant");
    if (!visible.length) {
      const empty = document.createElement("p");
      empty.className = "palette-empty";
      empty.textContent = window.EasyHomeI18n ? window.EasyHomeI18n.t("沒有符合的指令") : "沒有符合的指令";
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
      button.id="command-"+item.id;
      button.tabIndex=-1;
      if(index===selected)input.setAttribute("aria-activedescendant",button.id);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "ic");
      svg.setAttribute("aria-hidden", "true");
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", "#" + item.icon);
      svg.append(use);
      const span = document.createElement("span");
      span.textContent = item.label;
      button.append(svg, span);
      if (SHORTCUTS[item.id]) {
        const kbd = document.createElement("kbd");
        kbd.textContent = SHORTCUTS[item.id];
        button.append(kbd);
      }
      button.addEventListener("click", () => run(item));
      list.append(button);
    });
    list.scrollTop=0;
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
    list.querySelector('[aria-selected="true"]')?.setAttribute("aria-selected","false");
    const active=list.children[selected];
    active.setAttribute("aria-selected","true");
    input.setAttribute("aria-activedescendant",active.id);
    active.scrollIntoView({block:"nearest"});
  }

  input.addEventListener("input", () => { selected = 0; render(); });
  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if(event.isComposing)return;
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
  const keyHint = mac ? "⌘K" : "Ctrl K";
  const hint = trigger && trigger.querySelector("kbd");
  if (hint) hint.textContent = keyHint;
  const searchName=input.placeholder;
  for(const el of [input,list,palette])el.setAttribute("aria-label",searchName);
  if (trigger) {
    trigger.title=searchName+" ("+keyHint+")";
    trigger.setAttribute("aria-label",trigger.title);
    trigger.setAttribute("aria-keyshortcuts",mac?"Meta+K":"Control+K");
  }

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
      rail.scrollTo({
        left:more.classList.contains("at-end")?0:rail.scrollLeft+Math.max(140,rail.clientWidth*.8),
        behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"
      });
    });
    rail.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    if(window.ResizeObserver)new ResizeObserver(sync).observe(rail);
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
          label = (src.textContent || "").trim().replace(/^(?:[✥⟳]|🔒|🔓)\s*/u, "");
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
    const syncThemeIcon = () => {
      const use = themeButton.querySelector("use");
      if (use) use.setAttribute("href", document.documentElement.dataset.theme === "light" ? "#i-theme" : "#i-sun");
    };
    syncThemeIcon();
    new MutationObserver(syncThemeIcon).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    themeButton.addEventListener("click", () => {
      const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
      themeSelect.value = current === "light" ? "dark" : "light";
      themeSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
})();
