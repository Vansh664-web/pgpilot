"use client";

import { createContext, useContext } from "react";
import type { Property } from "@/lib/types";

export type Role = "owner" | "warden";
export type StudioContext = {
  properties: Property[];
  propertyId: string;
  setPropertyId: (id: string) => void;
  refreshKey: number;
  bump: () => void;
  role: Role;
  setRole: (r: Role) => void;
};

export const PropertyContext = createContext<StudioContext>({
  properties: [],
  propertyId: "",
  setPropertyId: () => {},
  refreshKey: 0,
  bump: () => {},
  role: "owner",
  setRole: () => {},
});

export const useProperty = () => useContext(PropertyContext);
