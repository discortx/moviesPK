"use client";

import { useContext } from "react";
import { LocationContext, type LocationValue } from "./LocationProvider";

/** The location state; must be used inside `<LocationProvider>`. */
export function useLocation(): LocationValue {
  const value = useContext(LocationContext);
  if (value === null) throw new Error("useLocation must be used inside <LocationProvider>");
  return value;
}
