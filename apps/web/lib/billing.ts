/**
 * Pure billing helpers.
 *
 * These used to be inline in the cron route, the AI tools and the deposits
 * screen. Keeping them here makes the money rules testable without a database.
 */

function money(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export type RentInvoiceInput = {
  id: string;
  property_id: string;
  monthly_rent?: number | null;
};

export type RentInvoice = {
  tenant_id: string;
  property_id: string;
  month: string;
  amount_due: number;
  amount_paid: 0;
  status: "pending";
  electricity_amount: 0;
};

/**
 * The monthly rent invoice created by the cron job. One invoice per tenant per
 * month, always starting unpaid. Electricity is added later from meter readings.
 */
export function rentInvoiceFor(tenant: RentInvoiceInput, month: string): RentInvoice {
  if (!/^\d{4}-\d{2}-01$/.test(month)) throw new Error("INVALID_MONTH");
  return {
    tenant_id: tenant.id,
    property_id: tenant.property_id,
    month,
    amount_due: money(Number(tenant.monthly_rent || 0)),
    amount_paid: 0,
    status: "pending",
    electricity_amount: 0,
  };
}

export type DepositSettlementInput = {
  deposit: number;
  unpaidRent?: number | null;
  unpaidElectricity?: number | null;
  damage?: number | null;
};

/**
 * Refund = deposit − unpaid rent − unpaid electricity − damages.
 * Can be negative when dues exceed the deposit (the tenant owes money).
 */
export function depositRefund(input: DepositSettlementInput): number {
  return money(
    Number(input.deposit || 0) -
      Number(input.unpaidRent || 0) -
      Number(input.unpaidElectricity || 0) -
      Number(input.damage || 0)
  );
}

export type Occupancy = {
  total_beds: number;
  occupied: number;
  vacant: number;
  reserved: number;
  rate: number;
};

/** Bed occupancy for one property. Reserved beds are neither occupied nor vacant. */
export function occupancyFromBeds(beds: { status: string }[]): Occupancy {
  const total = beds.length;
  const occupied = beds.filter((b) => b.status === "occupied").length;
  const reserved = beds.filter((b) => b.status === "reserved").length;
  return {
    total_beds: total,
    occupied,
    vacant: total - occupied - reserved,
    reserved,
    rate: total ? Math.round((occupied / total) * 1000) / 10 : 0,
  };
}

/** Collected / billed as a percentage with one decimal, 0 when nothing was billed. */
export function collectionRate(collected: number, billed: number): number {
  return billed ? Math.round((collected / billed) * 1000) / 10 : 0;
}
