"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { StudioShell } from "@/components/layout/studio-shell";
import { listProperties } from "@/lib/data";
import { supabaseBrowser } from "@/lib/supabase/browser";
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
    supabaseBrowser.auth.getSession().then(({ data }) => {
      if (!data.session) { router.replace("/login?next=/dashboard"); return; }
      document.cookie = `pgpilot_session=${encodeURIComponent(data.session.access_token)}; path=/; max-age=${60 * 60 * 24 * 7}; samesite=lax`;
      setReady(true);
      listProperties().then(p => { setProperties(p); if (p[0]) setPropertyId(p[0].id); }).catch((e) => { console.error(e); setProperties([]); });
    });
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
