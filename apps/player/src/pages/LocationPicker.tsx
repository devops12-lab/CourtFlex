import { useEffect, useRef, useState } from "react";
import type { GeoOption, HomeLocation } from "@courtflex/api";
import { useGeo } from "@courtflex/api";
import { Field, Select } from "@courtflex/ui";

/**
 * Region → province → city or municipality → barangay. Each list loads once
 * the one above is chosen; the saved value is the barangay's standard code.
 *
 * `externalChain` — when set, overrides all 4 dropdowns (e.g. from reverse geocoding).
 * `onLocationSelect` — fires when the user picks a barangay, with its lat/lng if available.
 */
export function LocationPicker({
  initial,
  value,
  onChange,
  error,
  externalChain,
  onLocationSelect,
}: {
  initial?: HomeLocation | null;
  value: string | null;
  onChange: (barangayId: string | null) => void;
  error?: string;
  externalChain?: HomeLocation | null;
  onLocationSelect?: (option: GeoOption | null) => void;
}) {
  const [region, setRegion] = useState(initial?.region.id ?? "");
  const [province, setProvince] = useState(initial?.province.id ?? "");
  const [city, setCity] = useState(initial?.city.id ?? "");
  const regions = useGeo("regions", null);
  const provinces = useGeo("provinces", region || null);
  const cities = useGeo("cities", province || null);
  const barangays = useGeo("barangays", city || null);

  // The latest handler, so a parent that passes a new function each render doesn't
  // refill the address each time (which re-renders the parent, and never ends).
  const changed = useRef(onChange);
  useEffect(() => {
    changed.current = onChange;
  }, [onChange]);

  // When an external chain arrives (e.g. reverse geocoding result), populate all dropdowns.
  useEffect(() => {
    if (!externalChain) return;
    queueMicrotask(() => {
      setRegion(externalChain.region.id);
      setProvince(externalChain.province.id);
      setCity(externalChain.city.id);
      changed.current(externalChain.barangay.id);
    });
  }, [externalChain]);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">Country: Philippines</p>
      <Field label="Region">
        {(p) => (
          <Select
            {...p}
            value={region}
            onChange={(e) => (setRegion(e.target.value), setProvince(""), setCity(""), onChange(null))}
          >
            <option value="">Choose a region</option>
            {regions.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Province">
        {(p) => (
          <Select
            {...p}
            value={province}
            disabled={!region}
            onChange={(e) => (setProvince(e.target.value), setCity(""), onChange(null))}
          >
            <option value="">{region ? "Choose a province" : "Choose a region first"}</option>
            {provinces.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="City or municipality">
        {(p) => (
          <Select
            {...p}
            value={city}
            disabled={!province}
            onChange={(e) => (setCity(e.target.value), onChange(null))}
          >
            <option value="">{province ? "Choose a city or municipality" : "Choose a province first"}</option>
            {cities.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Barangay" error={error}>
        {(p) => (
          <Select
            {...p}
            value={value ?? ""}
            disabled={!city}
            onChange={(e) => {
              const id = e.target.value || null;
              onChange(id);
              const opt = id ? barangays.data?.find((b) => b.id === id) ?? null : null;
              onLocationSelect?.(opt);
            }}
          >
            <option value="">{city ? "Choose a barangay" : "Choose a city first"}</option>
            {barangays.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </div>
  );
}
