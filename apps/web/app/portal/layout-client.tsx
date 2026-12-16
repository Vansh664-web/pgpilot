"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Home, FileText, MessageSquareWarning, LogOut, CalendarClock, Megaphone, UserRoundCheck, ReceiptText, LifeBuoy, Sparkles } from "lucide-react";

const nav = [
  { href: "/portal", label: "Home", icon: Home },
  { href: "/portal/assistant", label: "Assistant", icon: Sparkles },
  { href: "/portal/receipts", label: "Receipts", icon: ReceiptText },
  { href: "/portal/complaints", label: "Complaints", icon: MessageSquareWarning },
  { href: "/portal/support", label: "Support", icon: LifeBuoy },
  { href: "/portal/announcements", label: "Announcements", icon: Megaphone },
  { href: "/portal/visitors", label: "Visitors", icon: UserRoundCheck },
  { href: "/portal/documents", label: "Documents", icon: FileText },
  { href: "/portal/notice", label: "Notice", icon: CalendarClock },
];
const primaryNav = nav.slice(0, 5);

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/portal/session", { cache: "no-store" })
      .then(async (res) => {
        const data = res.ok ? await res.json().catch(() => ({})) : {};
        return Boolean(res.ok && data.authenticated);
      })
      .catch(() => false)
      .then((authed) => {
        if (cancelled) return;
        if (!authed && pathname !== "/portal/login") {
          router.replace("/portal/login");
        } else if (authed && pathname === "/portal/login") {
          router.replace("/portal");
        } else {
          setReady(true);
        }
      });
    return () => { cancelled = true; };
  }, [pathname, router]);

  async function logout() {
    try {
      await fetch("/api/portal/logout", { method: "POST" });
    } catch {
      // clear client navigation anyway; cookie expires server-side when reachable
    }
    router.replace("/portal/login");
    router.refresh();
  }

  if (pathname === "/portal/login") return <div className="min-h-screen bg-slate-50 text-foreground">{children}</div>;
  if (!ready) return <div className="min-h-screen bg-slate-50" aria-busy="true" />;

  return (
    <div className="min-h-screen bg-slate-50 text-foreground">
      <div className="mx-auto max-w-6xl min-h-screen md:flex md:gap-6 md:px-6 md:py-6">
        <aside className="hidden md:flex md:w-64 md:flex-col md:shrink-0 md:rounded-3xl md:border md:border-border md:bg-background md:p-4 md:shadow-sm md:h-fit md:sticky md:top-6">
          <div className="px-2 py-2 mb-4">
            <div className="text-sm font-semibold tracking-tight text-primary">PGPilot</div>
            <div className="text-[11px] text-muted-foreground">Tenant portal</div>
          </div>
          <nav className="space-y-1">
            {nav.map(item => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link key={item.href} href={item.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${active ? "text-primary bg-primary/8 font-medium" : "text-muted-foreground hover:bg-muted/40"}`}>
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <button onClick={logout} className="mt-6 flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground">
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </aside>

        <div className="mx-auto max-w-md md:max-w-none md:flex-1 min-h-screen md:min-h-0 bg-background md:rounded-3xl md:border md:border-border md:shadow-sm border-x md:border-x border-border/60">
          <header className="sticky top-0 z-20 h-14 border-b border-border bg-background/95 backdrop-blur px-4 md:px-6 flex items-center justify-between md:rounded-t-3xl">
            <div className="md:hidden">
              <div className="text-sm font-semibold tracking-tight text-primary">PGPilot</div>
              <div className="text-[11px] text-muted-foreground">Tenant portal</div>
            </div>
            <div className="hidden md:block text-sm font-medium text-foreground">
              {nav.find(n => n.href === pathname)?.label || "Tenant portal"}
            </div>
            <button onClick={logout} className="md:hidden h-8 px-2 rounded-lg text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
            <div className="hidden md:block text-xs text-muted-foreground">Secure tenant view</div>
          </header>
          <main className="p-4 md:p-6 pb-24 md:pb-6">{children}</main>
          <nav className="md:hidden fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md border-t border-border bg-background/95 backdrop-blur px-2 py-2 grid grid-cols-5 gap-1">
            {primaryNav.map(item => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link key={item.href} href={item.href} className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] ${active ? "text-primary bg-primary/8" : "text-muted-foreground"}`}>
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}
