"use client";

import { Button } from "@ui-sdk/react/button";
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerInput,
  ColorPickerSlider,
  ColorPickerSliderThumb,
} from "@ui-sdk/react/color-picker";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@ui-sdk/react/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectTrigger,
} from "@ui-sdk/react/select";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { Toggle } from "@ui-sdk/react/toggle";
import { Toolbar, ToolbarButton } from "@ui-sdk/react/toolbar";
import { ArrowLeftRight, ChevronDown, Shuffle, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  analyzeAttributeValues,
  attributeColorState,
  CATEGORICAL_COLORMAP_GROUPS,
  CONTINUOUS_COLORMAP_GROUPS,
  colorizeAttributeAnalysis,
  DEFAULT_ATTRIBUTE_COLOR_MAP_ID,
  DEFAULT_CATEGORICAL_COLOR_MAP_ID,
  formatColorMapName,
  getColorMapPreviewBackground,
  getContinuousAttributeColorMapColors,
  sampleColorMap,
} from "vimoc/colors";
import {
  fieldEntries,
  rooftopFunctionEntries,
  rooftopFunctionGroup,
} from "./attribute-fields";
import { AttributeFieldPicker } from "./attribute-picker";
import { defaultModelColors, missingAttributeColor } from "./model-colors";
import {
  ColorSwatch,
  ContinuousLegend,
  formatValue,
  fullRange,
  HistogramRamp,
  rampBackground,
  valueAt,
  withCapacityDomain,
} from "./numeric-histogram";

const filteredModelColors = {
  ...defaultModelColors,
  missingColor: sampleColorMap(
    getContinuousAttributeColorMapColors("Greens"),
    2 / 3,
  ),
};

const defaultRandomColors = { seed: 0, overrides: {} };

function loadBearingSurfaceKeys(dataset, roofBuildings, functionKey) {
  const passing = new Set();
  for (const { building, loadBearingCapacity } of roofBuildings) {
    if (loadBearingCapacity.checks[functionKey]?.status === "within") {
      passing.add(building.id);
    }
  }
  const features = [];
  for (const feature of dataset.features) {
    const objects = feature.objects.filter((object) => {
      if (object.type === "Building") return passing.has(object.id);
      if (object.type !== "BuildingPart") return false;
      return object.parentIds.includes(feature.rootObjectId)
        ? passing.has(feature.rootObjectId)
        : object.parentIds.some((parent) => passing.has(parent));
    });
    if (!objects.some((object) => object.geometries.length)) continue;
    features.push(
      objects.length === feature.objects.length
        ? feature
        : { ...feature, objects },
    );
  }
  const keys = new Set();
  for (const [key] of rooftopFunctionEntries({ ...dataset, features })) {
    keys.add(key);
  }
  return keys;
}

function reverseCategoryColors(model) {
  const { categories, valuesByObjectKey } = model;
  const reversed = categories.map((category, index) => ({
    ...category,
    color: categories[categories.length - 1 - index].color,
  }));
  return {
    ...model,
    categories: reversed,
    directColorsByObjectKey: Object.fromEntries(
      Object.entries(valuesByObjectKey).map(([key, index]) => [
        key,
        reversed[index].color,
      ]),
    ),
  };
}

function filterLegend(model, matches, scope) {
  const surface = scope === "surface";
  const keys = surface ? matches.surfaces : matches.objects;
  const objectCount = surface ? matches.surfaceCount : matches.objectCount;
  const continuous = model.kind === "continuous";
  const counts = new Uint32Array(
    continuous ? model.bins.length : model.categories.length,
  );
  const span = continuous
    ? Math.max(model.dataMax - model.dataMin, 0.000001)
    : 1;
  let valueCount = 0;
  for (const key of keys) {
    const value = model.valuesByObjectKey[key];
    if (value === undefined) continue;
    const index = continuous
      ? Math.min(
          counts.length - 1,
          Math.floor(((value - model.dataMin) / span) * counts.length),
        )
      : value;
    counts[index]++;
    valueCount++;
  }
  const legend = {
    ...model,
    objectCount,
    missingCount: objectCount - valueCount,
  };
  if (continuous) {
    return {
      ...legend,
      continuousCount: valueCount,
      bins: model.bins.map((bin, index) => ({ ...bin, count: counts[index] })),
    };
  }
  return {
    ...legend,
    categories: model.categories
      .filter(({ index }) => counts[index])
      .map((category) => ({ ...category, count: counts[category.index] })),
  };
}

function palettePreview(model, colors) {
  if (model.kind === "continuous") return rampBackground(colors, fullRange);

  const samples = model.categories.slice(0, 8);
  if (samples.length === 1) return samples[0].color;

  const bands = samples.map(({ color }, index) => {
    const start = (100 * index) / samples.length;
    const end = (100 * (index + 1)) / samples.length;
    return `${color} ${start}% ${end}%`;
  });
  return `linear-gradient(var(--ramp-direction), ${bands.join(", ")})`;
}

function RoofCapacityLegend({ model, colors, threshold }) {
  const cutoff = formatValue(threshold);
  return (
    <figure
      className="continuous-legend roof-capacity-legend"
      aria-label="Value distribution"
      data-orientation="vertical"
      style={{ "--capacity-threshold": `${100 * threshold}%` }}
    >
      <div className="roof-capacity-plot">
        <HistogramRamp model={model} colors={colors} range={fullRange} />
        <span className="roof-capacity-threshold" aria-hidden="true" />
        {!model.continuousCount && (
          <span className="roof-capacity-empty">No values</span>
        )}
      </div>
      <div className="roof-capacity-ticks">
        <span>0</span>
        <span className="roof-capacity-cutoff">{cutoff}</span>
        <span>1</span>
      </div>
    </figure>
  );
}

function CategoryColor({ category, onColorChange }) {
  if (!onColorChange) return <ColorSwatch color={category.color} />;

  const label = `Color for ${category.label}`;
  return (
    <Popover>
      <PopoverTrigger
        className="swatch-button"
        aria-label={label}
        title={label}
      >
        <ColorSwatch color={category.color} />
      </PopoverTrigger>
      <PopoverContent
        className="category-color-editor"
        side="right"
        align="start"
        sideOffset={8}
      >
        <PopoverTitle>{label}</PopoverTitle>
        <ColorPicker
          aria-label={label}
          defaultValue={category.color}
          format="hex"
          onValueCommit={(hex) => {
            // CityJSON colormaps use opaque colors.
            onColorChange(hex.slice(0, 7));
          }}
        >
          <ColorPickerArea>
            <ColorPickerAreaThumb />
          </ColorPickerArea>
          <ColorPickerSlider channel="hue">
            <ColorPickerSliderThumb />
          </ColorPickerSlider>
          <ColorPickerInput aria-label="Hex color" />
        </ColorPicker>
        <PopoverClose>Done</PopoverClose>
      </PopoverContent>
    </Popover>
  );
}

function CategoryLegend({ model, onCategoryColorChange }) {
  const maxCount = model.categories.reduce(
    (max, category) => Math.max(max, category.count),
    model.missingCount,
  );
  return (
    <figure className="category-legend" aria-label="Category colors">
      <ul className="category-list">
        {model.categories.map((category) => (
          <li key={category.key}>
            <CategoryColor
              category={category}
              onColorChange={
                onCategoryColorChange &&
                ((color) => onCategoryColorChange(category.index, color))
              }
            />
            <span className="category-label" title={category.label}>
              {category.label}
            </span>
            <CategoryCount count={category.count} maxCount={maxCount} />
          </li>
        ))}
        {model.missingCount > 0 && (
          <li>
            <ColorSwatch color={missingAttributeColor} />
            <span className="category-label">Missing</span>
            <CategoryCount count={model.missingCount} maxCount={maxCount} />
          </li>
        )}
      </ul>
    </figure>
  );
}

function CategoryCount({ count, maxCount }) {
  return (
    <>
      <span className="count-track" aria-hidden="true">
        <span style={{ width: `${(100 * count) / maxCount}%` }} />
      </span>
      <span className="category-count">{count}</span>
    </>
  );
}

export function AttributeColormap({
  dataset,
  groups,
  matches,
  previewColors,
  layer,
  roofBuildings,
  feasibilityThreshold,
}) {
  const [field, setField] = useState(null);
  const [loadBearingOnly, setLoadBearingOnly] = useState(true);
  const fieldTrigger = useRef(null);
  const [palettes, setPalettes] = useState({});
  const [reversals, setReversals] = useState({});
  const [ranges, setRanges] = useState({});
  const [randomSettings, setRandomSettings] = useState({});
  const analysis = useMemo(() => {
    if (!field) return null;
    const values = [...fieldEntries(dataset, field)];
    const numeric = values.every(
      ([, value]) => value == null || Number.isFinite(value),
    );
    const result = analyzeAttributeValues(
      field.key,
      values,
      numeric ? "continuous" : undefined,
    );
    return field.rooftopFunction ? withCapacityDomain(result) : result;
  }, [dataset, field]);
  const rooftopFunction = field?.rooftopFunction;
  const rooftopFunctionKey = rooftopFunction ? field.key : null;
  const kind = analysis?.kind;
  const scope = field?.scope;
  const palette =
    (rooftopFunction ? field.defaultPalette : palettes[kind]) ??
    (kind === "categorical"
      ? DEFAULT_CATEGORICAL_COLOR_MAP_ID
      : DEFAULT_ATTRIBUTE_COLOR_MAP_ID);
  const reversed =
    !rooftopFunction && palette !== "random" && Boolean(reversals[kind]);
  const range = rooftopFunction
    ? fullRange
    : (ranges[field?.value] ?? fullRange);
  const random = randomSettings[field?.value] ?? defaultRandomColors;
  const colors = useMemo(() => {
    const stops = getContinuousAttributeColorMapColors(palette);
    return kind === "continuous" && reversed ? stops.toReversed() : stops;
  }, [kind, palette, reversed]);
  const model = useMemo(() => {
    const next = colorizeAttributeAnalysis(
      analysis,
      palette,
      colors,
      random.seed,
      random.overrides,
    );
    return next?.kind === "categorical" && reversed
      ? reverseCategoryColors(next)
      : next;
  }, [analysis, palette, colors, reversed, random]);
  const legend = useMemo(
    () => (model && matches ? filterLegend(model, matches, scope) : model),
    [model, matches, scope],
  );
  const loadBearingKeys = useMemo(
    () =>
      rooftopFunctionKey
        ? loadBearingSurfaceKeys(dataset, roofBuildings, rooftopFunctionKey)
        : null,
    [dataset, roofBuildings, rooftopFunctionKey],
  );
  const mapColorModel = useMemo(() => {
    if (!model || !loadBearingOnly || !loadBearingKeys) return model;
    const valuesByObjectKey = Object.create(null);
    for (const [key, capacity] of Object.entries(model.valuesByObjectKey)) {
      if (loadBearingKeys.has(key)) valuesByObjectKey[key] = capacity;
    }
    return { ...model, valuesByObjectKey };
  }, [model, loadBearingOnly, loadBearingKeys]);
  const normalColors = useMemo(() => {
    if (!mapColorModel) return null;
    const state = attributeColorState(mapColorModel, scope, colors);
    state.missingColor = missingAttributeColor;
    if (mapColorModel.kind === "continuous") {
      state.domainMin = valueAt(mapColorModel, range[0]);
      state.domainMax = valueAt(mapColorModel, range[1]);
    }
    return state;
  }, [mapColorModel, scope, colors, range]);
  const displayedColors =
    previewColors ??
    normalColors ??
    (matches ? filteredModelColors : defaultModelColors);
  useEffect(() => {
    layer.setAttributeColors(displayedColors);
  }, [layer, displayedColors]);
  if (!groups.length) return null;
  const palettesForField =
    kind === "categorical"
      ? CATEGORICAL_COLORMAP_GROUPS
      : CONTINUOUS_COLORMAP_GROUPS;
  const editable = kind === "categorical" && palette === "random";

  function changeCategoryColor(index, color) {
    const key = model.categories[index].key;
    setRandomSettings((current) => ({
      ...current,
      [field.value]: {
        ...random,
        overrides: { ...random.overrides, [key]: color },
      },
    }));
  }

  return (
    <section
      className="attribute-colormap"
      aria-label="Attribute coloring"
      data-rooftop-function={rooftopFunction ? "" : undefined}
      style={{ "--roof-chart-accent": field?.accentColor }}
    >
      <h2 className="analysis-title">Colormap</h2>
      {model && rooftopFunction && (
        <>
          <RoofCapacityLegend
            model={legend}
            colors={colors}
            threshold={feasibilityThreshold}
          />
          <Field className="roof-load-filter">
            <FieldLabel>Load-bearing check</FieldLabel>
            <Switch
              checked={loadBearingOnly}
              onCheckedChange={setLoadBearingOnly}
            >
              <SwitchThumb />
            </Switch>
          </Field>
        </>
      )}
      {model &&
        !rooftopFunction &&
        (model.kind === "continuous" ? (
          <ContinuousLegend
            key={field.value}
            model={legend}
            colors={colors}
            range={range}
            orientation="vertical"
            onRangeChange={(value) =>
              setRanges((current) => ({ ...current, [field.value]: value }))
            }
          />
        ) : (
          <CategoryLegend
            model={legend}
            onCategoryColorChange={editable ? changeCategoryColor : undefined}
          />
        ))}
      {model && !rooftopFunction && (
        <div className="colormap-settings">
          <Toolbar className="colormap-actions" aria-label="Colormap controls">
            <Select
              value={palette}
              onValueChange={(value) =>
                value &&
                setPalettes((current) => ({
                  ...current,
                  [kind]: value,
                }))
              }
            >
              <ToolbarButton
                render={<SelectTrigger />}
                className="palette-trigger"
                aria-label="Color palette"
                title={`Color palette (${formatColorMapName(palette)})`}
              >
                <span
                  className="palette-sample"
                  style={{ background: palettePreview(model, colors) }}
                  aria-hidden="true"
                />
                <span className="palette-name">
                  {formatColorMapName(palette)}
                </span>
                <ChevronDown className="palette-chevron" aria-hidden="true" />
              </ToolbarButton>
              <SelectContent
                className="colormap-menu"
                side="top"
                align="start"
                sideOffset={6}
              >
                {palettesForField.map((group) => (
                  <SelectGroup key={group.label}>
                    <SelectGroupLabel>{group.label}</SelectGroupLabel>
                    {group.options.map((id) => (
                      <SelectItem key={id} value={id}>
                        <span
                          className="palette-sample"
                          style={{
                            background:
                              getColorMapPreviewBackground(id) ?? undefined,
                          }}
                        />
                        {formatColorMapName(id)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
            {editable ? (
              <ToolbarButton
                className="palette-action"
                title="Randomize category colors"
                aria-label="Randomize category colors"
                onClick={() =>
                  setRandomSettings((current) => ({
                    ...current,
                    [field.value]: { seed: random.seed + 1, overrides: {} },
                  }))
                }
              >
                <Shuffle aria-hidden="true" />
              </ToolbarButton>
            ) : (
              <Toggle
                className="palette-action"
                aria-label="Reverse colormap"
                title="Reverse colormap"
                pressed={reversed}
                onPressedChange={(pressed) =>
                  setReversals((current) => ({
                    ...current,
                    [kind]: pressed,
                  }))
                }
              >
                <ArrowLeftRight aria-hidden="true" />
              </Toggle>
            )}
          </Toolbar>
        </div>
      )}
      <div className="attribute-colormap-fields">
        <Button
          className="clear-colormap"
          aria-label="Clear colormap"
          title="Clear colormap"
          disabled={!field}
          onClick={() => {
            fieldTrigger.current?.focus();
            setField(null);
          }}
        >
          <X aria-hidden="true" />
        </Button>
        <AttributeFieldPicker
          label="Color by attribute"
          treeLabel="Coloring options"
          placeholder={
            groups.some((group) => group.value === rooftopFunctionGroup)
              ? "Choose a rooftop function"
              : "Choose an attribute"
          }
          groups={groups}
          field={field}
          onFieldChange={setField}
          trigger={fieldTrigger}
        />
      </div>
    </section>
  );
}
