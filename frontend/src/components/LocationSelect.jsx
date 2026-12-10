import React from "react";
import { Field } from "./primitives.jsx";
import { Icon } from "./primitives.jsx";

export function getZoneLabel(zone) {
  if (typeof zone.label === "string") return zone.label;
  if (typeof zone.name === "string") return zone.name;
  return String(zone.id);
}

export function LocationSelect({
  label,
  value,
  onChange,
  zones,
  includeAll = false,
  allLabel = "All locations",
  emptyLabel = "Locations will appear when the service is available",
  disabled,
  className,
}) {
  const hasZones = zones.length > 0;

  return (
    <Field label={label} className={className}>
      <select
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        disabled={disabled || !hasZones}
        aria-label={label}
      >
        {includeAll && <option value="">{allLabel}</option>}
        {hasZones ? (
          zones.map((zone) => (
            <option key={zone.id} value={zone.id}>
              {getZoneLabel(zone)}
            </option>
          ))
        ) : (
          <option value="">{emptyLabel}</option>
        )}
      </select>
    </Field>
  );
}

export function LocationFilter({ value, onChange, zones }) {
  return (
    <label className="zone-filter">
      <Icon name="pin" size={16} />
      <span className="sr-only">Filter by location</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label="Filter by location"
      >
        <option value="">All locations</option>
        {zones.map((zone) => (
          <option key={zone.id} value={zone.id}>
            {getZoneLabel(zone)}
          </option>
        ))}
      </select>
    </label>
  );
}
