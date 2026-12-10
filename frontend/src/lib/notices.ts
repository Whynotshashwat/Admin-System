import type { Role } from "@/types";

/**
 * Shared notice helpers: urgency mapping, ordering, relative time and the
 * client-side "seen" / "dismissed" bookkeeping used by the dashboard and the
 * sidebar badge.
 *
 * Urgency is derived from notice_type so no schema change is required.
 */

export const NOTICE_TYPES = [
  "general",
  "academic",
  "exam",
  "fee",
  "holiday",
  "emergency",
] as const;

export const NOTICE_AUDIENCES = [
  "all",
  "students",
  "staff",
  "parents",
  "alumni",
] as const;

/** Roles that may publish, edit or delete notices (mirrors the DB policy). */
export const NOTICE_PUBLISHER_ROLES: Role[] = [
  "board",
  "principal",
  "vice_principal",
  "dean",
  "registrar",
  "hod",
  "system_admin",
];

export interface NoticeRow {
  id: string;
  title: string;
  content: string;
  notice_type: string | null;
  audience: string | null;
  department_id?: string | null;
  publish_date: string | null;
  expiry_date: string | null;
  is_pinned?: boolean | null;
  users?: { first_name?: string | null; last_name?: string | null } | null;
  departments?: { name?: string | null } | null;
}

export type UrgencyKey = "critical" | "high" | "normal" | "info";
export type UrgencyVariant = "danger" | "warning" | "info" | "outline";

export interface NoticeUrgency {
  key: UrgencyKey;
  label: string;
  variant: UrgencyVariant;
  rank: number;
  dotClass: string;
}

const CRITICAL: NoticeUrgency = {
  key: "critical",
  label: "Critical",
  variant: "danger",
  rank: 0,
  dotClass: "bg-state-danger",
};

const HIGH: NoticeUrgency = {
  key: "high",
  label: "High",
  variant: "warning",
  rank: 1,
  dotClass: "bg-state-warning",
};

const NORMAL: NoticeUrgency = {
  key: "normal",
  label: "Normal",
  variant: "info",
  rank: 2,
  dotClass: "bg-state-primary",
};

const INFO: NoticeUrgency = {
  key: "info",
  label: "Info",
  variant: "outline",
  rank: 3,
  dotClass: "bg-fg-subtle",
};

const URGENCY_BY_TYPE: Record<string, NoticeUrgency> = {
  emergency: CRITICAL,
  fee: HIGH,
  exam: HIGH,
  academic: NORMAL,
  general: INFO,
  holiday: INFO,
};

export function urgencyOf(
  notice: Pick<NoticeRow, "notice_type">
): NoticeUrgency {
  const key = (notice.notice_type ?? "").toLowerCase();
  return URGENCY_BY_TYPE[key] ?? INFO;
}

/** A notice is live until its expiry passes (no expiry = always live). */
export function isLiveNotice(notice: Pick<NoticeRow, "expiry_date">, now = Date.now()): boolean {
  if (!notice.expiry_date) return true;
  const expiry = new Date(notice.expiry_date).getTime();
  if (Number.isNaN(expiry)) return true;
  return expiry > now;
}

/** Pinned first, then urgency, then newest. Does not mutate the input. */
export function sortNotices(notices: NoticeRow[]): NoticeRow[] {
  return [...notices].sort((a, b) => {
    const pinned = Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned));
    if (pinned !== 0) return pinned;

    const rank = urgencyOf(a).rank - urgencyOf(b).rank;
    if (rank !== 0) return rank;

    const aDate = a.publish_date ? new Date(a.publish_date).getTime() : 0;
    const bDate = b.publish_date ? new Date(b.publish_date).getTime() : 0;
    return bDate - aDate;
  });
}

export function isNewerThan(
  value: string | null | undefined,
  reference: string | null
): boolean {
  if (!reference) return true;
  if (!value) return false;
  const a = new Date(value).getTime();
  const b = new Date(reference).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return false;
  return a > b;
}

export function relativeTime(value: string | null | undefined): string {
  if (!value) return "—";
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return "—";

  const diff = Date.now() - then;
  if (diff < 45_000) return "Just now";

  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return new Date(then).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatNoticeDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ------------------------------------------------------------------
// Local per-user state (demo-friendly: no read-receipt table needed)
// ------------------------------------------------------------------

const SEEN_PREFIX = "college-notices-seen:";
const DISMISSED_PREFIX = "college-notices-dismissed:";
const MAX_DISMISSED = 50;

export function readSeenAt(userId: string): string | null {
  try {
    return window.localStorage.getItem(`${SEEN_PREFIX}${userId}`);
  } catch {
    return null;
  }
}

export function writeSeenAt(userId: string, iso: string): void {
  try {
    window.localStorage.setItem(`${SEEN_PREFIX}${userId}`, iso);
  } catch {
    // Storage can be unavailable (private mode); unread state is non-critical.
  }
}

export function readDismissedNotices(userId: string): string[] {
  try {
    const raw = window.localStorage.getItem(`${DISMISSED_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

export function dismissNoticeForUser(userId: string, noticeId: string): void {
  try {
    const next = Array.from(
      new Set([noticeId, ...readDismissedNotices(userId)])
    ).slice(0, MAX_DISMISSED);
    window.localStorage.setItem(
      `${DISMISSED_PREFIX}${userId}`,
      JSON.stringify(next)
    );
  } catch {
    // Non-critical; the banner simply reappears next visit.
  }
}
