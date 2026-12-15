"use client";

import "./building-inspector.css";

import {
  createDialogController,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { useCallback, useEffect, useRef, useState } from "react";
import { RoofSurfaceSelect } from "../roof-assessment/roof-selection";
import { roofSurfaceKey } from "../roof-function-engine";
import { BuildingSummary } from "./building-summary";
import { SurfaceInspector } from "./surface-inspector";
import { WarningList } from "./warnings";

function pickedBuilding(buildings, feature, object) {
  if (object?.type === "Building") {
    return buildings.find(({ building }) => building.id === object.id);
  }
  if (object?.type !== "BuildingPart") return;

  const parents = buildings.filter(({ building }) =>
    object.parentIds.includes(building.id),
  );
  return (
    parents.find(({ building }) => building.id === feature.rootObjectId) ??
    parents[0]
  );
}

function pickedRoof(surfaces, hit, object) {
  const geometry = object.geometries.find(
    ({ index }) => index === hit.geometryIndex,
  );
  const face = geometry?.semanticSurfaces[hit.faceIndex];
  if (!face) return;

  return surfaces.find(
    (roof) =>
      roof.owner.id === object.id &&
      roof.geometryIndex === hit.geometryIndex &&
      roof.surfaceIndex === face.surfaceIndex,
  );
}

// Maps an assessed roof surface back to the renderable face that highlights it.
function roofSurfaceTarget(dataset, roof) {
  for (const feature of dataset.features) {
    const object = feature.objects.find(({ id }) => id === roof.owner.id);
    if (!object) continue;
    const geometry = object.geometries.find(
      ({ index }) => index === roof.geometryIndex,
    );
    const faceIndex = geometry?.semanticSurfaces.findIndex(
      (surface) => surface?.surfaceIndex === roof.surfaceIndex,
    );
    if (faceIndex != null && faceIndex >= 0) {
      return { featureId: feature.id, objectId: object.id, faceIndex };
    }
  }
  return null;
}

function BuildingDetails({
  group,
  initialRoof,
  appliedRules,
  initialFunction,
  onSelectRoof,
}) {
  const [surface, setSurface] = useState(
    initialRoof ? roofSurfaceKey(initialRoof) : null,
  );
  const roof =
    group.surfaces.find((item) => roofSurfaceKey(item) === surface) ??
    group.surfaces[0];

  function chooseSurface(key) {
    setSurface(key);
    const next = group.surfaces.find((item) => roofSurfaceKey(item) === key);
    if (next) onSelectRoof(next);
  }

  return (
    <div className="assessment-rules">
      {roof && (
        <>
          <div className="roof-selection">
            <RoofSurfaceSelect
              surfaces={group.surfaces}
              roof={roof}
              onValueChange={chooseSurface}
            />
          </div>
          <SurfaceInspector
            key={roofSurfaceKey(roof)}
            roof={roof}
            group={group}
            appliedRules={appliedRules}
            initialFunction={initialFunction}
          />
        </>
      )}
      <details open={roof === undefined}>
        <summary>Building summary</summary>
        <div className="assessment-body">
          <BuildingSummary {...group} roof={roof} />
        </div>
      </details>
      {roof?.warnings.length > 0 && (
        <details>
          <summary>Observation warnings ({roof.warnings.length})</summary>
          <WarningList warnings={roof.warnings} />
        </details>
      )}
    </div>
  );
}

export function BuildingInspector({
  dataset,
  viewer,
  assessment,
  appliedRules,
  initialFunction,
  selectionMode,
}) {
  const [controller] = useState(() => createDialogController());
  const selectionRef = useRef(null);

  // Highlight the current selection at the granularity of the selection
  // switch: one roof surface face, or the whole city object.
  const applySelection = useCallback(
    (roof) => {
      const target = roof ? roofSurfaceTarget(dataset, roof) : null;
      if (selectionMode === "surfaces" && target) {
        viewer.selectRoofSurface(target);
        return;
      }
      const object = target ?? selectionRef.current?.hit ?? null;
      if (object) {
        viewer.selectCityObject({
          featureId: object.featureId,
          objectId: object.objectId,
        });
      }
    },
    [dataset, viewer, selectionMode],
  );

  // Re-apply the highlight when the selection mode changes.
  useEffect(() => {
    const current = selectionRef.current;
    if (current) applySelection(current.roof);
  }, [applySelection]);

  useEffect(
    () =>
      viewer.on("object-picked", (hit) => {
        if (!hit) {
          selectionRef.current = null;
          controller.close();
          return;
        }
        const feature = dataset.features.find(({ id }) => id === hit.featureId);
        const object = feature?.objects.find(({ id }) => id === hit.objectId);
        const group = pickedBuilding(assessment.buildings, feature, object);
        if (!group) {
          selectionRef.current = null;
          controller.close();
          viewer.clearPickedRoof();
          return;
        }
        const roof = pickedRoof(group.surfaces, hit, object) ?? null;
        const picked = { featureId: hit.featureId, objectId: hit.objectId };
        selectionRef.current = { roof, hit: picked };
        if (selectionMode === "surfaces" && roof && hit.faceIndex != null) {
          viewer.selectRoofSurface({ ...picked, faceIndex: hit.faceIndex });
        } else {
          viewer.selectCityObject(picked);
        }
        controller.open({ payload: { group, roof } });
      }),
    [assessment, controller, dataset, viewer, selectionMode],
  );

  return (
    <Dialog
      controller={controller}
      modal={false}
      onOpenChange={(open) => {
        if (!open) {
          selectionRef.current = null;
          viewer.clearPickedRoof();
        }
      }}
    >
      <DialogContent
        inline
        className="roof-assessment building-inspector"
        initialFocus="content"
      >
        {({ payload }) =>
          payload && (
            <>
              <header>
                <DialogTitle>Building inspector</DialogTitle>
                <DialogClose>Close</DialogClose>
              </header>
              <BuildingDetails
                key={JSON.stringify([
                  payload.group.building.id,
                  payload.roof && roofSurfaceKey(payload.roof),
                ])}
                group={payload.group}
                initialRoof={payload.roof}
                appliedRules={appliedRules}
                initialFunction={initialFunction}
                onSelectRoof={(roof) => {
                  selectionRef.current = { ...selectionRef.current, roof };
                  applySelection(roof);
                }}
              />
            </>
          )
        }
      </DialogContent>
    </Dialog>
  );
}
