import { createHallScene, type HallScene } from "./scene";
import { drawPoster } from "./posters";
import type { HallCopy, HallItem } from "./types";

const BAG_KEY = "pe-hall-agenda-v1";

function loadBag(): string[] {
  try {
    const raw = localStorage.getItem(BAG_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function saveBag(ids: string[]) {
  try {
    localStorage.setItem(BAG_KEY, JSON.stringify(ids));
  } catch {
    /* storage unavailable */
  }
}

function toIcsDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function downloadIcs(items: HallItem[]) {
  const valid = items.filter((i) => !i.isCta);
  if (!valid.length) return;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Platform Engineering Peru//Tech Calendar//ES",
    "CALSCALE:GREGORIAN",
  ];
  for (const item of valid) {
    const endIso =
      item.endsAt ||
      new Date(Date.parse(item.startsAt) + 2 * 3600 * 1000).toISOString();
    const esc = (s: string) =>
      s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, "\\$&");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.id}@platformengineering.pe`,
      `DTSTAMP:${toIcsDate(new Date().toISOString())}`,
      `DTSTART:${toIcsDate(item.startsAt)}`,
      `DTEND:${toIcsDate(endIso)}`,
      `SUMMARY:${esc(item.title)}`,
      `DESCRIPTION:${esc(item.description)}`,
      `LOCATION:${esc([item.venue, item.address, item.city].filter(Boolean).join(", "))}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.join("\r\n")], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download =
    valid.length === 1
      ? `pep-${valid[0].day}.ics`
      : "platform-engineering-peru-agenda.ics";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function googleCalendarUrl(item: HallItem): string {
  const endIso =
    item.endsAt ||
    new Date(Date.parse(item.startsAt) + 2 * 3600 * 1000).toISOString();
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: item.title,
    dates: `${toIcsDate(item.startsAt)}/${toIcsDate(endIso)}`,
    details: item.description,
    location: [item.venue, item.address, item.city].filter(Boolean).join(", "),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function mountTimelineHall(onJumpToMonthDay?: (day: string) => void) {
  const foundRoot = document.querySelector<HTMLElement>("[data-timeline-hall]");
  if (!foundRoot || foundRoot.dataset.mounted) return;
  const root: HTMLElement = foundRoot;
  root.dataset.mounted = "true";

  const items = JSON.parse(root.dataset.items || "[]") as HallItem[];
  const copy = JSON.parse(root.dataset.copy || "{}") as HallCopy;
  const startIndex = Number(root.dataset.startIndex || 0);
  const todayIndex = Number(root.dataset.todayIndex || 0);
  const en = Boolean(copy.en);

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const smallQuery = window.matchMedia(
    "(max-width: 819px), (orientation: portrait) and (max-width: 1100px), (orientation: landscape) and (max-height: 500px)",
  );
  const isSmall = () => smallQuery.matches;

  const canvasHost = root.querySelector<HTMLElement>("[data-hall-canvas]")!;
  const veil = root.querySelector<HTMLElement>("[data-hall-veil]")!;
  const gui = root.querySelector<HTMLElement>("[data-hall-gui]")!;
  const pill = root.querySelector<HTMLElement>("[data-hall-pill]")!;
  const hint1 = root.querySelector<HTMLElement>("[data-hall-hint-1]")!;
  const hint2 = root.querySelector<HTMLElement>("[data-hall-hint-2]")!;
  const kickerLive = root.querySelector<HTMLElement>("[data-hall-kicker]")!;
  const headline = root.querySelector<HTMLElement>("[data-hall-headline]")!;
  const enterBtn = root.querySelector<HTMLButtonElement>("[data-hall-enter]")!;
  const prevBtn = root.querySelector<HTMLButtonElement>("[data-hall-prev]")!;
  const todayBtn = root.querySelector<HTMLButtonElement>("[data-hall-today]");
  const nextBtn = root.querySelector<HTMLButtonElement>("[data-hall-next]")!;
  const scrubber = root.querySelector<HTMLElement>("[data-hall-scrubber]")!;

  const detailPage = root.querySelector<HTMLElement>("[data-hall-page]")!;
  const detailArt = root.querySelector<HTMLElement>("[data-detail-art]")!;
  const detailRight = root.querySelector<HTMLElement>("[data-detail-right]")!;
  const detailMeta = root.querySelector<HTMLElement>("[data-detail-meta]")!;
  const detailBand = root.querySelector<HTMLElement>("[data-detail-band]")!;
  const detailIndex = root.querySelector<HTMLElement>("[data-detail-index]")!;
  const detailTitle = root.querySelector<HTMLElement>("[data-detail-title]")!;
  const detailCommunity = root.querySelector<HTMLElement>(
    "[data-detail-community]",
  )!;
  const detailDesc = root.querySelector<HTMLElement>("[data-detail-desc]")!;
  const detailDate = root.querySelector<HTMLElement>("[data-detail-date]")!;
  const detailStatus = root.querySelector<HTMLElement>("[data-detail-status]")!;
  const detailFormatLabel = root.querySelector<HTMLElement>(
    "[data-chip-format-val]",
  )!;
  const detailExportLabel = root.querySelector<HTMLElement>(
    "[data-chip-export-val]",
  )!;
  const detailSaveBtn = root.querySelector<HTMLButtonElement>(
    "[data-detail-save]",
  )!;
  const detailExportBtn = root.querySelector<HTMLButtonElement>(
    "[data-detail-export]",
  )!;
  const detailOpenLink = root.querySelector<HTMLAnchorElement>(
    "[data-detail-link]",
  )!;
  const detailLocateBtn = root.querySelector<HTMLButtonElement>(
    "[data-detail-locate]",
  )!;
  const detailRoomBtn = root.querySelector<HTMLButtonElement>(
    "[data-detail-room]",
  )!;
  const detailRelated = root.querySelector<HTMLElement>(
    "[data-detail-related]",
  )!;
  const accVenue = root.querySelector<HTMLElement>("[data-acc-venue]")!;
  const accCommunity = root.querySelector<HTMLElement>("[data-acc-community]")!;
  const accSpeakers = root.querySelector<HTMLElement>("[data-acc-speakers]")!;

  const listPage = root.querySelector<HTMLElement>("[data-hall-list]")!;
  const listGrid = root.querySelector<HTMLElement>("[data-hall-list-grid]")!;
  const monthSection = document.querySelector<HTMLElement>(
    "[data-month-section]",
  );

  const drawer = root.querySelector<HTMLElement>("[data-hall-drawer]")!;
  const drawerBackdrop = root.querySelector<HTMLElement>(
    "[data-hall-drawer-backdrop]",
  )!;
  const drawerItems = root.querySelector<HTMLElement>("[data-drawer-items]")!;
  const drawerCount = root.querySelector<HTMLElement>("[data-drawer-total]")!;
  const drawerExportAll = root.querySelector<HTMLButtonElement>(
    "[data-drawer-export]",
  )!;
  const bagBadges = root.querySelectorAll<HTMLElement>("[data-bag-badge]");

  let mode: "hall" | "list" | "page" | "month" = "hall";
  let currentIndex = startIndex;
  let listFilter: "all" | "own" | "guest" = "all";
  let exportChoice: "ics" | "gcal" = "ics";
  let bag = loadBag();
  let scene: HallScene | null = null;
  let posterCache: HTMLCanvasElement[] = [];
  let detailTimer = 0;

  function posterFor(index: number, mark: HTMLImageElement | null): HTMLCanvasElement {
    if (scene) return scene.posterCanvas(index);
    if (!posterCache[index]) {
      const realTotal = items.filter((i) => !i.isCta).length;
      posterCache[index] = drawPoster(items[index], index, realTotal, mark);
    }
    return posterCache[index];
  }

  function paintThumb(host: HTMLElement, source: HTMLCanvasElement) {
    const c = document.createElement("canvas");
    c.width = source.width;
    c.height = source.height;
    c.getContext("2d")!.drawImage(source, 0, 0);
    host.replaceChildren(c);
  }

  // Position "ENTER THE COLLECTION →" 26u after headline's measured right edge on desktop.
  function positionEnterLink() {
    if (isSmall()) {
      enterBtn.style.left = "";
      return;
    }
    const captionRect = headline.parentElement!.getBoundingClientRect();
    const hRect = headline.getBoundingClientRect();
    const u = Math.min(window.innerWidth / 1440, window.innerHeight / 900);
    if (hRect.width > 0) {
      enterBtn.style.left = `${Math.round(hRect.right - captionRect.left + 26 * u)}px`;
    }
  }

  function setHint(state: "walk" | "focus") {
    root.classList.toggle("is-focused", state === "focus");
    if (state === "focus") {
      hint1.textContent = en
        ? "Click the poster again to open it"
        : "Clic de nuevo en el póster para abrirlo";
      hint2.textContent = en
        ? "Esc or click away to step back"
        : "Esc o clic fuera para retroceder";
    } else {
      hint1.textContent = en
        ? "Scroll, drag or ← / → to move forward & back"
        : "Desplaza, arrastra o usa ← / → para retroceder y adelantar";
      hint2.textContent = en
        ? "Click any gathering to look closer"
        : "Clic en cualquier encuentro para acercarte";
    }
  }
  setHint("walk");

  function setPill(show: boolean, x?: number, y?: number) {
    if (show && x !== undefined && y !== undefined) {
      pill.style.left = `${x}px`;
      pill.style.top = `${y}px`;
      pill.style.opacity = "1";
    } else {
      pill.style.opacity = "0";
    }
  }

  // Build chronological timeline scrubber.
  const scrubButtons: HTMLButtonElement[] = [];
  let scrubTodayBtn: HTMLButtonElement | null = null;
  function buildScrubber() {
    scrubber.replaceChildren();
    let insertedToday = false;

    const makeTodayBtn = () => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hall-scrub__today is-active";
      btn.textContent = `● ${copy.todayLabel}`;
      btn.title = copy.todaySub;
      btn.addEventListener("click", () => {
        if (mode !== "hall") switchMode("hall");
        scene?.goToToday();
      });
      scrubTodayBtn = btn;
      return btn;
    };

    items.forEach((item, idx) => {
      if (!insertedToday && !item.isCta && !item.past) {
        insertedToday = true;
        scrubber.append(makeTodayBtn());
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hall-scrub__node";
      btn.dataset.kind = item.isCta ? "cta" : item.past ? "past" : item.kind;
      btn.textContent = item.isCta
        ? en
          ? "+ PROPOSE"
          : "+ PROPONER"
        : `${item.dayNum} ${item.monthShort}`;
      btn.title = `${item.title} (${item.longDate})`;
      btn.addEventListener("click", () => {
        if (mode !== "hall") switchMode("hall");
        scene?.goTo(idx);
      });
      scrubButtons.push(btn);
      scrubber.append(btn);
    });
    if (!insertedToday) scrubber.append(makeTodayBtn());
  }
  buildScrubber();

  function updateProgress(pos: number, atToday = false) {
    const nearest = Math.max(0, Math.min(items.length - 1, Math.round(pos)));
    currentIndex = nearest;
    scrubTodayBtn?.classList.toggle("is-active", atToday);
    todayBtn?.classList.toggle("is-active", atToday);
    scrubButtons.forEach((b, i) =>
      b.classList.toggle("is-active", !atToday && i === nearest),
    );
    if (atToday) {
      kickerLive.textContent = en
        ? `● TODAY · ${copy.todaySub} — ADVANCE (→) TO UPCOMING OR REWIND (←) TO PAST`
        : `● HOY · ${copy.todaySub} — ADELANTA (→) A PRÓXIMOS O RETROCEDE (←) A PASADOS`;
      return;
    }
    const active = items[nearest];
    if (active) {
      const prefix = active.isCta
        ? en
          ? "OPEN HORIZON"
          : "HORIZONTE ABIERTO"
        : active.past
          ? en
            ? "PAST"
            : "PASADO"
          : en
            ? "UPCOMING"
            : "PRÓXIMO";
      kickerLive.textContent = `${prefix} · ${active.isCta ? active.title : `${active.dayNum} ${active.monthShort} ${active.year} — ${active.title}`}`;
    }
  }

  // Bag / Personal Agenda Drawer.
  function renderBag(animateNewest = false) {
    const saved = bag
      .map((id) => items.find((i) => i.id === id))
      .filter((x): x is HallItem => Boolean(x));
    bagBadges.forEach((badge) => {
      badge.textContent = String(saved.length);
      badge.hidden = saved.length === 0;
    });
    drawerCount.textContent = String(saved.length);
    drawerExportAll.disabled = saved.length === 0;
    drawerItems.replaceChildren();

    if (!saved.length) {
      const empty = document.createElement("p");
      empty.className = "hall-drawer__empty";
      empty.textContent = en
        ? "YOUR AGENDA IS EMPTY"
        : "TU AGENDA ESTÁ VACÍA";
      drawerItems.append(empty);
      return;
    }

    saved.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "hall-drawer__item";
      if (animateNewest && idx === saved.length - 1 && !reducedMotion) {
        row.classList.add("is-entering");
      }
      const thumb = document.createElement("div");
      thumb.className = "hall-drawer__thumb";
      const itemIdx = items.findIndex((x) => x.id === item.id);
      if (itemIdx >= 0) paintThumb(thumb, posterFor(itemIdx, markImg));

      const body = document.createElement("div");
      body.className = "hall-drawer__body";
      const t = document.createElement("a");
      t.className = "hall-drawer__item-title";
      t.href = item.href;
      t.textContent = item.title;
      const c = document.createElement("span");
      c.className = "hall-drawer__item-sub";
      c.textContent = item.community || "Platform Engineering Perú";
      const d = document.createElement("span");
      d.className = "hall-drawer__item-meta";
      d.textContent = `${item.dayNum} ${item.monthShort} ${item.year} · ${item.timeShort}`;
      body.append(t, c, d);

      const actions = document.createElement("div");
      actions.className = "hall-drawer__item-actions";
      const icsBtn = document.createElement("button");
      icsBtn.type = "button";
      icsBtn.textContent = ".ICS";
      icsBtn.title = en ? "Download calendar invite" : "Descargar invitación .ics";
      icsBtn.addEventListener("click", () => downloadIcs([item]));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.textContent = "×";
      delBtn.setAttribute("aria-label", en ? "Remove" : "Quitar");
      delBtn.addEventListener("click", () => {
        bag = bag.filter((id) => id !== item.id);
        saveBag(bag);
        renderBag(false);
        syncDetailSaveLabel();
      });
      actions.append(icsBtn, delBtn);

      row.append(thumb, body, actions);
      drawerItems.append(row);
    });
  }

  function openDrawer(open: boolean) {
    drawerBackdrop.hidden = !open;
    requestAnimationFrame(() => {
      drawer.classList.toggle("is-open", open);
      drawerBackdrop.classList.toggle("is-open", open);
      drawer.setAttribute("aria-hidden", String(!open));
    });
  }

  function syncDetailSaveLabel() {
    const item = items[currentIndex];
    if (!item) return;
    if (item.isCta) {
      detailSaveBtn.textContent = en ? "PROPOSE A TALK →" : "PROPONER CHARLA →";
      return;
    }
    const inBag = bag.includes(item.id);
    detailSaveBtn.textContent = inBag
      ? en
        ? "✓ SAVED IN YOUR AGENDA"
        : "✓ GUARDADO EN TU AGENDA"
      : en
        ? "+ SAVE TO MY AGENDA"
        : "+ GUARDAR EN MI AGENDA";
  }

  // Render List view cards.
  function renderList(mark: HTMLImageElement | null) {
    listGrid.replaceChildren();
    const visible = items
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        if (item.isCta) return listFilter === "all";
        if (listFilter === "all") return true;
        return item.kind === listFilter;
      });

    visible.forEach(({ item, idx }) => {
      const card = document.createElement("article");
      card.className = "hall-card";
      card.tabIndex = 0;
      card.setAttribute("role", "button");

      const frame = document.createElement("div");
      frame.className = "hall-card__mat";
      frame.dataset.kind = item.isCta ? "cta" : item.past ? "past" : item.kind;
      paintThumb(frame, posterFor(idx, mark));

      const title = document.createElement("h3");
      title.className = "hall-card__title";
      title.textContent = item.title;

      const comm = document.createElement("p");
      comm.className = "hall-card__comm";
      comm.textContent = item.community || "Platform Engineering Perú";

      const meta = document.createElement("p");
      meta.className = "hall-card__meta";
      meta.textContent = item.isCta
        ? item.statusLabel
        : `${item.dayNum} ${item.monthShort} ${item.year} · ${item.timeShort} · ${item.venue}`;

      card.append(frame, title, comm, meta);
      const activate = () => openEventPage(idx, frame.getBoundingClientRect());
      card.addEventListener("click", activate);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      });
      listGrid.append(card);
    });
  }

  // Open Event Detail Page with Web Animations API flyer transition.
  function openEventPage(index: number, fromRect?: DOMRect) {
    const item = items[index];
    if (!item) return;
    currentIndex = index;
    window.clearTimeout(detailTimer);
    setPill(false);

    // Populate detail DOM.
    const realCount = items.filter((i) => !i.isCta).length;
    detailIndex.textContent = item.isCta
      ? "PEP / OPEN"
      : `${String(index + 1).padStart(2, "0")} / ${String(realCount).padStart(2, "0")}`;
    detailTitle.textContent = item.title;
    detailCommunity.textContent = item.community || "Platform Engineering Perú";
    detailDesc.textContent = item.description;
    detailDate.textContent = `${item.longDate} · ${item.timeRange}`;
    detailStatus.textContent = item.statusLabel;
    detailStatus.dataset.kind = item.past ? "past" : item.kind;
    detailFormatLabel.textContent = item.online
      ? "Online"
      : `${item.venue}, ${item.city}`;
    detailExportLabel.textContent =
      exportChoice === "ics" ? "Apple / Outlook (.ics)" : "Google Calendar";
    detailOpenLink.href = item.href;
    detailOpenLink.textContent = item.isCta
      ? en
        ? "GO TO PARTICIPATE ↗"
        : "IR A PARTICIPAR ↗"
      : en
        ? "FULL EVENT PAGE ↗"
        : "PÁGINA COMPLETA DEL EVENTO ↗";
    detailLocateBtn.hidden = Boolean(item.isCta);
    detailExportBtn.hidden = Boolean(item.isCta);
    syncDetailSaveLabel();

    accVenue.textContent = item.address
      ? `${item.venue} — ${item.address} (${item.city}). ${en ? "All times in America/Lima (UTC−5)." : "Horario en America/Lima (UTC−5)."}`
      : `${item.venue} (${item.city}). ${en ? "All times in America/Lima (UTC−5)." : "Horario en America/Lima (UTC−5)."}`;
    accCommunity.textContent =
      item.kind === "guest"
        ? en
          ? `Hosted by invited community ${item.community}. Registration and updates belong to each organizer.`
          : `Organizado por la comunidad invitada ${item.community}. La inscripción y actualizaciones pertenecen a cada organizador.`
        : en
          ? "Official Platform Engineering Perú gathering. Open to practitioners, SREs, software engineers and students."
          : "Encuentro oficial de Platform Engineering Perú. Abierto a ingenieros de plataforma, SREs, desarrolladores y estudiantes.";
    accSpeakers.textContent = item.speakers.length
      ? (en ? "Confirmed speakers: " : "Ponentes confirmados: ") +
        item.speakers.join(", ") +
        "."
      : en
        ? "Lineup and practical labs curated by the chapter."
        : "Agenda técnica y laboratorios prácticos curados por la comunidad.";

    // Populate "Next on the timeline" 4-card band.
    detailRelated.replaceChildren();
    for (let offset = 0; offset < Math.min(4, items.length); offset++) {
      const rIdx = (index + offset) % items.length;
      const rItem = items[rIdx];
      const card = document.createElement("article");
      card.className = "hall-card hall-card--band";
      if (rIdx === index) card.classList.add("is-current");
      card.tabIndex = 0;
      const mat = document.createElement("div");
      mat.className = "hall-card__mat";
      mat.dataset.kind = rItem.isCta ? "cta" : rItem.past ? "past" : rItem.kind;
      paintThumb(mat, posterFor(rIdx, markImg));
      const t = document.createElement("h4");
      t.className = "hall-card__title";
      t.textContent = rItem.title;
      const c = document.createElement("p");
      c.className = "hall-card__comm";
      c.textContent = rItem.community || "Platform Engineering Perú";
      const m = document.createElement("p");
      m.className = "hall-card__meta";
      m.textContent = rItem.isCta
        ? rItem.statusLabel
        : `${rItem.dayNum} ${rItem.monthShort} ${rItem.year}`;
      card.append(mat, t, c, m);
      card.addEventListener("click", () => {
        const rect = mat.getBoundingClientRect();
        detailPage.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
        openEventPage(rIdx, rect);
      });
      detailRelated.append(card);
    }

    const posterSource = posterFor(index, markImg);
    paintThumb(detailArt, posterSource);
    detailArt.dataset.kind = item.isCta ? "cta" : item.past ? "past" : item.kind;

    // Show page & run flyer animation.
    mode = "page";
    syncToggles("hall");
    scene?.setActive(false);
    gui.classList.add("is-hidden");
    listPage.classList.remove("is-open");
    listPage.hidden = true;
    detailPage.hidden = false;
    detailPage.scrollTop = 0;

    if (fromRect && fromRect.width > 10 && !reducedMotion && typeof detailArt.animate === "function") {
      detailArt.style.visibility = "hidden";
      detailRight.classList.remove("is-ready");
      detailMeta.classList.remove("is-ready");
      detailBand.classList.remove("is-ready");
      requestAnimationFrame(() => {
        detailPage.classList.add("is-open");
        const toRect = detailArt.getBoundingClientRect();
        const flyer = document.createElement("div");
        flyer.className = "hall-flyer";
        paintThumb(flyer, posterSource);
        flyer.style.left = `${toRect.left}px`;
        flyer.style.top = `${toRect.top}px`;
        flyer.style.width = `${toRect.width}px`;
        flyer.style.height = `${toRect.height}px`;
        document.body.append(flyer);
        const dx = fromRect.left - toRect.left;
        const dy = fromRect.top - toRect.top;
        const sx = fromRect.width / Math.max(1, toRect.width);
        const sy = fromRect.height / Math.max(1, toRect.height);
        const anim = flyer.animate(
          [
            { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
            { transform: "translate(0, 0) scale(1, 1)" },
          ],
          { duration: 320, easing: "cubic-bezier(.25,.75,.25,1)", fill: "forwards" },
        );
        anim.onfinish = () => {
          detailArt.style.visibility = "";
          flyer.remove();
        };
      });
      detailTimer = window.setTimeout(() => {
        detailRight.classList.add("is-ready");
        detailMeta.classList.add("is-ready");
        detailBand.classList.add("is-ready");
      }, 420);
    } else {
      detailArt.style.visibility = "";
      detailPage.classList.add("is-open");
      detailRight.classList.add("is-ready");
      detailMeta.classList.add("is-ready");
      detailBand.classList.add("is-ready");
    }
  }

  function syncToggles(active: "hall" | "list" | "month") {
    document
      .querySelectorAll<HTMLButtonElement>("[data-hall-mode]")
      .forEach((btn) => {
        const on = btn.dataset.hallMode === active;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-pressed", String(on));
      });
  }

  function switchMode(next: "hall" | "list" | "month", focusCurrent = false) {
    window.clearTimeout(detailTimer);
    setPill(false);
    if (next === "hall" && !scene) next = "list";

    if (next === "month") {
      mode = "month";
      syncToggles("month");
      scene?.setActive(false);
      detailPage.classList.remove("is-open");
      detailPage.hidden = true;
      listPage.classList.remove("is-open");
      listPage.hidden = true;
      root.classList.add("is-collapsed");
      if (monthSection) {
        monthSection.hidden = false;
        monthSection.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
      }
      return;
    }

    root.classList.remove("is-collapsed");
    if (monthSection) monthSection.hidden = true;

    if (next === "list") {
      mode = "list";
      syncToggles("list");
      scene?.setActive(false);
      gui.classList.add("is-hidden");
      detailPage.classList.remove("is-open");
      detailPage.hidden = true;
      renderList(markImg);
      listPage.hidden = false;
      requestAnimationFrame(() => listPage.classList.add("is-open"));
      return;
    }

    // Back to 3D Hall.
    mode = "hall";
    syncToggles("hall");
    detailPage.classList.remove("is-open");
    listPage.classList.remove("is-open");
    window.setTimeout(
      () => {
        if (mode === "hall") {
          detailPage.hidden = true;
          listPage.hidden = true;
        }
      },
      reducedMotion ? 0 : 280,
    );
    gui.classList.remove("is-hidden");
    scene?.setActive(true);
    if (focusCurrent) scene?.focus(currentIndex);
    requestAnimationFrame(positionEnterLink);
  }

  // Wire UI controls.
  document.querySelectorAll<HTMLButtonElement>("[data-hall-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetMode = btn.dataset.hallMode as "hall" | "list" | "month";
      const fromPage = mode === "page";
      switchMode(targetMode, fromPage && targetMode === "hall");
    });
  });

  enterBtn.addEventListener("click", () => switchMode("list"));
  prevBtn.addEventListener("click", () => scene?.step(-1));
  todayBtn?.addEventListener("click", () => scene?.goToToday());
  nextBtn.addEventListener("click", () => scene?.step(1));
  pill.addEventListener("click", () => {
    const idx = scene?.focusedIndex();
    if (idx !== null && idx !== undefined) openEventPage(idx);
  });

  detailRoomBtn.addEventListener("click", () => switchMode("hall", true));
  detailLocateBtn.addEventListener("click", () => {
    const item = items[currentIndex];
    switchMode("month");
    if (item && !item.isCta) onJumpToMonthDay?.(item.day);
  });

  detailSaveBtn.addEventListener("click", () => {
    const item = items[currentIndex];
    if (!item) return;
    if (item.isCta) {
      window.location.href = item.href;
      return;
    }
    const added = !bag.includes(item.id);
    if (added) {
      bag = [...bag, item.id];
      saveBag(bag);
    }
    syncDetailSaveLabel();
    renderBag(added);
    openDrawer(true);
  });

  detailExportBtn.addEventListener("click", () => {
    const item = items[currentIndex];
    if (!item || item.isCta) return;
    if (exportChoice === "gcal") {
      window.open(googleCalendarUrl(item), "_blank", "noopener,noreferrer");
    } else {
      downloadIcs([item]);
    }
  });

  root.querySelectorAll<HTMLButtonElement>("[data-export-chip]").forEach((chip) => {
    chip.addEventListener("click", () => {
      exportChoice = chip.dataset.exportChip === "gcal" ? "gcal" : "ics";
      root.querySelectorAll<HTMLButtonElement>("[data-export-chip]").forEach((c) => {
        c.classList.toggle("is-on", c === chip);
      });
      detailExportLabel.textContent =
        exportChoice === "ics" ? "Apple / Outlook (.ics)" : "Google Calendar";
    });
  });

  // Accordions.
  root.querySelectorAll<HTMLButtonElement>("[data-acc-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const row = btn.closest(".hall-acc__item")!;
      const body = row.querySelector<HTMLElement>(".hall-acc__body")!;
      const open = row.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", String(open));
      body.style.maxHeight = open ? `${body.scrollHeight + 24}px` : "0px";
    });
  });

  // List filter chips.
  root.querySelectorAll<HTMLButtonElement>("[data-list-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      listFilter = (btn.dataset.listFilter as "all" | "own" | "guest") || "all";
      root.querySelectorAll<HTMLButtonElement>("[data-list-filter]").forEach((b) => {
        b.classList.toggle("is-on", b === btn);
      });
      renderList(markImg);
    });
  });

  // Bag open/close.
  root.querySelectorAll<HTMLButtonElement>("[data-open-bag]").forEach((btn) => {
    btn.addEventListener("click", () => openDrawer(true));
  });
  root.querySelectorAll<HTMLButtonElement>("[data-hall-lighting]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next =
        document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("pe-theme", next);
      } catch {
        /* ignore */
      }
    });
  });
  root
    .querySelector<HTMLButtonElement>("[data-close-bag]")
    ?.addEventListener("click", () => openDrawer(false));
  drawerBackdrop.addEventListener("click", () => openDrawer(false));
  drawerExportAll.addEventListener("click", () => {
    const saved = bag
      .map((id) => items.find((i) => i.id === id))
      .filter((x): x is HallItem => Boolean(x));
    downloadIcs(saved);
  });

  // Keyboard shortcuts.
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (drawer.classList.contains("is-open")) {
        openDrawer(false);
        return;
      }
      if (mode === "page") {
        switchMode("hall", true);
        return;
      }
      if (mode === "list") {
        switchMode("hall", false);
        return;
      }
      if (mode === "hall" && scene?.focusedIndex() !== null) {
        scene?.stepBack();
      }
    } else if (mode === "hall") {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        scene?.step(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        scene?.step(-1);
      }
    }
  });

  window.addEventListener("resize", positionEnterLink);

  // Load official Ukuku mark + fonts, with 4 s failsafe per reference spec.
  let markImg: HTMLImageElement | null = null;
  const loadMark = new Promise<HTMLImageElement | null>((resolve) => {
    if (!copy.markUrl) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = copy.markUrl;
  });
  const fontsReady =
    "fonts" in document ? document.fonts.ready : Promise.resolve();
  const failsafe = new Promise((r) => setTimeout(r, 4000));

  Promise.race([Promise.all([loadMark, fontsReady]), failsafe]).then((res) => {
    if (Array.isArray(res)) markImg = res[0];
    scene = createHallScene({
      host: canvasHost,
      items,
      startIndex,
      todayIndex,
      copy,
      mark: markImg,
      reducedMotion,
      small: isSmall,
      onHint: setHint,
      onPill: setPill,
      onOpen: (idx, rect) => openEventPage(idx, rect),
      onProgress: updateProgress,
      canCaptureWheel: () => mode === "hall" && !drawer.classList.contains("is-open"),
    });

    renderBag(false);
    updateProgress(startIndex, true);

    if (scene) {
      if (monthSection) monthSection.hidden = true;
      root.classList.add("is-loaded");
      veil.classList.add("is-faded");
      positionEnterLink();
    } else {
      // Graceful fallback if WebGL is unavailable.
      switchMode("list");
      veil.classList.add("is-faded");
    }
  });
}
