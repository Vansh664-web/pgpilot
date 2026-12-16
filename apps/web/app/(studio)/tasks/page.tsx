import type { Task, Attendance } from "@/lib/types";
"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ClipboardList, Clock, ListChecks, Plus, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { listTasks, createTask, updateTask, listAttendance, upsertAttendance, listStaffMembers } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useProperty } from "../property-context";

type Tab = "board" | "attendance";

const statusOrder: Task["status"][] = ["open", "in_progress", "done"];
const statusLabel: Record<Task["status"], string> = { open: "To do", in_progress: "In progress", done: "Done", cancelled: "Cancelled" };

export default function TasksPage() {
  const { propertyId, properties } = useProperty();
  const property = properties.find((p) => p.id === propertyId);
  const [tab, setTab] = useState<Tab>("board");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [staff, setStaff] = useState<{id:string; name:string; role:string}[]>([]);
  const [attendanceData, setAttendanceData] = useState<Record<string, Attendance[]>>({});
  const [form, setForm] = useState({ title: "", assignee: "", due: "2026-12-13", category: "maintenance", priority: "medium" as "low"|"medium"|"high" });
  const [message, setMessage] = useState<string | null>(null);
  const [attendanceMonth, setAttendanceMonth] = useState("2026-12");

  async function load() {
    if (!propertyId) return;
    const [t, s] = await Promise.all([listTasks(propertyId), listStaffMembers(propertyId)]);
    setTasks(t);
    setStaff(s.filter(m => m.role !== 'owner').map(m => ({ id: m.id, name: m.name, role: m.role })));
    // Load attendance for each staff member
    for (const m of s.filter(m => m.role !== 'owner')) {
      const a = await listAttendance(m.id, attendanceMonth);
      setAttendanceData(prev => ({ ...prev, [m.id]: a }));
    }
  }
  useEffect(() => { load(); }, [propertyId]);

  const open = tasks.filter((t) => t.status !== "done" && t.status !== "cancelled").length;
  const dueToday = tasks.filter((t) => t.due_at && t.due_at.slice(0,10) <= "2026-12-11" && t.status !== "done" && t.status !== "cancelled").length;
  const done = tasks.filter((t) => t.status === "done").length;

  function addTask() {
    if (!form.title.trim() || !form.assignee) return;
    setMessage("Adding...");
    createTask({ property_id: propertyId!, organization_id: property?.organization_id || null, title: form.title.trim(), assigned_to: form.assignee, assignee: form.assignee, category: form.category, due_at: form.due, priority: form.priority, status: "open" })
      .then(() => { setMessage("Task added to the board."); setForm({ ...form, title: "" }); load(); })
      .catch((e: any) => setMessage(e.message || "Failed to add task"));
  }

  function advance(id: string) {
    updateTask(id, { status: "in_progress" }).then(() => load());
  }

  function complete(id: string) {
    updateTask(id, { status: "done" }).then(() => load());
  }

  function reopen(id: string) {
    updateTask(id, { status: "in_progress" }).then(() => load());
  }

  const totals = useMemo(() => {
    let present = 0, absent = 0, leave = 0;
    Object.values(attendanceData).forEach(rows => {
      rows.forEach(r => {
        if (r.status === 'present') present++;
        else if (r.status === 'absent') absent++;
        else if (r.status === 'leave') leave++;
      });
    });
    return { present, absent, leave };
  }, [attendanceData]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Team operations</p>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Tasks & attendance</h1>
        <p className="text-sm text-muted-foreground mt-1">Assign work to staff, track completion and keep a monthly attendance sheet.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Open tasks</div><div className="h-8 w-8 rounded-lg bg-secondary text-muted-foreground grid place-items-center"><ListChecks className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{open}</div><div className="mt-1.5 text-xs text-muted-foreground">Across all staff</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Due today</div><div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-700 grid place-items-center"><Clock className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{dueToday}</div><div className="mt-1.5 text-xs text-amber-700">Needs attention today</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div className="text-xs font-medium text-muted-foreground">Completed</div><div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-700 grid place-items-center"><CheckCircle2 className="h-4 w-4" /></div></div><div className="mt-3 text-2xl font-semibold">{done}</div><div className="mt-1.5 text-xs text-emerald-700">This week</div></CardContent></Card>
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1 w-fit">
        {([{ id: "board", label: "Task board", icon: ClipboardList }, { id: "attendance", label: "Attendance", icon: Users }] as const).map((t) => (
          <button key={t.id} onClick={() => { setTab(t.id); setMessage(null); }} className={cn("h-9 rounded-lg px-4 text-sm font-medium", tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary")}>
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}

      {tab === "board" && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {statusOrder.map((status) => (
              <Card key={status} className="h-fit">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center justify-between">
                    <span>{statusLabel[status]}</span>
                    <span className="text-xs font-medium text-muted-foreground">{tasks.filter((t) => t.status === status).length}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-2.5">
                  {tasks.filter((t) => t.status === status).map((t) => (
                    <div key={t.id} className="rounded-xl border border-border p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-medium leading-snug">{t.title}</div>
                        <Badge size="sm" variant={t.priority === "high" ? "high" : t.priority === "medium" ? "medium" : "low"}>{t.priority}</Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                        <span>{t.assignee} · {t.category}</span>
                        <span>Due {t.due_at ? shortDate(t.due_at.slice(0,10)) : "—"}</span>
                      </div>
                      <div className="mt-2.5">
                        {t.status === "done" ? (
                          <button onClick={() => reopen(t.id)} className="text-xs font-medium text-muted-foreground hover:text-foreground">Reopen</button>
                        ) : t.status === "in_progress" ? (
                          <button onClick={() => complete(t.id)} className="h-7 rounded-lg bg-emerald-600 text-white px-2.5 text-xs font-medium">Mark done</button>
                        ) : (
                          <button onClick={() => advance(t.id)} className="h-7 rounded-lg border border-border px-2.5 text-xs font-medium hover:bg-secondary">Start work</button>
                        )}
                      </div>
                    </div>
                  ))}
                  {tasks.filter((t) => t.status === status).length === 0 && (
                    <div className="rounded-xl border border-dashed border-border py-6 text-center text-xs text-muted-foreground">Nothing here.</div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Add a task</CardTitle></CardHeader>
            <CardContent className="pt-0 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div className="md:col-span-2"><Field label="Task"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Fix leaking tap in 202" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field></div>
              <Field label="Assignee"><select value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="">Select staff</option>{staff.map(s => <option key={s.id} value={s.name}>{s.name} ({s.role})</option>)}</select></Field>
              <div className="flex gap-2">
                <Field label="Due"><input type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
                <button onClick={addTask} disabled={!form.title.trim() || !form.assignee} className="mt-5 h-10 shrink-0 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground inline-flex items-center gap-1.5 disabled:opacity-50"><Plus className="h-4 w-4" /> Add task</button>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {tab === "attendance" && (
        <Card>
          <CardHeader className="pb-3 flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Attendance</CardTitle>
              <p className="text-sm text-muted-foreground">Month: <select value={attendanceMonth} onChange={e => { setAttendanceMonth(e.target.value); load(); }} className="ml-2 h-8 rounded-lg border border-border bg-background px-3 text-sm"><option value="2026-12">December 2026</option><option value="2026-11">November 2026</option><option value="2026-10">October 2026</option></select></p>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Staff</th>
                    <th className="py-2 pr-3 font-medium">Role</th>
                    <th className="py-2 pr-3 font-medium">Present</th>
                    <th className="py-2 pr-3 font-medium">Absent</th>
                    <th className="py-2 pr-3 font-medium">Leave</th>
                    <th className="py-2 font-medium">Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((s) => {
                    const rows = attendanceData[s.id] || [];
                    const p = rows.filter(r => r.status === 'present').length;
                    const a = rows.filter(r => r.status === 'absent').length;
                    const l = rows.filter(r => r.status === 'leave').length;
                    const total = p + a + l;
                    const pct = total ? Math.round((p / total) * 100) : 0;
                    return (
                      <tr key={s.id} className="border-b last:border-0">
                        <td className="py-3 pr-3 font-medium">{s.name}</td>
                        <td className="py-3 pr-3 text-muted-foreground">{s.role}</td>
                        <td className="py-3 pr-3">{p}</td>
                        <td className="py-3 pr-3">{a}</td>
                        <td className="py-3 pr-3">{l}</td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-24 rounded-full bg-secondary overflow-hidden"><div className={cn("h-full rounded-full", pct >= 90 ? "bg-emerald-500" : pct >= 75 ? "bg-amber-400" : "bg-rose-500")} style={{ width: `${pct}%` }} /></div>
                            <span className="text-xs text-muted-foreground">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>{children}</label>;
}
