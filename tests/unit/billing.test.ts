import { describe, expect, it } from "vitest";
import { collectionRate, depositRefund, occupancyFromBeds, rentInvoiceFor } from "@/lib/billing";

describe("rent invoices", () => {
  it("creates one unpaid invoice for the tenant's monthly rent", () => {
    const invoice = rentInvoiceFor({ id: "t1", property_id: "p1", monthly_rent: 7500 }, "2026-12-01");
    expect(invoice).toEqual({
      tenant_id: "t1",
      property_id: "p1",
      month: "2026-12-01",
      amount_due: 7500,
      amount_paid: 0,
      status: "pending",
      electricity_amount: 0,
    });
  });

  it("rounds rent to paise and treats a missing rent as zero", () => {
    expect(rentInvoiceFor({ id: "t", property_id: "p", monthly_rent: 7500.555 }, "2026-12-01").amount_due).toBe(7500.56);
    expect(rentInvoiceFor({ id: "t", property_id: "p", monthly_rent: null }, "2026-12-01").amount_due).toBe(0);
  });

  it("rejects a month that is not the first of the month", () => {
    expect(() => rentInvoiceFor({ id: "t", property_id: "p" }, "2026-12-05")).toThrow("INVALID_MONTH");
  });
});

describe("deposit settlement", () => {
  it("deducts rent, electricity and damages from the deposit", () => {
    expect(depositRefund({ deposit: 8000, unpaidRent: 0, unpaidElectricity: 420, damage: 500 })).toBe(7080);
  });

  it("returns a negative refund when dues exceed the deposit", () => {
    expect(depositRefund({ deposit: 6500, unpaidRent: 6500, unpaidElectricity: 280, damage: 0 })).toBe(-280);
  });

  it("defaults missing deductions to zero and avoids float noise", () => {
    expect(depositRefund({ deposit: 7000 })).toBe(7000);
    expect(depositRefund({ deposit: 1000, unpaidRent: 0.1, unpaidElectricity: 0.2 })).toBe(999.7);
  });
});

describe("occupancy", () => {
  it("counts occupied and reserved beds, leaving the rest vacant", () => {
    const beds = [
      ...Array.from({ length: 30 }, () => ({ status: "occupied" })),
      { status: "reserved" },
      ...Array.from({ length: 3 }, () => ({ status: "vacant" })),
    ];
    expect(occupancyFromBeds(beds)).toEqual({ total_beds: 34, occupied: 30, vacant: 3, reserved: 1, rate: 88.2 });
  });

  it("is all zeroes for a property without beds", () => {
    expect(occupancyFromBeds([])).toEqual({ total_beds: 0, occupied: 0, vacant: 0, reserved: 0, rate: 0 });
  });

  it("reports 100% when every bed is occupied", () => {
    expect(occupancyFromBeds([{ status: "occupied" }, { status: "occupied" }]).rate).toBe(100);
  });
});

describe("collection rate", () => {
  it("returns one decimal of collected over billed", () => {
    expect(collectionRate(284500, 303100)).toBe(93.9);
  });

  it("returns 0 when nothing was billed", () => {
    expect(collectionRate(0, 0)).toBe(0);
  });
});
