"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BedDouble,
  Bell,
  Building2,
  CalendarCheck,
  ChevronDown,
  ClipboardList,
  CreditCard,
  HandCoins,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  Truck,
  Upload,
  UserPlus,
  UserRoundCheck,
  Users,
  UtensilsCrossed,
  Wallet,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarItem } from "@/components/ui/sidebar";
import type { Property } from "@/lib/types";

const navGroups = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/properties", label: "Properties & rooms", icon: Building2 },
      { href: "/tenants", label: "Tenants", icon: Users },
      { href: "/bookings", label: "Bookings & visits", icon: CalendarCheck },
      { href: "/visitors", label: "Visitors", icon: UserRoundCheck },
    ],
  },
  {
    label: "Money",
    items: [
      { href: "/finance", label: "Rent & expenses", icon: Wallet },
      { href: "/deposits", label: "Deposits & refunds", icon: HandCoins },
      { href: "/payroll", label: "Payroll & vendors", icon: Truck },
      { href: "/reports", label: "Reports", icon: BarChart3 },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/complaints", label: "Complaints", icon: Wrench },
      { href: "/utilities", label: "Electricity & utilities", icon: Zap },
      { href: "/mess", label: "Mess & meals", icon: UtensilsCrossed },
      { href: "/tasks", label: "Tasks & attendance", icon: ListChecks },
      { href: "/announcements", label: "Announcements", icon: Megaphone },
    ],
  },
  {
    label: "Growth & insights",
    items: [
      { href: "/leads", label: "Leads & enquiries", icon: UserPlus },
      { href: "/activity", label: "Activity log", icon: Activity },
      { href: "/ai", label: "AI assistant", icon: Sparkles },
    ],
  },
  {
    label: "Settings",
    items: [
      { href: "/organization", label: "Organization & access", icon: ShieldCheck },
      { href: "/settings/property", label: "Property profile", icon: ClipboardList },
      { href: "/settings/team", label: "Team & roles", icon: Settings },
      { href: "/settings/billing", label: "Billing", icon: CreditCard },
      { href: "/onboarding/import", label: "Bulk import", icon: Upload },
    ],
  },
];

export function StudioShell({
  properties,
  selectedPropertyId,
  onSelectProperty,
  role,
  children,
}: {
  properties: Property[];
  selectedPropertyId: string;
  onSelectProperty: (id: string) => void;
  role: "owner" | "warden";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [desktopMode, setDesktopMode] = useState(false);
  useEffect(() => { setDesktopMode(localStorage.getItem("pgpilot-desktop-mode")==="1"); }, []);
  function toggleDesktop() { const v=!desktopMode; setDesktopMode(v); localStorage.setItem("pgpilot-desktop-mode", v?"1":"0"); }

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const nav = (onNavigate?: () => void) => (
    <>
      {navGroups.map((group) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link key={item.href} href={item.href} onClick={onNavigate} className="block">
                <SidebarItem icon={<Icon />} label={item.label} active={active} className={onNavigate ? "py-3" : undefined} />
              </Link>
            );
          })}
        </SidebarGroup>
      ))}
    </>
  );

  const account = (
    <div className="rounded-xl border border-border bg-secondary/50 px-3 py-2.5">
      <div className="text-[11px] text-muted-foreground">Signed in as</div>
      <div className="text-sm font-medium mt-0.5">{role === "owner" ? "Vansh (Owner)" : "Ramesh (Warden)"}</div>
      <div className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">{role}</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      <Sidebar className="sticky top-0 hidden h-screen w-[var(--layout-sidebar)] shrink-0 lg:flex">
        <SidebarHeader className="h-16 px-4">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-primary text-primary-foreground grid place-items-center">
              <BedDouble className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold leading-none tracking-tight">PGPilot</div>
              <div className="text-[11px] text-muted-foreground mt-1">Owner Studio</div>
            </div>
          </div>
        </SidebarHeader>
        <SidebarContent className="px-2 py-3">{nav()}</SidebarContent>
        <SidebarFooter className="p-3">{account}</SidebarFooter>
      </Sidebar>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/40"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[86vw] flex-col border-r border-border bg-background shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-primary text-primary-foreground grid place-items-center">
                  <BedDouble className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold leading-none tracking-tight">PGPilot</div>
                  <div className="text-[11px] text-muted-foreground mt-1">Owner Studio</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation"
                className="grid h-11 w-11 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-2 py-3">{nav(() => setMenuOpen(false))}</div>
            <div className="border-t border-border p-3">{account}</div>
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0" data-desktop-mode={desktopMode ? "true" : "false"}>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation"
              aria-expanded={menuOpen}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-border bg-card text-muted-foreground lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <label className="hidden text-xs text-muted-foreground sm:block">Property</label>
            {properties.length > 0 ? (
              <div className="relative min-w-0">
                <select
                  value={selectedPropertyId}
                  onChange={(e) => onSelectProperty(e.target.value)}
                  className="h-10 max-w-[52vw] appearance-none rounded-lg border border-border bg-card pl-3 pr-9 text-sm font-medium text-foreground shadow-sm focus:outline-none focus:ring-2 focus:ring-ring sm:h-9 sm:max-w-none"
                >
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} — {p.city}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              </div>
            ) : (
              <span className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-3 text-sm text-muted-foreground sm:h-9">
                No property yet
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 h-9 text-xs text-muted-foreground">
              <span className={`h-2 w-2 rounded-full ${role === "owner" ? "bg-emerald-500" : "bg-amber-400"}`} />
              {role === "owner" ? "Owner access" : "Warden access"}
            </div>
            <Link href="/announcements" className="relative h-9 w-9 grid place-items-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground" aria-label="Announcements">
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--label-high)]" />
            </Link>
            <div className="h-9 w-9 rounded-full bg-primary/10 text-primary grid place-items-center text-xs font-semibold">{role === "owner" ? "VA" : "RK"}</div>
          </div>
          <button type="button" onClick={toggleDesktop} className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground hover:text-foreground">
            {desktopMode ? "Comfort mode" : "Desktop mode"}
          </button>
        </header>
        <main className={desktopMode ? "p-3 sm:p-4 max-w-none" : "p-4 sm:p-6 max-w-[1600px]"}>{children}</main>
      </div>
    </div>
  );
}
