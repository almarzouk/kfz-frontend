import { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, Trash2, X, Loader2, AlertTriangle, Package, ClipboardList, Info, CalendarDays, Euro, Users, Mail } from 'lucide-react';
import api from '@/lib/api';
import type { AppNotification } from '@/types';

const TYPE_STYLES: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  low_stock:    { icon: Package,       color: 'text-amber-600',  bg: 'bg-amber-50' },
  order_status: { icon: ClipboardList, color: 'text-blue-600',   bg: 'bg-blue-50' },
  sla_overdue:  { icon: AlertTriangle, color: 'text-red-600',    bg: 'bg-red-50' },
  appointment:  { icon: CalendarDays,  color: 'text-purple-600', bg: 'bg-purple-50' },
  invoice:      { icon: Euro,          color: 'text-green-600',  bg: 'bg-green-50' },
  reminder:     { icon: AlertTriangle, color: 'text-orange-600', bg: 'bg-orange-50' },
  user:         { icon: Users,         color: 'text-teal-600',   bg: 'bg-teal-50' },
  platform_message:      { icon: Mail,      color: 'text-indigo-600', bg: 'bg-indigo-50' },
  platform_announcement: { icon: Mail,      color: 'text-amber-600',  bg: 'bg-amber-50' },
  general:      { icon: Info,          color: 'text-slate-600',  bg: 'bg-slate-50' },
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'gerade eben';
  if (m < 60) return `vor ${m} Min.`;
  const h = Math.floor(m / 60);
  if (h < 24) return `vor ${h} Std.`;
  return new Date(iso).toLocaleDateString('de-DE');
}

export function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(() => {
    api.get('/notifications')
      .then((res) => {
        const data = res.data.data ?? [];
        const count = res.data.unread_count ?? 0;
        setNotifications(data);
        setUnread(count);
        // Update document title badge
        const base = document.title.replace(/^\(\d+\) /, '');
        document.title = count > 0 ? `(${count}) ${base}` : base;
      })
      .catch(() => {});
  }, []);

  // Poll every 15s for fresh notifications
  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const markRead = async (id: number) => {
    await api.put(`/notifications/${id}/read`).catch(() => {});
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read_at: new Date().toISOString() } : n));
    setUnread((u) => Math.max(0, u - 1));
  };

  const markAllRead = async () => {
    setLoading(true);
    await api.post('/notifications/read-all').catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
    setUnread(0);
    setLoading(false);
  };

  const remove = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    await api.delete(`/notifications/${id}`).catch(() => {});
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    const wasUnread = notifications.find((n) => n.id === id)?.read_at === null;
    if (wasUnread) setUnread((u) => Math.max(0, u - 1));
  };

  const handleClick = (n: AppNotification) => {
    if (!n.read_at) markRead(n.id);
    if (n.action_url) {
      navigate(n.action_url);
      setOpen(false);
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-xl p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        title="Benachrichtigungen"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-50 w-80 rounded-xl border bg-background shadow-xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <span className="text-sm font-semibold">
              Benachrichtigungen
              {unread > 0 && (
                <span className="ml-2 text-xs bg-red-100 text-red-600 rounded-full px-1.5 py-0.5 font-bold">
                  {unread}
                </span>
              )}
            </span>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <button
                  onClick={markAllRead}
                  disabled={loading}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 px-2 py-1 rounded hover:bg-blue-50"
                >
                  {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                  Alle lesen
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="rounded p-1 hover:bg-muted text-muted-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto divide-y">
            {notifications.length === 0 ? (
              <div className="py-10 text-center">
                <Bell className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" />
                <p className="text-sm text-muted-foreground">Keine Benachrichtigungen</p>
              </div>
            ) : (
              notifications.map((n) => {
                const style = TYPE_STYLES[n.type] ?? TYPE_STYLES.general;
                const Icon = style.icon;
                return (
                  <div
                    key={n.id}
                    onClick={() => handleClick(n)}
                    className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors ${
                      n.read_at ? 'hover:bg-muted/40' : 'bg-blue-50/40 hover:bg-blue-50/70 dark:bg-blue-950/10'
                    }`}
                  >
                    <div className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${style.bg}`}>
                      <Icon className={`h-3.5 w-3.5 ${style.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm leading-snug ${n.read_at ? 'text-muted-foreground' : 'font-semibold text-foreground'}`}>
                        {n.title}
                      </p>
                      {n.message && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">{n.message}</p>
                      )}
                      <p className="text-[11px] text-muted-foreground/60 mt-0.5">{timeAgo(n.created_at)}</p>
                    </div>
                    <button
                      onClick={(e) => remove(n.id, e)}
                      className="shrink-0 mt-0.5 rounded p-0.5 text-muted-foreground/40 hover:text-red-500 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="border-t px-4 py-2.5">
              <button
                onClick={async () => {
                  await api.delete('/notifications/read').catch(() => {});
                  fetchNotifications();
                }}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Gelesene löschen
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
