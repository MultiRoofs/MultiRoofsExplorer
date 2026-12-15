"use client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { useState } from "react";
import { roofSurfaceKey } from "../roof-function-engine";
export function AssessmentSelect({ label, items, value, onValueChange }) {
  return (
    <Select
      items={items}
      value={value}
      required
      onValueChange={(next, details) =>
        next === null ? details.cancel() : onValueChange(next)
      }
    >
      <SelectTrigger aria-label={label} className="assessment-select">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="assessment-options">
        {items.map(({ value, label }) => (
          <SelectItem key={value} value={value}>
            {label}
            <SelectItemIndicator />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function surfaceLabel(ownerId, geometryIndex, surfaceIndex) {
  return `${ownerId} · Geometry ${geometryIndex} · Surface ${surfaceIndex}`;
}

export function RoofSurfaceSelect({ surfaces, roof, onValueChange }) {
  return (
    <AssessmentSelect
      label="Roof surface"
      items={surfaces.map((item) => ({
        value: roofSurfaceKey(item),
        label: surfaceLabel(
          item.owner.id,
          item.geometryIndex,
          item.surfaceIndex,
        ),
      }))}
      value={roofSurfaceKey(roof)}
      onValueChange={onValueChange}
    />
  );
}

export function RoofSelection({ assessment, children }) {
  const groups = assessment.buildings.filter((group) => group.surfaces.length);
  const [buildingId, setBuildingId] = useState(null);
  const [surface, setSurface] = useState(null);
  const group = groups.find((g) => g.building.id === buildingId) ?? groups[0];
  if (!group) return <p>No LoD2.2 roof surfaces.</p>;
  const roof =
    group.surfaces.find((item) => roofSurfaceKey(item) === surface) ??
    group.surfaces[0];
  return (
    <>
      <div className="roof-selection">
        <AssessmentSelect
          label="Building"
          items={groups.map(({ building }) => ({
            value: building.id,
            label: `Building ${building.id}`,
          }))}
          value={group.building.id}
          onValueChange={(value) => {
            setBuildingId(value);
            setSurface(null);
          }}
        />
        <RoofSurfaceSelect
          surfaces={group.surfaces}
          roof={roof}
          onValueChange={setSurface}
        />
      </div>
      {children(roof, group)}
    </>
  );
}
