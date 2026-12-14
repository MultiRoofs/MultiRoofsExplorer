import { resolveObjectGeometries } from "vimoc/cityjson-core/geometry";
import {
  viewerObjectKey,
  viewerSurfaceKey,
} from "vimoc/cityjson-core/identity";
import { displayMode, fieldEntries } from "./attribute-fields";

export function indexFilterModel(dataset, groups) {
  const objects = new Map();
  const surfaces = new Map();
  const owners = [];
  const columns = new Map();
  const numericObjectFields = new Set();
  const numericSurfaceFields = new Set();
  const numericCapacities = new Set();

  for (const feature of dataset.features) {
    for (const object of feature.objects) {
      for (const [key, value] of Object.entries(object.attributes)) {
        if (Number.isFinite(value)) numericObjectFields.add(key);
      }
      if (object.hasRenderableChildren) continue;
      const geometries = resolveObjectGeometries(object, displayMode);
      if (!geometries.length) continue;
      const objectKey = viewerObjectKey(feature.id, object.id);
      if (!objects.has(objectKey)) objects.set(objectKey, objects.size);
      const owner = objects.get(objectKey);
      for (const geometry of geometries) {
        for (const surface of geometry.semanticSurfaces) {
          if (!surface) continue;
          const key = viewerSurfaceKey(
            objectKey,
            geometry.index,
            surface.surfaceIndex,
          );
          if (surfaces.has(key)) continue;
          surfaces.set(key, surfaces.size);
          owners.push(owner);
          for (const [attribute, value] of Object.entries(surface.attributes)) {
            if (Number.isFinite(value)) numericSurfaceFields.add(attribute);
          }
          for (const [functionKey, score] of Object.entries(
            surface.attributes["+rooftop-function"] ?? {},
          )) {
            if (Number.isFinite(score)) numericCapacities.add(functionKey);
          }
        }
      }
    }
  }

  const fields = new Map();
  const numericGroups = [];
  for (const group of groups) {
    const children = [];
    for (const field of group.children) {
      const keys = field.rooftopFunction
        ? numericCapacities
        : field.scope === "surface"
          ? numericSurfaceFields
          : numericObjectFields;
      if (!keys.has(field.key)) continue;
      fields.set(field.value, field);
      children.push(field);
    }
    if (children.length) numericGroups.push({ ...group, children });
  }

  return {
    dataset,
    objects,
    surfaces,
    owners: Uint32Array.from(owners),
    fields,
    groups: numericGroups,
    columns,
    histograms: new Map(),
  };
}

export function evaluateRangeFilters(index, filters) {
  const enabled = filters.filter((filter) => filter.enabled);
  if (!enabled.length) return null;

  const objectPass = new Uint8Array(index.objects.size).fill(1);
  const surface = new Uint8Array(index.surfaces.size).fill(1);
  let hasSurfaceFilter = false;
  for (const { fieldId, min, max } of enabled) {
    const field = index.fields.get(fieldId);
    const surfaceField = field.scope === "surface";
    if (surfaceField) hasSurfaceFilter = true;
    const matches = surfaceField ? surface : objectPass;
    let column = index.columns.get(fieldId);
    if (!column) {
      const keys = surfaceField ? index.surfaces : index.objects;
      column = new Float64Array(keys.size).fill(NaN);
      for (const [key, value] of fieldEntries(index.dataset, field)) {
        if (Number.isFinite(value)) column[keys.get(key)] = value;
      }
      index.columns.set(fieldId, column);
    }
    const lower = min ?? -Infinity;
    const upper = max ?? Infinity;
    for (let i = 0; i < column.length; i++) {
      if (!(column[i] >= lower && column[i] <= upper)) matches[i] = 0;
    }
  }

  const object = hasSurfaceFilter
    ? new Uint8Array(index.objects.size)
    : objectPass;
  const whole = hasSurfaceFilter ? new Uint8Array(0) : objectPass;
  let surfaceCount = 0;
  for (let i = 0; i < surface.length; i++) {
    const owner = index.owners[i];
    if (surface[i] && objectPass[owner]) {
      object[owner] = 1;
      surfaceCount += 1;
    } else {
      surface[i] = 0;
    }
  }

  return {
    wholeObjects: matchingKeys(index.objects, whole),
    objects: matchingKeys(index.objects, object),
    surfaces: matchingKeys(index.surfaces, surface),
    objectCount: object.reduce((count, matched) => count + matched, 0),
    surfaceCount,
  };
}

function matchingKeys(indices, flags) {
  return {
    has: (key) => flags[indices.get(key)] === 1,
    *[Symbol.iterator]() {
      for (const [key, index] of indices) {
        if (flags[index]) yield key;
      }
    },
  };
}
