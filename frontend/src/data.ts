import { format } from "date-fns";

export type Pill = {
  id: string;
  user_id: string;
  profile_id: string;
  name: string;
  purpose: string;
  dosage: string;
  shape: string;
  color: string;
  imprint: string;
  image_base64: string | null;
  times: string[];
  days_of_week: number[];
  stock: number;
  low_stock_threshold: number;
  notes: string;
  created_at: string;
};

export type DoseLog = {
  id: string;
  user_id: string;
  pill_id: string;
  profile_id: string;
  scheduled_time: string;
  scheduled_date: string;
  status: "taken" | "skipped" | "missed";
  logged_at: string;
};

export type Profile = {
  id: string;
  user_id: string;
  name: string;
  relation: string;
  color: string;
  avatar_url: string | null;
  created_at: string;
};

export function todayYMD(): string {
  return format(new Date(), "yyyy-MM-dd");
}

// JS Date.getDay(): 0=Sun, 1=Mon... ; we store 0=Mon so remap.
export function todayMonIndex(): number {
  const d = new Date().getDay();
  return d === 0 ? 6 : d - 1;
}

export type ScheduleSlot = {
  pill: Pill;
  time: string;
  status: "taken" | "skipped" | "missed" | "pending";
  log?: DoseLog;
};

export function buildTodaySchedule(pills: Pill[], logs: DoseLog[]): ScheduleSlot[] {
  const dow = todayMonIndex();
  const today = todayYMD();
  const slots: ScheduleSlot[] = [];
  for (const p of pills) {
    if (!p.days_of_week?.includes(dow)) continue;
    for (const t of p.times || []) {
      const log = logs.find(
        (l) => l.pill_id === p.id && l.scheduled_date === today && l.scheduled_time === t
      );
      slots.push({
        pill: p,
        time: t,
        status: (log?.status as any) || "pending",
        log,
      });
    }
  }
  slots.sort((a, b) => a.time.localeCompare(b.time));
  return slots;
}

export function prettyTime(t: string): string {
  const [hh, mm] = t.split(":");
  let h = parseInt(hh, 10);
  const m = mm || "00";
  const suffix = h >= 12 ? "PM" : "AM";
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return `${h}:${m} ${suffix}`;
}
