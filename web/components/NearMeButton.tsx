"use client";

import { useState } from "react";
import type { Point } from "@/lib/distance";

/** Asks the browser for the visitor's location. It stays in the browser: we never send it. */
export function NearMeButton({ onFound }: { onFound: (place: Point) => void }) {
  const [message, setMessage] = useState("");

  function findMe() {
    if (!navigator.geolocation) {
      setMessage("Your browser cannot share your location.");
      return;
    }
    setMessage("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        onFound({ lat: position.coords.latitude, lng: position.coords.longitude });
        setMessage("Nearest cinemas first. Distances are in a straight line.");
      },
      () => setMessage("We could not get your location. Choose a city instead."),
      { timeout: 10_000 },
    );
  }

  return (
    <div className="near-me">
      <button type="button" className="button" onClick={findMe}>
        Use my location
      </button>
      <p role="status">{message}</p>
    </div>
  );
}
