"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingBag,
  TrendingUp,
  RotateCcw,
  Receipt,
  Wallet,
  CreditCard,
  ArrowLeftRight,
  Store,
  UserCheck,
  Settings,
  Bell,
  ShieldCheck,
  FileCheck2,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  ExternalLink,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ROUTES } from "@/constants/routes";
import { signOut } from "@/lib/auth-client";
import { publicEnv } from "@/lib/env";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { toggleSidebarCollapsed } from "@/redux/features/uiSlice";
import { useGetSellerNotificationsQuery } from "@/redux/services/crmApi";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface NavItem {
  label: string;
  href: string;
  iconName: string;
}

const ICON_MAP = {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingBag,
  TrendingUp,
  RotateCcw,
  Receipt,
  Wallet,
  CreditCard,
  ArrowLeftRight,
  Store,
  UserCheck,
  Settings,
  Bell,
  ShieldCheck,
  FileCheck2,
  Users,
} as const;

const SELLER_NAV: NavItem[] = [
  { label: "Dashboard", href: ROUTES.sellerDashboard, iconName: "LayoutDashboard" },
  { label: "Products", href: ROUTES.sellerProducts, iconName: "Package" },
  { label: "Inventory", href: ROUTES.sellerInventory, iconName: "Boxes" },
  { label: "Orders", href: ROUTES.sellerOrders, iconName: "ShoppingBag" },
  { label: "Sales", href: ROUTES.sellerSales, iconName: "TrendingUp" },
  { label: "Returns", href: ROUTES.sellerReturns, iconName: "RotateCcw" },
  { label: "Refunds", href: ROUTES.sellerRefunds, iconName: "Receipt" },
  { label: "Earnings", href: ROUTES.sellerEarnings, iconName: "Wallet" },
  { label: "Transactions", href: ROUTES.sellerTransactions, iconName: "ArrowLeftRight" },
  { label: "Payouts", href: ROUTES.sellerPayouts, iconName: "CreditCard" },
  { label: "Store", href: ROUTES.sellerStore, iconName: "Store" },
  { label: "Profile", href: ROUTES.sellerProfile, iconName: "UserCheck" },
  { label: "Notifications", href: ROUTES.sellerNotifications, iconName: "Bell" },
  { label: "Settings", href: ROUTES.sellerSettings, iconName: "Settings" },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: ROUTES.adminDashboard, iconName: "LayoutDashboard" },
  { label: "Applications", href: ROUTES.adminApplications, iconName: "FileCheck2" },
  { label: "Sellers", href: ROUTES.adminSellers, iconName: "Users" },
  { label: "Products", href: ROUTES.adminProducts, iconName: "Package" },
  { label: "Orders", href: ROUTES.adminOrders, iconName: "ShoppingBag" },
  { label: "Returns", href: ROUTES.adminReturns, iconName: "RotateCcw" },
  { label: "Refunds", href: ROUTES.adminRefunds, iconName: "Receipt" },
  { label: "Settings", href: ROUTES.adminSettings, iconName: "Settings" },
];

export function CrmShell({
  mode,
  user,
  storeName,
  storeSlug,
  sellerCode,
  children,
}: {
  mode: "seller" | "admin";
  user: { name: string; email: string; role: string };
  storeName?: string;
  storeSlug?: string;
  sellerCode?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const collapsed = useAppSelector((s) => s.ui.sidebarCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: notifData } = useGetSellerNotificationsQuery(
    { unreadOnly: true, limit: 5 },
    { skip: mode !== "seller" }
  );

  const navItems = mode === "seller" ? SELLER_NAV : ADMIN_NAV;
  const unreadCount = notifData?.unreadCount ?? 0;

  async function handleLogout() {
    await signOut();
    toast.success("Signed out");
    router.push(ROUTES.login);
    router.refresh();
  }

  function renderNavLinks(isMobile = false) {
    return (
      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
        {navItems.map((item) => {
          const Icon =
            ICON_MAP[item.iconName as keyof typeof ICON_MAP] ?? LayoutDashboard;
          const active =
            pathname === item.href ||
            (item.href !== ROUTES.sellerDashboard &&
              item.href !== ROUTES.adminDashboard &&
              pathname.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => isMobile && setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
              title={collapsed && !isMobile ? item.label : undefined}
            >
              <Icon className="size-4 shrink-0" />
              {!collapsed || isMobile ? (
                <span className="truncate flex-1">{item.label}</span>
              ) : null}
              {(!collapsed || isMobile) &&
              item.href === ROUTES.sellerNotifications &&
              unreadCount > 0 ? (
                <span className="ml-auto rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {unreadCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden md:flex flex-col border-r border-sidebar-border bg-sidebar transition-all duration-200 shrink-0",
          collapsed ? "w-16" : "w-62"
        )}
      >
        <div className="h-14 flex items-center justify-between border-b border-sidebar-border px-3">
          {!collapsed ? (
            <Link
              href={mode === "seller" ? ROUTES.sellerDashboard : ROUTES.adminDashboard}
              className="flex items-center gap-2 min-w-0"
            >
              <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                {mode === "admin" ? (
                  <ShieldCheck className="size-4" />
                ) : (
                  <Store className="size-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">
                  {mode === "admin" ? "Platform Admin" : storeName ?? "Seller CRM"}
                </p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {mode === "admin" ? "Private Console" : sellerCode ?? "Merchant Portal"}
                </p>
              </div>
            </Link>
          ) : null}

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => dispatch(toggleSidebarCollapsed())}
            aria-label="Toggle sidebar"
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <PanelLeftClose className="size-4" />
            )}
          </Button>
        </div>

        {renderNavLinks(false)}

        <div className="border-t border-sidebar-border p-3">
          {!collapsed ? (
            <div className="mb-2 rounded-lg bg-muted/60 px-2.5 py-2">
              <p className="text-xs font-medium truncate">{user.name}</p>
              <p className="text-[11px] text-muted-foreground truncate">
                {user.email}
              </p>
            </div>
          ) : null}
          <Button
            variant="ghost"
            size={collapsed ? "icon-sm" : "sm"}
            className="w-full justify-start text-muted-foreground hover:text-destructive"
            onClick={handleLogout}
          >
            <LogOut className="size-4 shrink-0" />
            {!collapsed ? <span>Sign out</span> : null}
          </Button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-sidebar border-r border-border">
            <div className="h-14 flex items-center justify-between border-b border-border px-4">
              <span className="text-sm font-semibold">
                {mode === "admin" ? "Platform Admin" : storeName ?? "Seller CRM"}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setMobileOpen(false)}
              >
                <X className="size-4" />
              </Button>
            </div>
            {renderNavLinks(true)}
            <div className="border-t border-border p-3">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start text-muted-foreground"
                onClick={handleLogout}
              >
                <LogOut className="size-4" />
                <span>Sign out</span>
              </Button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-border bg-card/90 backdrop-blur-xs sticky top-0 z-30 px-4 md:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon-sm"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-4" />
            </Button>
            <div className="flex items-center gap-2 min-w-0">
              <Badge variant={mode === "admin" ? "default" : "secondary"}>
                {mode === "admin" ? "ADMIN" : "SELLER"}
              </Badge>
              <span className="text-sm font-medium text-muted-foreground truncate hidden sm:inline">
                {mode === "admin"
                  ? "Marketplace Governance & Moderation"
                  : storeName ?? "Seller Workspace"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {mode === "seller" ? (
              <>
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={
                      storeSlug
                        ? `${publicEnv.storefrontUrl}/products?seller=${encodeURIComponent(storeSlug)}`
                        : publicEnv.storefrontUrl
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink className="size-3.5" />
                    <span className="hidden sm:inline">Preview Storefront</span>
                  </a>
                </Button>
                <Button variant="ghost" size="icon-sm" asChild className="relative">
                  <Link
                    href={ROUTES.sellerNotifications}
                    aria-label="Notifications"
                  >
                    <Bell className="size-4" />
                    {unreadCount > 0 ? (
                      <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    ) : null}
                  </Link>
                </Button>
              </>
            ) : (
              <Button variant="outline" size="sm" asChild>
                <a
                  href={publicEnv.storefrontUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink className="size-3.5" />
                  <span className="hidden sm:inline">View Storefront</span>
                </a>
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
