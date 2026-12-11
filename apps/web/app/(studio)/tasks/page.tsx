"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ClipboardList, Clock, ListChecks, Plus, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { attendance as attendanceSeed, tasks as taskSeed, type AttendanceRow, type Task } from "@/lib/ops-demo";
import { shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Tab = "board" | "attendance";

const statusOrder: Task["status"][] = ["todo", "doing", "done"];
const statusLabel: Record<Task["status"], string> = { todo: "To do", doing: "In progress", done: "Done" };

export default function TasksPage() {
  const [tab, setTab] = useState<Tab>("board");
  const [tasks, setTasks] = useState<Task[]>(taskSeed);
  const [rows] = useState<AttendanceRow[]>(attendanceSeed);
  const [form, setForm] = useState({ title: "", assignee: "Ramesh", due: "2026-12-13" });
  const [message, setMessage] = useState<string | null>(null);

  const open = tasks.filter((t) => t.status !== "done").length;
  const dueToday = tasks.filter((t) => t.due <= "2026-12-11" && t.status !== "done").length;
  const done = tasks.filter((t) => t.status === "done").length;

  function addTask() {
    if (!form.title.trim()) return;
    setTasks((l) => [{ id: `t-${Date.now()}`, title: form.title.trim(), assignee: form.assignee, category: "maintenance", due: form.due, priority: "medium", status: "todo" }, ...l]);
    setMessage("Task added to the board.");
    setForm({ ...form, title: "" });
  }

  function advance(id: string) {
    setTasks((l) => l.map((t) => {
      if (t.id !== id) return t;
      const next = t.status === "todo" ? "doing" : t.status === "doing" ? "done" : "done";
      return { ...t, status: next };
    }));
  }

  function reopen(id: string) {
    setTasks((l) => l.map((t) => (t.id === id ? { ...t, status: "doing" } : t)));
  }

  const totals = useMemo(() => ({
    present: rows.reduce((s, r) => s + r.present, 0),
    absent: rows.reduce((s, r) => s + r.absent, 0),
    leave: rows.reduce((s, r) => s + r.leave, 0),
  }), [rows]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Sunrise PG · Team operations</p>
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
          <button key={t.id} onClick={() => setTab(t.id)} className={cn("h-9 rounded-lg px-4 text-sm font-medium inline-flex items-center gap-2", tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary")}>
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
                        <span>Due {shortDate(t.due)}</span>
                      </div>
                      <div className="mt-2.5">
                        {t.status === "done" ? (
                          <button onClick={() => reopen(t.id)} className="text-xs font-medium text-muted-foreground hover:text-foreground">Reopen</button>
                        ) : (
                          <button onClick={() => advance(t.id)} className="h-7 rounded-lg border border-border px-2.5 text-xs font-medium hover:bg-secondary">
                            {t.status === "todo" ? "Start work" : "Mark done"}
                          </button>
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
              <Field label="Assignee">
                <select value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
                  <option>Ramesh</option><option>Sunita</option><option>Mohan</option><option>Kiran</option><option>Vansh</option>
                </select>
              </Field>
              <div className="flex gap-2">
                <Field label="Due"><input type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm" /></Field>
                <button onClick={addTask} disabled={!form.title.trim()} className="mt-5 h-10 shrink-0 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground inline-flex items-center gap-1.5 disabled:opacity-50"><Plus className="h-4 w-4" /> Add task</button>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {tab === "attendance" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Attendance · December 2026</CardTitle>
            <p className="text-sm text-muted-foreground">{totals.present} present days, {totals.absent} absent, {totals.leave} on leave across {rows.length} staff.</p>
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
                  {rows.map((r) => {
                    const total = r.present + r.absent + r.leave;
                    const pct = Math.round((r.present / total) * 100);
                    return (
                      <tr key={r.id} className="border-b last:border-0">
                        <td className="py-3 pr-3 font-medium">{r.name}</td>
                        <td className="py-3 pr-3 text-muted-foreground">{r.role}</td>
                        <td className="py-3 pr-3">{r.present}</td>
                        <td className="py-3 pr-3">{r.absent}</td>
                        <td className="py-3 pr-3">{r.leave}</td>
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
