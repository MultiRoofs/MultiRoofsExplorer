import { AmbientLight, Color, HemisphereLight } from "three";
import { MapCityJsonViewer } from "vimoc/maplibre/cityjson";
import { basemapStyles, defaultBasemapStyle, terrain } from "./map-config";
import { defaultModelColors } from "./model-colors";

// Neon-yellow selection: a strong fill plus a crisp screen-space outline
// along the boundary of the selected object/face.
const SELECTION_COLOR = 0xeaff00;
const SELECTION_FILL_STRENGTH = 0.9;
const SELECTION_OUTLINE_WIDTH = 3;

const outlinePatchedMaterials = new WeakSet();

const OUTLINE_SNIPPET = `
  float mrSelectionMask = 0.0;
  if (abs(floor(vSelectionShaderObjectId + 0.5) - uSelectionTintObjectId) < 0.5 &&
      (uSelectionTintFaceIndex == -2.0 ||
       (uSelectionTintFaceIndex >= 0.0 && abs(floor(vSelectionFaceIndex + 0.5) - uSelectionTintFaceIndex) < 0.5))) {
    mrSelectionMask = 1.0;
  }
  float mrEdgeDistance = abs(mrSelectionMask - 0.5) * 2.0 / max(fwidth(mrSelectionMask), 0.0001);
  float mrOutline = (1.0 - smoothstep(0.0, ${SELECTION_OUTLINE_WIDTH}.0, mrEdgeDistance)) * uSelectionOutlineStrength;
  diffuseColor.rgb = mix(diffuseColor.rgb, uSelectionOutlineColor, mrOutline);
`;

const outlineUniforms = {
  uSelectionOutlineColor: { value: new Color(SELECTION_COLOR) },
  uSelectionOutlineStrength: { value: 1 },
};

// VIMOC rebuilds city materials when the data or coloring mode changes, so
// re-apply the outline injection whenever the layer reports a change. This
// runs from requestRender, which VIMOC calls after every layer change (and
// possibly while the base constructor is still running, so no private
// fields may be touched here).
function enhanceCityMaterials(group) {
  group.traverse((node) => {
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material];
    for (const material of materials) {
      if (!material || typeof material.onBeforeCompile !== "function") continue;
      if (outlinePatchedMaterials.has(material)) continue;
      outlinePatchedMaterials.add(material);

      // Boost the shared selection tint uniforms toward neon yellow.
      const probe = { uniforms: {}, vertexShader: "", fragmentShader: "" };
      material.onBeforeCompile(probe);
      if (probe.uniforms.uSelectionTintColor?.value?.set) {
        probe.uniforms.uSelectionTintColor.value.set(SELECTION_COLOR);
      }
      if (probe.uniforms.uSelectionTintStrength) {
        probe.uniforms.uSelectionTintStrength.value = SELECTION_FILL_STRENGTH;
      }

      // Chain after VIMOC's selection injector, which declares the
      // vSelection* varyings and uSelectionTint* uniforms this relies on.
      const original = material.onBeforeCompile;
      const previousKey = material.customProgramCacheKey?.bind(material);
      material.onBeforeCompile = (shader, renderer) => {
        original.call(material, shader, renderer);
        if (!shader.fragmentShader.includes("vSelectionShaderObjectId")) return;
        shader.uniforms.uSelectionOutlineColor =
          outlineUniforms.uSelectionOutlineColor;
        shader.uniforms.uSelectionOutlineStrength =
          outlineUniforms.uSelectionOutlineStrength;
        shader.fragmentShader = `uniform vec3 uSelectionOutlineColor;
          uniform float uSelectionOutlineStrength;
          ${shader.fragmentShader}`.replace(
          "#include <color_fragment>",
          `#include <color_fragment>\n${OUTLINE_SNIPPET}`,
        );
      };
      material.customProgramCacheKey = () =>
        `mr-selection-outline|${previousKey ? previousKey() : ""}`;
      material.needsUpdate = true;
    }
  });
}

class MultiRoofsMapViewer extends MapCityJsonViewer {
  #labelsHidden = false;
  #labelLayerVisibility = new Map();
  #faceSelectionUniform = null;
  #hoverFrame = null;
  #hoverPoint = null;

  // Hover only signals selectability through the cursor; inspection still
  // requires a click (VIMOC also picks on Ctrl + pointer movement).
  onPointerMove(event) {
    this.#hoverPoint = { x: event.clientX, y: event.clientY };
    if (this.#hoverFrame !== null) return;
    this.#hoverFrame = requestAnimationFrame(() => {
      this.#hoverFrame = null;
      const point = this.#hoverPoint;
      this.#hoverPoint = null;
      if (point) this.#updateHoverCursor(point.x, point.y);
    });
  }

  #updateHoverCursor(x, y) {
    const canvas = this.map?.getCanvas();
    if (!canvas) return;
    if (!this.canPick()) {
      canvas.style.cursor = "";
      return;
    }
    const raycaster = this.getPointerRay(x, y);
    const hit = raycaster ? this.cityLayer.pick(raycaster) : null;
    canvas.style.cursor = hit ? "pointer" : "";
  }

  setPickingEnabled(enabled) {
    super.setPickingEnabled(enabled);
    if (!enabled) {
      const canvas = this.map?.getCanvas();
      if (canvas) canvas.style.cursor = "";
    }
  }

  requestRender() {
    if (this.cityLayer) enhanceCityMaterials(this.cityLayer.group);
    super.requestRender();
  }

  onPointerUp(event) {
    if (event.isPrimary && event.button === 0) super.onPointerUp(event);
  }

  clearPickedRoof() {
    this.clearSelection();
    this.requestRender();
  }

  // VIMOC tints the selected city object through shared shader uniforms, but
  // setSelectedObject only selects whole objects (face uniform -2). Capture
  // the shared face uniform once so a single roof surface face can be tinted.
  #selectionFaceUniform() {
    if (this.#faceSelectionUniform) return this.#faceSelectionUniform;
    const probe = { uniforms: {}, vertexShader: "", fragmentShader: "" };
    let found = null;
    this.cityLayer.group.traverse((node) => {
      if (found) return;
      const materials = Array.isArray(node.material)
        ? node.material
        : [node.material];
      for (const material of materials) {
        if (typeof material?.onBeforeCompile !== "function") continue;
        material.onBeforeCompile(probe);
        if (probe.uniforms.uSelectionTintFaceIndex) {
          found = probe.uniforms.uSelectionTintFaceIndex;
          return;
        }
      }
    });
    this.#faceSelectionUniform = found;
    return found;
  }

  #setSelectedFace(faceIndex) {
    const uniform = this.#selectionFaceUniform();
    if (uniform) uniform.value = faceIndex;
  }

  /** Highlight one roof surface face of a city object. */
  selectRoofSurface({ featureId, objectId, faceIndex }) {
    this.cityLayer.setSelectedObject({ featureId, objectId }, this.pickColor);
    this.#setSelectedFace(faceIndex ?? -2);
    this.requestRender();
  }

  /** Highlight a whole city object, regardless of the picked face. */
  selectCityObject({ featureId, objectId }) {
    this.cityLayer.setSelectedObject({ featureId, objectId }, this.pickColor);
    this.requestRender();
  }

  setLabelsHidden(hidden) {
    this.#labelsHidden = hidden;
    if (hidden) {
      this.#hideLabelLayers();
      return;
    }
    for (const [id, visibility] of this.#labelLayerVisibility) {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, "visibility", visibility);
      }
    }
    this.#labelLayerVisibility.clear();
  }

  onStyleLoad() {
    super.onStyleLoad();
    this.#labelLayerVisibility.clear();
    if (this.#labelsHidden) this.#hideLabelLayers();
  }

  #hideLabelLayers() {
    for (const layer of this.map.getStyle()?.layers ?? []) {
      if (layer.type !== "symbol" || !layer.layout?.["text-field"]) continue;
      const { visibility } = layer.layout;
      if (visibility === "none") continue;
      this.#labelLayerVisibility.set(layer.id, visibility);
      this.map.setLayoutProperty(layer.id, "visibility", "none");
    }
  }

  refreshAttributionControl() {
    if (!this.map) return;
    this.attributionObserver?.disconnect();
    this.attributionControl?.onRemove();
    this.attributionControl = this.createAttributionControl();

    // Keep MapLibre's source tracking and sanitization in a detached control.
    const control = this.attributionControl.onAdd(this.map);
    this.attributionContent = control.querySelector(
      ".maplibregl-ctrl-attrib-inner",
    );
    const notify = () => this.emit("attribution-change");
    this.attributionObserver = new MutationObserver(notify);
    this.attributionObserver.observe(this.attributionContent, {
      childList: true,
      subtree: true,
    });
    notify();
  }

  destroy() {
    if (this.#hoverFrame !== null) cancelAnimationFrame(this.#hoverFrame);
    this.#hoverFrame = null;
    this.#hoverPoint = null;
    this.attributionObserver?.disconnect();
    this.attributionControl?.onRemove();
    this.attributionControl = null;
    super.destroy();
  }

  onSceneReady() {
    super.onSceneReady();
    // The pinned VIMOC release supplies camera-following lights.
    for (const child of [...this.scene.children]) {
      if (child.isLight) child.removeFromParent();
    }

    const hemisphere = new HemisphereLight(0xffffff, 0x777777, 1.75);
    hemisphere.position.set(0.6, 1, -0.4);
    this.scene.add(new AmbientLight(0xffffff, 0.9), hemisphere);
  }
}

export function createMapViewer(container, dataset) {
  const showTerrain = terrain.heightMode !== "flat";
  const viewer = new MultiRoofsMapViewer(container, {
    dataset,
    toLngLat: (longitude, latitude, height) => [longitude, latitude, height],
    enablePicking: false,
    showPickingWidget: false,
    showTerrain,
    showHillshade: false,
    fitOnLoad: false,
    config: {
      mapStyleUrl: basemapStyles[defaultBasemapStyle].url,
      terrainTileJsonUrl: showTerrain ? terrain.tileJsonUrl : undefined,
      terrainEncoding: terrain.encoding,
    },
  });

  viewer.cityLayer.setAttributeColors(defaultModelColors);
  viewer.setPickColor(SELECTION_COLOR);
  viewer.map.jumpTo({ pitch: 35 });
  viewer.map.getCanvas().setAttribute("aria-label", "MultiRoofs map");

  return viewer;
}
