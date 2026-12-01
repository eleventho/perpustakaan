"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Clock, ArrowUpCircle, BookOpen, ArrowRight } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  useNotifications,
  type AppNotification,
  type NotificationCategory,
} from "@/lib/notification-context";
import type { MockUserActiveReservation } from "@/mocks";

interface ReservationPopoverProps {
  userReservation?: MockUserActiveReservation | null;
}

export function ReservationPopover({
  userReservation: _userReservation,
}: ReservationPopoverProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const { notifications, unreadCount, markAsRead } = useNotifications();

  const recentNotifications = React.useMemo(
    () => notifications.slice(0, 3),
    [notifications]
  );

  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

  const handleNotificationClick = async (item: AppNotification) => {
    await markAsRead(item.id);
    setOpen(false);
    router.push(item.href);
  };

  const getIcon = (kategori: NotificationCategory) => {
    switch (kategori) {
      case "antrean":
        return <ArrowUpCircle className="h-4 w-4 text-primary shrink-0 mt-0.5" />;
      case "riwayat":
        return <BookOpen className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />;
      case "peminjaman":
      default:
        return <Clock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />;
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative inline-flex h-10 w-10 items-center justify-center bg-transparent border-none p-0 text-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full cursor-pointer"
          aria-label={
            unreadCount > 0
              ? `Notifikasi (${unreadCount} belum dibaca)`
              : "Notifikasi"
          }
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full bg-primary text-[10px] font-bold leading-none text-white">
              {badgeText}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-[330px] sm:w-[370px] p-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" />
            <h4 className="font-semibold text-sm text-foreground">
              Notifikasi
            </h4>
          </div>
          {unreadCount > 0 && (
            <span className="text-[11px] font-semibold text-primary">
              {unreadCount} belum dibaca
            </span>
          )}
        </div>

        {recentNotifications.length > 0 ? (
          <div className="mt-2 divide-y divide-border/70">
            {recentNotifications.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNotificationClick(item)}
                className={cn(
                  "w-full flex items-start gap-3 px-2 py-2.5 text-left transition-all duration-200 hover:bg-primary-soft/60 hover:translate-x-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md cursor-pointer",
                  !item.sudahDibaca ? "bg-primary-soft/30" : "opacity-75"
                )}
              >
                {getIcon(item.kategori)}
                <div className="flex-1 min-w-0 space-y-0.5">
                  <p
                    className={cn(
                      "text-xs leading-relaxed text-foreground",
                      !item.sudahDibaca ? "font-semibold" : "font-normal text-muted-foreground"
                    )}
                  >
                    {item.pesan}
                  </p>
                  <span className="text-[11px] text-muted-foreground block">
                    {item.waktuTeks}
                  </span>
                </div>
                {!item.sudahDibaca && (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-primary shrink-0 mt-1.5"
                  />
                )}
              </button>
            ))}
          </div>
        ) : (
          <div className="py-7 text-center">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Bell className="h-4 w-4" />
            </div>
            <p className="text-xs font-semibold text-foreground">
              Belum Ada Notifikasi
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground max-w-[240px] mx-auto">
              Informasi peminjaman, antrean, dan riwayat membaca akan muncul di sini.
            </p>
          </div>
        )}

        <div className="mt-3 pt-2.5 border-t border-border">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="w-full justify-center gap-1.5 text-xs font-semibold text-primary hover:bg-primary-soft/60"
          >
            <Link href="/notifikasi" onClick={() => setOpen(false)}>
              <span>Lebih Banyak</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
