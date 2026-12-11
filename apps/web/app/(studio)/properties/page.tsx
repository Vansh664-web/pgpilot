"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getDashboardData } from "@/lib/data";
import { useProperty } from "../property-context";
import { inr } from "@/lib/format";
import type { Floor, Room, Bed } from "@/lib/types";

export default function PropertiesPage() {
  const { propertyId, properties } = useProperty();
  const [floors, setFloors] = useState<Floor[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  useEffect(() => { if (propertyId) getDashboardData(propertyId).then(d => { setFloors(d.floors); setRooms(d.rooms); setBeds(d.beds); }); }, [propertyId]);
  const property = properties.find(p=>p.id===propertyId);
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">{property?.name}</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Properties & rooms</h1>
      </div>
      <div className="space-y-4">
        {floors.map(floor => (
          <Card key={floor.id}>
            <CardHeader className="pb-3"><CardTitle className="text-base">{floor.name}</CardTitle></CardHeader>
            <CardContent className="pt-0 space-y-3">
              {rooms.filter(r=>r.floor_id===floor.id).map(room => {
                const roomBeds = beds.filter(b=>b.room_id===room.id);
                return (
                  <div key={room.id} className="rounded-xl border border-border p-4 flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <div className="text-sm font-medium">{room.name} <span className="text-muted-foreground font-normal">· {room.room_type} sharing</span></div>
                      <div className="text-xs text-muted-foreground mt-1">{inr(Number(room.monthly_rent))}/month · Deposit {inr(Number(room.security_deposit))} · {roomBeds.length} beds</div>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {roomBeds.map(b => <Badge key={b.id} variant={b.status==='occupied'?'low':b.status==='notice'?'medium':'high'}>{b.label}: {b.status}</Badge>)}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))}
        {floors.length===0 && <Card><CardContent className="p-8 text-sm text-muted-foreground">No floors found for this property.</CardContent></Card>}
      </div>
    </div>
  );
}
