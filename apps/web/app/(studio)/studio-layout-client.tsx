"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { StudioShell } from "@/components/layout/studio-shell";
import { listProperties } from "@/lib/data";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { clearStudioSession, syncStudioSession } from "@/lib/auth-client";
import type { Property } from "@/lib/types";
import { PropertyContext, type Role } from "./property-context";

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [properties, setProperties] = useState<Property[]>([]);
  const [propertyId, setPropertyId] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [role, setRoleState] = useState<Role>("owner");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabaseBrowser.auth.getSession();
      const session = data.session;
      if (!session) { router.replace("/login?next=/dashboard"); return; }
      const ok = await syncStudioSession(session.access_token);
      if (!ok) {
        await supabaseBrowser.auth.signOut();
        await clearStudioSession();
        router.replace("/login?next=/dashboard");
        return;
      }
      if (cancelled) return;
      setReady(true);
      try {
        const p = await listProperties();
        if (!cancelled) { setProperties(p); if (p[0]) setPropertyId(p[0].id); }
      } catch (e) {
        console.error(e);
        if (!cancelled) setProperties([]);
      }
    })();

    const { data: sub } = supabaseBrowser.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        void clearStudioSession();
      } else if (session?.access_token) {
        void syncStudioSession(session.access_token);
      }
    });

    return () => { cancelled = true; sub.subscription.unsubscribe(); };
  }, [router]);

  useEffect(() => { const saved = localStorage.getItem("pgpilot-role") as Role | null; if (saved === "owner" || saved === "warden") setRoleState(saved); }, []);
  function setRole(r: Role) { setRoleState(r); localStorage.setItem("pgpilot-role", r); }

  if (!ready) return <div className="min-h-screen bg-[#F8FAFC] grid place-items-center text-sm text-slate-500">Loading workspace...</div>;

  return (
    <PropertyContext.Provider value={{ properties, propertyId, setPropertyId, refreshKey, bump: () => setRefreshKey(k=>k+1), role, setRole }}>
      <StudioShell properties={properties} selectedPropertyId={propertyId} onSelectProperty={setPropertyId} role={role}>
        {children}
      </StudioShell>
    </PropertyContext.Provider>
  );
}
