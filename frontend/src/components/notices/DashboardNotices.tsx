import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Megaphone, Pin, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useNotices } from "@/context/NoticesContext";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";
import { hasAnyRole } from "@/lib/auth";
import type { Role } from "@/types";
import {
  dismissNoticeForUser,
  readDismissedNotices,
  relativeTime,
  sortNotices,
  urgencyOf,
  NOTICE_PUBLISHER_ROLES,
  type NoticeRow,
} from "@/lib/notices";

/** Urgency badge derived from notice_type (Critical / High / Normal / Info). */
export function UrgencyBadge({
  notice,
  withDot = true,
}: {
  notice: Pick<NoticeRow, "notice_type">;
  withDot?: boolean;
}) {
  const urgency = urgencyOf(notice);
  return (
    <Badge variant={urgency.variant} className="gap-1.5">
      {withDot && (
        <span
          className={cn("h-1.5 w-1.5 rounded-full", urgency.dotClass)}
          aria-hidden="true"
        />
      )}
      {urgency.label}
    </Badge>
  );
}

/**
 * Full-width banner for the newest live emergency notice. Dismissals are
 * remembered per user so a refresh does not bring it back.
 */
export function EmergencyNoticeBanner() {
  const { user } = useAuth();
  const { notices, isLoading } = useNotices();
  const navigate = useNavigate();

  const [dismissed, setDismissed] = useState<string[]>(() =>
    user ? readDismissedNotices(user.id) : []
  );

  const critical = sortNotices(notices).find(
    (notice) =>
      urgencyOf(notice).key === "critical" && !dismissed.includes(notice.id)
  );

  if (isLoading || !critical) return null;

  const handleDismiss = () => {
    if (!user) return;
    dismissNoticeForUser(user.id, critical.id);
    setDismissed(readDismissedNotices(user.id));
  };

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-state-danger-border bg-state-danger-soft p-3.5 text-sm"
    >
      <span className="relative mt-1 flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full rounded-full bg-state-danger opacity-70 motion-safe:animate-ping" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-state-danger" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-2xs font-semibold uppercase tracking-[0.12em] text-state-danger">
            Emergency
          </span>
          <span className="font-semibold text-fg">{critical.title}</span>
        </div>
        <p className="mt-0.5 line-clamp-2 text-fg">{critical.content}</p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="link"
          size="sm"
          onClick={() => navigate("/messages")}
          aria-label={`Read emergency notice: ${critical.title}`}
        >
          Read
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={handleDismiss}
          aria-label="Dismiss emergency notice"
          title="Dismiss"
          className="text-fg-muted hover:text-fg"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

function NoticeSkeleton() {
  return (
    <div className="space-y-4 px-2 py-2 motion-safe:animate-pulse">
      {[0, 1, 2].map((row) => (
        <div key={row} className="space-y-2">
          <div className="h-3 w-16 rounded bg-surface-muted" />
          <div className="h-3.5 w-3/4 rounded bg-surface-muted" />
          <div className="h-3 w-full rounded bg-surface-muted" />
        </div>
      ))}
    </div>
  );
}

/**
 * Dashboard column: the three most relevant notices with urgency badges,
 * unread markers and a shortcut to the full Messages page.
 */
export function NoticePanel() {
  const { user } = useAuth();
  const { notices, isLoading, error, unreadCount, isUnread, refresh } =
    useNotices();
  const navigate = useNavigate();

  const canPublish = hasAnyRole(user?.role as Role | undefined, NOTICE_PUBLISHER_ROLES);
  const latest = sortNotices(notices).slice(0, 3);

  return (
    <Card padded={false} className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-semibold tracking-tight text-fg">
            Campus Notices
          </h3>
          <p className="mt-0.5 text-sm text-fg-subtle">
            Latest announcements for you.
          </p>
        </div>
        {unreadCount > 0 && (
          <Badge variant="danger" className="shrink-0">
            {unreadCount > 9 ? "9+" : unreadCount} new
          </Badge>
        )}
      </div>

      <div className="mt-3 flex-1 px-3">
        {isLoading ? (
          <NoticeSkeleton />
        ) : error ? (
          <div className="px-2 py-4">
            <p className="text-sm font-medium text-state-danger">
              Could not load notices.
            </p>
            <p className="mt-0.5 line-clamp-2 text-xs text-fg-subtle" title={error}>
              {error}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => {
                void refresh();
              }}
            >
              Retry
            </Button>
          </div>
        ) : latest.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
            <Megaphone className="h-6 w-6 text-fg-subtle" aria-hidden="true" />
            <p className="text-sm font-medium text-fg">
              {canPublish ? "No notices yet" : "No notices right now"}
            </p>
            <p className="text-xs leading-relaxed text-fg-subtle">
              {canPublish
                ? "Publish an announcement to reach your audience."
                : "Check back later for announcements."}
            </p>
            {canPublish && (
              <Button
                variant="outline"
                size="sm"
                className="mt-1"
                onClick={() => navigate("/messages")}
              >
                Publish a notice
              </Button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {latest.map((notice) => {
              const urgency = urgencyOf(notice);
              return (
                <li key={notice.id}>
                  <button
                    type="button"
                    onClick={() => navigate("/messages")}
                    className="group flex w-full items-start gap-2.5 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-primary"
                  >
                    <span
                      className={cn(
                        "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                        urgency.dotClass
                      )}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <UrgencyBadge notice={notice} withDot={false} />
                        {notice.is_pinned && (
                          <Pin
                            className="h-3 w-3 text-accent-600 dark:text-accent-300"
                            aria-label="Pinned"
                          />
                        )}
                        {isUnread(notice) && <Badge variant="info">New</Badge>}
                      </span>
                      <span className="mt-1 line-clamp-2 block text-sm font-medium text-fg group-hover:text-state-primary">
                        {notice.title}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-fg-subtle">
                        {notice.content}
                      </span>
                      <time
                        dateTime={notice.publish_date ?? undefined}
                        className="mt-1 block text-2xs font-medium tracking-wide text-fg-subtle"
                      >
                        {relativeTime(notice.publish_date)}
                      </time>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mt-3 border-t border-line p-2">
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          onClick={() => navigate("/messages")}
        >
          <span className="flex w-full items-center justify-between">
            View all notices
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Button>
      </div>
    </Card>
  );
}
