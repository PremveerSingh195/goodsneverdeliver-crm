"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { formatDateTime } from "@/lib/utils";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export interface SellerNotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string | Date;
}

export function SellerNotificationsClient({
  initialNotifications,
  unreadCount,
}: {
  initialNotifications: SellerNotificationItem[];
  unreadCount: number;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialNotifications);
  const [unread, setUnread] = useState(unreadCount);
  const [loading, setLoading] = useState(false);

  async function markRead(notificationId?: string, markAll = false) {
    setLoading(true);
    try {
      const res = await fetch("/api/seller/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ notificationId, markAll }),
      });
      if (res.ok) {
        if (markAll) {
          setItems((prev) => prev.map((i) => ({ ...i, isRead: true })));
          setUnread(0);
          toast.success("All notifications marked as read");
        } else if (notificationId) {
          setItems((prev) =>
            prev.map((i) =>
              i.id === notificationId ? { ...i, isRead: true } : i
            )
          );
          setUnread((prev) => Math.max(0, prev - 1));
        }
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {unread} unread notification(s)
        </p>
        {unread > 0 ? (
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => void markRead(undefined, true)}
          >
            <CheckCheck className="size-4" /> Mark all as read
          </Button>
        ) : null}
      </div>

      <Card>
        <CardContent className="divide-y divide-border p-0">
          {items.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No notifications yet.
            </div>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`flex flex-wrap items-start justify-between gap-3 p-4 ${
                  n.isRead ? "bg-card" : "bg-sky-50/40"
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Bell className="size-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium">{n.title}</span>
                    {!n.isRead ? <StatusBadge status="PENDING" /> : null}
                  </div>
                  <p className="text-xs text-muted-foreground">{n.message}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatDateTime(n.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {n.linkUrl ? (
                    <Button size="sm" variant="outline" asChild>
                      <Link href={n.linkUrl}>Open</Link>
                    </Button>
                  ) : null}
                  {!n.isRead ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={loading}
                      onClick={() => void markRead(n.id, false)}
                    >
                      Mark read
                    </Button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
