import React, { createContext, useContext, useEffect, useState } from "react";
import { locationApi } from "../api.js";
import { preview } from "../config/preview.js";
import { locations as previewZones } from "../data.js";

const DeliveryZonesContext = createContext({
  zones: [],
  status: "loading",
  error: null,
});

export function DeliveryZonesProvider({ children }) {
  const [selectedZoneId, setSelectedZoneId] = useState(
    preview ? (previewZones[0]?.id ?? "") : "",
  );
  const [state, setState] = useState(() =>
    preview
      ? { zones: previewZones, status: "ready", error: null }
      : { zones: [], status: "loading", error: null },
  );

  useEffect(() => {
    if (preview) return undefined;

    let active = true;
    locationApi
      .listZones()
      .then((zones) => {
        if (active) setState({ zones, status: "ready", error: null });
      })
      .catch((error) => {
        if (active) setState({ zones: [], status: "unavailable", error });
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <DeliveryZonesContext.Provider
      value={{ ...state, selectedZoneId, setSelectedZoneId }}
    >
      {children}
    </DeliveryZonesContext.Provider>
  );
}

export function useDeliveryZones() {
  return useContext(DeliveryZonesContext);
}
