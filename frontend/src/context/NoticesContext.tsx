import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "@/context/AuthContext";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  isLiveNotice,
  isNewerThan,
  readSeenAt,
  writeSeenAt,
  type NoticeRow,
} from "@/lib/notices";

const NOTICE_SELECT =
  "id, title, content, notice_type, audience, publish_date, expiry_date, is_pinned, users(first_name, last_name), departments(name)";

const NOTICE_LIMIT = 50;

interface NoticesContextValue {
  /** Live (non-expired) notices visible to the current user, newest first. */
  notices: NoticeRow[];
  isLoading: boolean;
  error: string | null;
  /** Count of notices published after the user last opened Messages. */
  unreadCount: number;
  seenAt: string | null;
  isUnread: (notice: Pick<NoticeRow, "publish_date">) => boolean;
  markAllRead: () => void;
  refresh: () => Promise<void>;
}

const NoticesContext = createContext<NoticesContextValue | undefined>(undefined);

export function NoticesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [notices, setNotices] = useState<NoticeRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seenAt, setSeenAt] = useState<string | null>(null);

  useEffect(() => {
    setSeenAt(userId ? readSeenAt(userId) : null);
  }, [userId]);

  const load = useCallback(
    async (silent = false) => {
      if (!isSupabaseConfigured || !userId) {
        setNotices([]);
        setError(null);
        setIsLoading(false);
        return;
      }

      if (!silent) setIsLoading(true);

      try {
        const { data, error: queryError } = await supabase
          .from("notices")
          .select(NOTICE_SELECT)
          .order("is_pinned", { ascending: false })
          .order("publish_date", { ascending: false })
          .limit(NOTICE_LIMIT);

        if (queryError) throw queryError;

        const rows = ((data ?? []) as unknown as NoticeRow[]).filter((notice) =>
          isLiveNotice(notice)
        );
        setNotices(rows);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load notices."
        );
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Realtime: publishing in one tab updates every other open tab.
  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return;

    const channel = supabase
      .channel(`notices-live-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notices" },
        () => {
          void load(true);
        }
      )
      .subscribe((status) => {
        // Any status change is informational; the subscription callback above
        // is the only thing that matters for correctness.
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          void load(true);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, load]);

  const markAllRead = useCallback(() => {
    if (!userId) return;
    const iso = new Date().toISOString();
    writeSeenAt(userId, iso);
    setSeenAt(iso);
  }, [userId]);

  const isUnread = useCallback(
    (notice: Pick<NoticeRow, "publish_date">) =>
      isNewerThan(notice.publish_date, seenAt),
    [seenAt]
  );

  const unreadCount = useMemo(() => {
    if (!notices.length) return 0;
    if (!seenAt) return notices.length;
    return notices.filter((notice) => isNewerThan(notice.publish_date, seenAt))
      .length;
  }, [notices, seenAt]);

  const value = useMemo<NoticesContextValue>(
    () => ({
      notices,
      isLoading,
      error,
      unreadCount,
      seenAt,
      isUnread,
      markAllRead,
      refresh: () => load(),
    }),
    [notices, isLoading, error, unreadCount, seenAt, isUnread, markAllRead, load]
  );

  return (
    <NoticesContext.Provider value={value}>
      {children}
    </NoticesContext.Provider>
  );
}

export function useNotices() {
  const ctx = useContext(NoticesContext);
  if (!ctx) {
    throw new Error("useNotices must be used within a NoticesProvider");
  }
  return ctx;
}
