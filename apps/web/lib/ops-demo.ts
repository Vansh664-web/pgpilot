// Demo workspace data for the Part 6 product modules whose backend tables are
// not provisioned yet. Pages try Supabase first where a table exists, and fall
// back to this data so the screens stay usable and demo-able end to end.

export type BookingRequest = {
  id: string;
  name: string;
  phone: string;
  property: string;
  room: string;
  bed: string;
  moveIn: string;
  months: number;
  status: "pending" | "approved" | "declined";
  createdAt: string;
  note?: string;
};

export type Visit = {
  id: string;
  name: string;
  phone: string;
  property: string;
  date: string;
  time: string;
  status: "scheduled" | "completed" | "cancelled";
};

export type Checkflow = {
  id: string;
  tenant: string;
  room: string;
  bed: string;
  date: string;
  type: "check-in" | "check-out";
  deposit: number;
  dues: number;
  status: "pending" | "done";
};

export type Visitor = {
  id: string;
  name: string;
  phone: string;
  tenant: string;
  room: string;
  purpose: string;
  inAt: string | null;
  outAt: string | null;
  status: "pending" | "inside" | "exited";
};

export type Task = {
  id: string;
  title: string;
  assignee: string;
  category: "maintenance" | "housekeeping" | "front-desk" | "kitchen";
  due: string;
  priority: "low" | "medium" | "high";
  status: "todo" | "doing" | "done";
};

export type AttendanceRow = {
  id: string;
  name: string;
  role: string;
  present: number;
  absent: number;
  leave: number;
};

export type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: "All tenants" | "Floor 1" | "Floor 2" | "Staff";
  pinned: boolean;
  author: string;
  createdAt: string;
  status: "published" | "draft";
};

export type Vendor = {
  id: string;
  name: string;
  category: string;
  phone: string;
  monthlySpend: number;
  status: "active" | "paused";
};

export type SalaryRow = {
  id: string;
  name: string;
  role: string;
  monthly: number;
  paidOn: string | null;
  status: "paid" | "pending";
};

export type DepositRow = {
  id: string;
  tenant: string;
  room: string;
  bed: string;
  moveOut: string;
  deposit: number;
  unpaidRent: number;
  unpaidElectricity: number;
  damage: number;
  refund: number;
  noticeGiven: boolean;
  status: "held" | "due" | "settled";
};

export type ActivityEvent = {
  id: string;
  actor: string;
  action: string;
  subject: string;
  at: string;
  type: "payment" | "tenant" | "ops" | "security" | "admin";
};

export type OrgMember = {
  id: string;
  name: string;
  email: string;
  role: "Owner" | "Manager" | "Warden" | "Accountant";
  lastActive: string;
  status: "active" | "invited";
};

export type PropertySettings = {
  id: string;
  name: string;
  city: string;
  address: string;
  description: string;
  houseRules: string;
  contactPhone: string;
  amenities: string[];
  media: string[];
  bedPricing: { room: string; sharing: string; rent: number; deposit: number }[];
};

export type MarketplaceListing = {
  id: string;
  slug: string;
  name: string;
  city: string;
  locality: string;
  rent: number;
  deposit: number;
  sharing: "Single" | "Double" | "Triple";
  gender: "Boys" | "Girls" | "Co-ed";
  food: boolean;
  amenities: string[];
  rating: number;
  reviews: number;
  verified: boolean;
};

export type AdminVerification = {
  id: string;
  owner: string;
  property: string;
  submitted: string;
  documents: string;
  status: "pending" | "approved" | "rejected";
};

export type AdminListing = {
  id: string;
  name: string;
  city: string;
  owner: string;
  status: "live" | "flagged" | "paused";
  reports: number;
};

export type AdminDispute = {
  id: string;
  tenant: string;
  owner: string;
  subject: string;
  amount: number;
  opened: string;
  status: "open" | "reviewing" | "resolved";
};

export type AdminFraud = {
  id: string;
  reporter: string;
  target: string;
  reason: string;
  severity: "low" | "medium" | "high";
  created: string;
  status: "open" | "actioned" | "dismissed";
};

export type AdminTicket = {
  id: string;
  account: string;
  subject: string;
  channel: "in-app" | "email" | "whatsapp";
  opened: string;
  status: "open" | "waiting" | "closed";
};

export type AdminAudit = {
  id: string;
  actor: string;
  action: string;
  target: string;
  at: string;
};

export const AMENITIES = [
  "Wi-Fi",
  "AC",
  "Geyser",
  "Laundry",
  "Cleaning",
  "Parking",
  "Power backup",
  "CCTV",
  "Gym",
  "Study table",
  "Attached bathroom",
  "Balcony",
];

export const bookingRequests: BookingRequest[] = [
  { id: "bk-1041", name: "Aarav Mehta", phone: "+91 98200 11223", property: "Sunrise PG", room: "102", bed: "B", moveIn: "2026-12-18", months: 6, status: "pending", createdAt: "2026-12-10", note: "Working professional, needs parking." },
  { id: "bk-1040", name: "Ishita Rao", phone: "+91 98330 44556", property: "Sunrise PG", room: "201", bed: "A", moveIn: "2027-01-03", months: 12, status: "pending", createdAt: "2026-12-09" },
  { id: "bk-1039", name: "Kabir Anand", phone: "+91 90040 77889", property: "Sunrise PG", room: "301", bed: "C", moveIn: "2026-12-15", months: 3, status: "approved", createdAt: "2026-12-08" },
  { id: "bk-1038", name: "Meera Nair", phone: "+91 99870 12345", property: "Sunrise PG", room: "202", bed: "A", moveIn: "2026-12-20", months: 6, status: "declined", createdAt: "2026-12-07", note: "Room already reserved." },
];

export const visits: Visit[] = [
  { id: "vs-203", name: "Ishita Rao", phone: "+91 98330 44556", property: "Sunrise PG", date: "2026-12-12", time: "11:00", status: "scheduled" },
  { id: "vs-202", name: "Rohan Kulkarni", phone: "+91 98901 33221", property: "Sunrise PG", date: "2026-12-12", time: "16:30", status: "scheduled" },
  { id: "vs-201", name: "Sana Shaikh", phone: "+91 97654 88899", property: "Sunrise PG", date: "2026-12-11", time: "10:00", status: "completed" },
  { id: "vs-200", name: "Dev Patel", phone: "+91 91234 56780", property: "Sunrise PG", date: "2026-12-10", time: "18:00", status: "cancelled" },
];

export const checkflows: Checkflow[] = [
  { id: "cf-51", tenant: "Rohit Kumar", room: "201", bed: "B", date: "2026-12-28", type: "check-out", deposit: 8000, dues: 0, status: "pending" },
  { id: "cf-50", tenant: "Ankit Mishra", room: "301", bed: "A", date: "2026-12-15", type: "check-in", deposit: 7000, dues: 7000, status: "pending" },
  { id: "cf-49", tenant: "Saurabh Singh", room: "102", bed: "A", date: "2026-12-05", type: "check-in", deposit: 6500, dues: 6500, status: "done" },
];

export const visitors: Visitor[] = [
  { id: "v-301", name: "Prakash Yadav", phone: "+91 98700 11223", tenant: "Rahul Sharma", room: "101", purpose: "Family visit", inAt: "10:20", outAt: null, status: "inside" },
  { id: "v-300", name: "Neha Kulkarni", phone: "+91 98220 33445", tenant: "Priya Jain", room: "201", purpose: "Friend", inAt: "09:05", outAt: "09:50", status: "exited" },
  { id: "v-299", name: "Amazon Delivery", phone: "+91 90000 00000", tenant: "Amit Verma", room: "101", purpose: "Delivery", inAt: "08:40", outAt: "08:45", status: "exited" },
  { id: "v-298", name: "Dr. S. Menon", phone: "+91 99110 55667", tenant: "Vikas Yadav", room: "102", purpose: "Medical visit", inAt: null, outAt: null, status: "pending" },
];

export const tasks: Task[] = [
  { id: "t-88", title: "Fix geyser in room 201", assignee: "Ramesh", category: "maintenance", due: "2026-12-12", priority: "high", status: "doing" },
  { id: "t-87", title: "Deep clean common area, floor 2", assignee: "Sunita", category: "housekeeping", due: "2026-12-12", priority: "medium", status: "todo" },
  { id: "t-86", title: "Verify Aadhaar for 3 new tenants", assignee: "Vansh", category: "front-desk", due: "2026-12-13", priority: "medium", status: "todo" },
  { id: "t-85", title: "Order kitchen gas refill", assignee: "Sunita", category: "kitchen", due: "2026-12-11", priority: "high", status: "todo" },
  { id: "t-84", title: "Repair corridor light, floor 1", assignee: "Ramesh", category: "maintenance", due: "2026-12-10", priority: "low", status: "done" },
  { id: "t-83", title: "Monthly fire-safety check", assignee: "Vansh", category: "front-desk", due: "2026-12-09", priority: "medium", status: "done" },
];

export const attendance: AttendanceRow[] = [
  { id: "a-1", name: "Ramesh Yadav", role: "Warden", present: 24, absent: 1, leave: 0 },
  { id: "a-2", name: "Sunita Devi", role: "Housekeeping", present: 22, absent: 2, leave: 1 },
  { id: "a-3", name: "Mohan Lal", role: "Cook", present: 23, absent: 1, leave: 1 },
  { id: "a-4", name: "Kiran Bai", role: "Housekeeping", present: 20, absent: 1, leave: 4 },
];

export const announcements: Announcement[] = [
  { id: "an-32", title: "Water tank cleaning on Sunday", body: "The overhead tank will be cleaned this Sunday from 9 AM to 1 PM. Water supply will be paused during this window. Please store water if needed.", audience: "All tenants", pinned: true, author: "Vansh", createdAt: "2026-12-11", status: "published" },
  { id: "an-31", title: "December rent due on the 5th", body: "A gentle reminder to clear December rent by the 5th. UPI works best; receipts appear in your portal immediately after verification.", audience: "All tenants", pinned: false, author: "Vansh", createdAt: "2026-12-03", status: "published" },
  { id: "an-30", title: "New dinner menu from next week", body: "We are adding two more dinner options on rotation: rajma-chawal and veg biryani. Feedback welcome at the front desk.", audience: "All tenants", pinned: false, author: "Sunita", createdAt: "2026-11-28", status: "published" },
  { id: "an-29", title: "Staff meeting — Monday 10 AM", body: "Monthly staff sync in the warden office. Bring the attendance and maintenance sheets.", audience: "Staff", pinned: false, author: "Vansh", createdAt: "2026-11-26", status: "draft" },
];

export const vendors: Vendor[] = [
  { id: "vd-1", name: "Agarwal Dairy", category: "Milk & dairy", phone: "+91 98700 22211", monthlySpend: 12400, status: "active" },
  { id: "vd-2", name: "Sharma Vegetables", category: "Fresh produce", phone: "+91 98110 33445", monthlySpend: 18600, status: "active" },
  { id: "vd-3", name: "Bansal Gas Agency", category: "LPG refills", phone: "+91 99900 55667", monthlySpend: 8100, status: "active" },
  { id: "vd-4", name: "SpeedFix Electrician", category: "Repairs", phone: "+91 90120 77889", monthlySpend: 3200, status: "paused" },
];

export const salaries: SalaryRow[] = [
  { id: "sl-1", name: "Ramesh Yadav", role: "Warden", monthly: 18000, paidOn: "2026-12-01", status: "paid" },
  { id: "sl-2", name: "Sunita Devi", role: "Housekeeping", monthly: 11000, paidOn: "2026-12-01", status: "paid" },
  { id: "sl-3", name: "Mohan Lal", role: "Cook", monthly: 14000, paidOn: null, status: "pending" },
  { id: "sl-4", name: "Kiran Bai", role: "Housekeeping", monthly: 10000, paidOn: null, status: "pending" },
];

export const deposits: DepositRow[] = [
  { id: "dp-21", tenant: "Rohit Kumar", room: "201", bed: "B", moveOut: "2026-12-28", deposit: 8000, unpaidRent: 0, unpaidElectricity: 420, damage: 500, refund: 7080, noticeGiven: true, status: "due" },
  { id: "dp-20", tenant: "Deepak Tomar", room: "302", bed: "C", moveOut: "2026-11-30", deposit: 7000, unpaidRent: 0, unpaidElectricity: 0, damage: 0, refund: 7000, noticeGiven: true, status: "settled" },
  { id: "dp-19", tenant: "Neha Gupta", room: "202", bed: "A", moveOut: "2027-01-15", deposit: 11000, unpaidRent: 0, unpaidElectricity: 0, damage: 0, refund: 11000, noticeGiven: false, status: "held" },
  { id: "dp-18", tenant: "Vikas Yadav", room: "102", bed: "C", moveOut: "2026-12-20", deposit: 6500, unpaidRent: 6500, unpaidElectricity: 280, damage: 0, refund: -280, noticeGiven: true, status: "due" },
];

export const activity: ActivityEvent[] = [
  { id: "ac-90", actor: "Vansh", action: "marked rent paid", subject: "Rahul Sharma · ₹8,000 · UPI", at: "Today, 11:42", type: "payment" },
  { id: "ac-89", actor: "System", action: "generated invoices", subject: "December 2026 · 10 tenants", at: "Today, 09:00", type: "payment" },
  { id: "ac-88", actor: "Ramesh", action: "resolved ticket", subject: "Corridor light, floor 1", at: "Today, 08:15", type: "ops" },
  { id: "ac-87", actor: "Ishita Rao", action: "submitted booking request", subject: "Room 201 · Bed A", at: "Yesterday, 19:04", type: "tenant" },
  { id: "ac-86", actor: "Vansh", action: "published announcement", subject: "Water tank cleaning on Sunday", at: "Yesterday, 17:30", type: "admin" },
  { id: "ac-85", actor: "System", action: "flagged failed login attempts", subject: "warden device · 3 tries", at: "Yesterday, 14:12", type: "security" },
  { id: "ac-84", actor: "Sunita", action: "marked meal preference changes", subject: "28 tenants · dinner", at: "Yesterday, 08:55", type: "ops" },
  { id: "ac-83", actor: "Vansh", action: "invited team member", subject: "accountant@pgpilot.in", at: "2 days ago", type: "admin" },
];

export const orgMembers: OrgMember[] = [
  { id: "m-1", name: "Vansh Sharma", email: "vansh@sunrisepg.in", role: "Owner", lastActive: "Now", status: "active" },
  { id: "m-2", name: "Ramesh Yadav", email: "ramesh@sunrisepg.in", role: "Warden", lastActive: "2h ago", status: "active" },
  { id: "m-3", name: "Kavita Jain", email: "kavita@sunrisepg.in", role: "Accountant", lastActive: "Yesterday", status: "active" },
  { id: "m-4", name: "Arjun Nair", email: "arjun@sunrisepg.in", role: "Manager", lastActive: "Invite sent", status: "invited" },
];

export const permissionMatrix: { capability: string; owner: boolean; manager: boolean; warden: boolean; accountant: boolean }[] = [
  { capability: "View dashboard & occupancy", owner: true, manager: true, warden: true, accountant: true },
  { capability: "Manage properties, rooms & beds", owner: true, manager: true, warden: false, accountant: false },
  { capability: "Add & edit tenants", owner: true, manager: true, warden: true, accountant: false },
  { capability: "Collect rent & record expenses", owner: true, manager: true, warden: false, accountant: true },
  { capability: "Settle deposits & refunds", owner: true, manager: false, warden: false, accountant: false },
  { capability: "Manage team & permissions", owner: true, manager: false, warden: false, accountant: false },
  { capability: "Billing & subscription", owner: true, manager: false, warden: false, accountant: false },
];

export const propertySettings: PropertySettings = {
  id: "prop-sunrise",
  name: "Sunrise PG",
  city: "Agra",
  address: "Dayalbagh Road, Agra, Uttar Pradesh 282005",
  description: "Furnished PG for students and working professionals with home-style meals, daily cleaning and 24×7 security.",
  houseRules: "Gate closes at 11 PM. No smoking inside rooms. Guests allowed in the common area until 9 PM.",
  contactPhone: "+91 98110 44556",
  amenities: ["Wi-Fi", "AC", "Geyser", "Laundry", "Cleaning", "CCTV", "Power backup", "Study table"],
  media: ["https://images.example.com/sunrise/front.jpg", "https://images.example.com/sunrise/room-101.jpg"],
  bedPricing: [
    { room: "101", sharing: "Double", rent: 7500, deposit: 7000 },
    { room: "102", sharing: "Triple", rent: 6500, deposit: 6500 },
    { room: "201", sharing: "Double", rent: 8000, deposit: 8000 },
    { room: "202", sharing: "Single", rent: 11000, deposit: 11000 },
    { room: "301", sharing: "Double", rent: 8500, deposit: 8500 },
    { room: "302", sharing: "Triple", rent: 7000, deposit: 7000 },
  ],
};

export const marketplaceListings: MarketplaceListing[] = [
  { id: "ml-1", slug: "sunrise-pg-agra", name: "Sunrise PG", city: "Agra", locality: "Dayalbagh", rent: 7500, deposit: 7000, sharing: "Double", gender: "Co-ed", food: true, amenities: ["Wi-Fi", "AC", "Cleaning", "CCTV", "Power backup"], rating: 4.6, reviews: 38, verified: true },
  { id: "ml-2", slug: "green-nest-pg-agra", name: "Green Nest PG", city: "Agra", locality: "Kamla Nagar", rent: 6200, deposit: 6000, sharing: "Triple", gender: "Boys", food: true, amenities: ["Wi-Fi", "Geyser", "Laundry", "Study table"], rating: 4.2, reviews: 21, verified: true },
  { id: "ml-3", slug: "maple-house-pg-delhi", name: "Maple House PG", city: "Delhi", locality: "Laxmi Nagar", rent: 9800, deposit: 9000, sharing: "Double", gender: "Girls", food: false, amenities: ["Wi-Fi", "AC", "Gym", "CCTV"], rating: 4.4, reviews: 54, verified: true },
  { id: "ml-4", slug: "urban-nest-pg-noida", name: "Urban Nest PG", city: "Noida", locality: "Sector 62", rent: 8700, deposit: 8000, sharing: "Single", gender: "Co-ed", food: true, amenities: ["Wi-Fi", "AC", "Laundry", "Parking", "Power backup"], rating: 4.1, reviews: 17, verified: false },
  { id: "ml-5", slug: "lakeview-pg-jaipur", name: "Lakeview PG", city: "Jaipur", locality: "Vaishali Nagar", rent: 7000, deposit: 6500, sharing: "Double", gender: "Girls", food: true, amenities: ["Wi-Fi", "Geyser", "Cleaning", "Balcony"], rating: 4.7, reviews: 46, verified: true },
  { id: "ml-6", slug: "campus-corner-pg-agra", name: "Campus Corner PG", city: "Agra", locality: "Tajganj", rent: 5400, deposit: 5000, sharing: "Triple", gender: "Boys", food: true, amenities: ["Wi-Fi", "Study table", "CCTV"], rating: 3.9, reviews: 12, verified: false },
];

export const adminVerifications: AdminVerification[] = [
  { id: "av-1", owner: "Ravindra Mehta", property: "Mehta Residency", submitted: "2026-12-10", documents: "PAN, Aadhaar, ownership deed", status: "pending" },
  { id: "av-2", owner: "Sonal Gupta", property: "Blossom Girls PG", submitted: "2026-12-09", documents: "PAN, Aadhaar, rent agreement", status: "pending" },
  { id: "av-3", owner: "Imran Khan", property: "Crescent Stay", submitted: "2026-12-06", documents: "PAN, Aadhaar", status: "approved" },
  { id: "av-4", owner: "Pooja Sethi", property: "Sethi Homes", submitted: "2026-12-04", documents: "Aadhaar, utility bill", status: "rejected" },
];

export const adminListings: AdminListing[] = [
  { id: "al-1", name: "Sunrise PG", city: "Agra", owner: "Vansh Sharma", status: "live", reports: 0 },
  { id: "al-2", name: "Maple House PG", city: "Delhi", owner: "Ritika Arora", status: "live", reports: 1 },
  { id: "al-3", name: "Budget Stayz", city: "Noida", owner: "Gaurav Tyagi", status: "flagged", reports: 4 },
  { id: "al-4", name: "Lakeview PG", city: "Jaipur", owner: "Meena Rathore", status: "paused", reports: 0 },
];

export const adminDisputes: AdminDispute[] = [
  { id: "ds-1", tenant: "Arjun Nair", owner: "Budget Stayz", subject: "Deposit not refunded after 30 days", amount: 6000, opened: "2026-12-08", status: "open" },
  { id: "ds-2", tenant: "Shreya Kapoor", owner: "Maple House PG", subject: "Charged for AC that was never installed", amount: 1200, opened: "2026-12-05", status: "reviewing" },
  { id: "ds-3", tenant: "Rahul Sharma", owner: "Sunrise PG", subject: "Electricity split mismatch", amount: 380, opened: "2026-11-29", status: "resolved" },
];

export const adminFraud: AdminFraud[] = [
  { id: "fr-1", reporter: "Nikhil Jain", target: "Budget Stayz, Noida", reason: "Fake photographs, property does not exist", severity: "high", created: "2026-12-10", status: "open" },
  { id: "fr-2", reporter: "Ananya Singh", target: "Crescent Stay, Agra", reason: "Owner asked for advance outside the platform", severity: "medium", created: "2026-12-08", status: "open" },
  { id: "fr-3", reporter: "Varun Rao", target: "Urban Nest, Noida", reason: "Listing claims AC but rooms have none", severity: "low", created: "2026-12-03", status: "actioned" },
];

export const adminTickets: AdminTicket[] = [
  { id: "st-1", account: "Vansh Sharma (owner)", subject: "Razorpay settlement delay", channel: "email", opened: "2026-12-10", status: "open" },
  { id: "st-2", account: "Meera Nair (tenant)", subject: "Cannot see November receipt", channel: "in-app", opened: "2026-12-09", status: "waiting" },
  { id: "st-3", account: "Ritika Arora (owner)", subject: "Bulk import stuck at 80%", channel: "whatsapp", opened: "2026-12-07", status: "closed" },
];

export const adminAudit: AdminAudit[] = [
  { id: "au-1", actor: "admin@pgpilot", action: "approved owner verification", target: "Crescent Stay", at: "2026-12-11 10:12" },
  { id: "au-2", actor: "admin@pgpilot", action: "paused listing", target: "Lakeview PG", at: "2026-12-10 18:40" },
  { id: "au-3", actor: "system", action: "flagged fraud report", target: "Budget Stayz", at: "2026-12-10 09:18" },
  { id: "au-4", actor: "admin@pgpilot", action: "extended trial", target: "owner_9281", at: "2026-12-09 16:02" },
  { id: "au-5", actor: "admin@pgpilot", action: "updated platform settings", target: "trial length → 14 days", at: "2026-12-08 12:25" },
];

export const planMix = [
  { plan: "Starter", owners: 42, mrr: 42000 },
  { plan: "Growth", owners: 28, mrr: 70000 },
  { plan: "Pro", owners: 11, mrr: 55000 },
];
