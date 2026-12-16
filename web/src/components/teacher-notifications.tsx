"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { notificationDestination } from "@/lib/notification-destination";

type Notice = { id: string; title: string; body: string; href: string | null; read_at: string | null };

export default function TeacherNotifications() {
  const router = useRouter();
  const [items, setItems] = useState<Notice[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const db = createClient();
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) { setItems([]); return; }
    const { data, error: queryError } = await db.from("notifications")
      .select("id,title,body,href,read_at").eq("user_id", user.id)
      .order("created_at", { ascending: false }).limit(30);
    if (queryError) { setError("Could not load notifications."); return; }
    setError(""); setItems((data ?? []) as Notice[]);
  }, []);
  useEffect(() => {
    void Promise.resolve().then(load);
    const timer = window.setInterval(() => void load(), 30000);
    const refresh = () => void load();
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [load]);
  async function selectNotice(item: Notice) {
    if (!item.read_at) {
      const { error: updateError } = await createClient().rpc("mark_notification_read", { p_notification_id: item.id });
      if (updateError) { setError("Could not mark this notification as read."); return; }
      setItems((rows) => rows.map((row) => row.id === item.id ? { ...row, read_at: new Date().toISOString() } : row));
    }
    setOpen(false);
    const destination = notificationDestination(item.href);
    if (destination) router.push(destination);
  }
  const unread = items.filter((item) => !item.read_at).length;
  return <div className="teacher-notifications">
    <button type="button" className="teacher-bell-button" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => { setOpen(!open); if (!open) void load(); }}>
      <Bell size={20} />{unread > 0 && <span className="teacher-bell-dot" />}
    </button>
    {open && <section className="teacher-notification-panel" aria-label="Teacher notifications">
      <div className="teacher-notification-heading"><strong>Notifications</strong><span>{unread} unread</span></div>
      {error && <p role="alert">{error} <button type="button" onClick={() => void load()}>Retry</button></p>}
      {!error && !items.length && <p>No notifications yet.</p>}
      {items.map((item) => <button type="button" key={item.id} className={`teacher-notification-item ${item.read_at ? "" : "unread"}`} onClick={() => void selectNotice(item)}>
        <strong>{item.title}</strong><span>{item.body}</span>
      </button>)}
    </section>}
  </div>;
}
