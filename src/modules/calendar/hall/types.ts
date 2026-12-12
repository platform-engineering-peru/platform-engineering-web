/** Serializable event projection consumed by the Timeline Hall client. */
export interface HallItem {
  id: string;
  title: string;
  description: string;
  community: string | null;
  kind: "own" | "guest";
  /** Lima day, YYYY-MM-DD. */
  day: string;
  dayNum: string;
  monthShort: string;
  monthLong: string;
  year: string;
  weekdayShort: string;
  longDate: string;
  /** Start time (HH:MM) in Lima. */
  timeShort: string;
  /** Start–end range in Lima, when known. */
  timeRange: string;
  startsAt: string;
  endsAt: string | null;
  venue: string;
  address: string;
  city: string;
  online: boolean;
  past: boolean;
  status: string;
  statusLabel: string;
  href: string;
  registerUrl: string | null;
  recording: string | null;
  speakers: string[];
  /** Synthetic "propose a talk" frame at the end of the timeline. */
  isCta?: boolean;
}

export interface HallCopy {
  en: boolean;
  today: string;
  todayLabel: string;
  todaySub: string;
  participateHref: string;
  markUrl: string;
}
