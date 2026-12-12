import { CALENDAR_ZONE, attribution, limaDay } from "../model";
import { eventPath } from "../../events/view";
import { langCode, pick, type Lang } from "../../../i18n";
import { sourceLink } from "../../../data/blog-model";
import type { CommunityEvent } from "../../../data/events";
import type { HallItem } from "./types";

export interface HallDataset {
  items: HallItem[];
  startIndex: number;
  todayIndex: number;
}

export function buildHallDataset(
  allEvents: CommunityEvent[],
  lang: Lang,
  today: string,
  statusLabel: (status: string) => string,
  participateHref: string,
): HallDataset {
  const en = lang === "en";
  const locale = langCode(lang);
  const sorted = [...allEvents].sort(
    (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
  );

  const fmtTime = (instant: string) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: CALENDAR_ZONE,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(instant));

  const fmtUTC = (day: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(
      new Date(`${day}T12:00:00Z`),
    );

  const items: HallItem[] = sorted.map((ev) => {
    const day = limaDay(ev.startsAt);
    const past = day < today;
    const startClock = fmtTime(ev.startsAt);
    const range =
      startClock + (ev.endsAt ? ` – ${fmtTime(ev.endsAt)}` : "");
    const statusKey = past ? "past" : ev.status;

    return {
      id: ev.id,
      title: pick(ev.title, lang),
      description: pick(ev.description, lang),
      community: attribution(ev),
      kind: ev.communityKind === "guest" ? "guest" : "own",
      day,
      dayNum: day.slice(8, 10),
      monthShort: fmtUTC(day, { month: "short" }).replace(".", "").toUpperCase(),
      monthLong: fmtUTC(day, { month: "long" }),
      year: day.slice(0, 4),
      weekdayShort: fmtUTC(day, { weekday: "short" })
        .replace(".", "")
        .toUpperCase(),
      longDate: fmtUTC(day, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      timeShort: startClock,
      timeRange: range,
      startsAt: ev.startsAt,
      endsAt: ev.endsAt ?? null,
      venue: ev.venue,
      address: ev.address ?? "",
      city: pick(ev.city, lang),
      online: Boolean(ev.online),
      past,
      status: statusKey,
      statusLabel: statusLabel(statusKey),
      href: eventPath(ev, lang),
      registerUrl: ev.registerUrl ? sourceLink(ev.registerUrl) : null,
      recording: ev.recording ? sourceLink(ev.recording) : null,
      speakers: ev.speakers,
    };
  });

  const lastDay = items.length ? items[items.length - 1].day : today;
  const ctaYear = lastDay.slice(0, 4);
  items.push({
    id: "cta-propose-gathering",
    title: en ? "Propose the next gathering" : "Propón el próximo encuentro",
    description: en
      ? "Share a workshop, meetup or guest community session on Peru's platform engineering timeline."
      : "Suma un taller, meetup o sesión de comunidad invitada a la línea de tiempo tech del Perú.",
    community: en ? "OPEN CALL · PEP" : "CONVOCATORIA ABIERTA · PEP",
    kind: "own",
    day: `${ctaYear}-12-31`,
    dayNum: "+",
    monthShort: en ? "NEXT" : "SIG",
    monthLong: en ? "Open Horizon" : "Próximo Horizonte",
    year: ctaYear,
    weekdayShort: "PEP",
    longDate: en ? "Open community call" : "Convocatoria abierta de comunidad",
    timeShort: "UTC−5",
    timeRange: en ? "Lima · Open call" : "Lima · Convocatoria abierta",
    startsAt: new Date(`${ctaYear}-12-31T17:00:00Z`).toISOString(),
    endsAt: null,
    venue: en ? "Your venue or online" : "Tu sede u online",
    address: "",
    city: "Perú",
    online: false,
    past: false,
    status: "open",
    statusLabel: en ? "Participate →" : "Participar →",
    href: participateHref,
    registerUrl: null,
    recording: null,
    speakers: [],
    isCta: true,
  });

  // Compute fractional todayIndex and first upcoming startIndex.
  const firstUpcoming = items.findIndex((i) => !i.isCta && !i.past);
  const startIndex =
    firstUpcoming >= 0 ? firstUpcoming : Math.max(0, items.length - 2);

  let todayIndex = 0;
  if (firstUpcoming <= 0) {
    todayIndex = 0;
  } else {
    const prevMs = Date.parse(`${items[firstUpcoming - 1].day}T12:00:00Z`);
    const nextMs = Date.parse(`${items[firstUpcoming].day}T12:00:00Z`);
    const nowMs = Date.parse(`${today}T12:00:00Z`);
    const frac =
      nextMs > prevMs
        ? Math.min(0.86, Math.max(0.18, (nowMs - prevMs) / (nextMs - prevMs)))
        : 0.5;
    todayIndex = firstUpcoming - 1 + frac;
  }

  return { items, startIndex, todayIndex };
}
