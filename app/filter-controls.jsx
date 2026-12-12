"use client";

import { Button } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@ui-sdk/react/popover";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { ChevronRight, ChevronUp } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { analyzeAttributeValues } from "vimoc/colors";
import { AttributeColormap } from "./attribute-colormap";
import { fieldEntries, fieldGroups } from "./attribute-fields";
import { AttributeFieldPicker, useCompactMenu } from "./attribute-picker";
import { defaultModelColors, missingAttributeColor } from "./model-colors";
import {
  ContinuousLegend,
  formatValue,
  fullRange,
  rangeSteps,
  valueAt,
  withCapacityDomain,
} from "./numeric-histogram";
import { evaluateRangeFilters, indexFilterModel } from "./range-filters";

const previewColor = "#404040";
const previewRampColors = [previewColor, previewColor];
const previewModelColors = {
  ...defaultModelColors,
  missingColor: previewColor,
};

export function FilterControls({ model }) {
  const { dataset, viewer, roofAssessment, roofRules } = model;
  const layer = viewer.cityLayer;
  const [filters, setFilters] = useState([]);
  const [previewFilters, setPreviewFilters] = useState(null);
  const [filtersOpened, setFiltersOpened] = useState(false);
  const groups = useMemo(() => fieldGroups(dataset), [dataset]);
  const index = useMemo(
    () => (filtersOpened ? indexFilterModel(dataset, groups) : null),
    [dataset, groups, filtersOpened],
  );
  const matches = useMemo(
    () => index && evaluateRangeFilters(index, filters),
    [index, filters],
  );
  const displayedMatches = useMemo(
    () =>
      previewFilters ? evaluateRangeFilters(index, previewFilters) : matches,
    [index, matches, previewFilters],
  );

  useEffect(() => {
    layer.setFilterMask(
      displayedMatches
        ? { ...displayedMatches, excludedColor: missingAttributeColor }
        : null,
    );
  }, [layer, displayedMatches]);

  return (
    <div className="analysis-controls">
      <AttributeColormap
        dataset={dataset}
        groups={groups}
        matches={matches}
        previewColors={previewFilters ? previewModelColors : null}
        layer={layer}
        roofBuildings={roofAssessment?.buildings}
        feasibilityThreshold={roofRules.feasibilityThreshold}
      />
      <FilterPanel
        index={index}
        onOpen={() => setFiltersOpened(true)}
        filters={filters}
        onFiltersChange={setFilters}
        onPreview={setPreviewFilters}
        matches={matches}
      />
    </div>
  );
}

function FilterPanel({
  index,
  filters,
  onFiltersChange,
  onOpen,
  onPreview,
  matches,
}) {
  const [pending, setPending] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const nextId = useRef(1);
  const addTrigger = useRef(null);
  const compact = useCompactMenu();
  const side = compact ? "top" : "right";
  const align = compact ? "start" : "end";
  const Chevron = compact ? ChevronUp : ChevronRight;

  function closeEditor(id) {
    setEditingId((current) => (current === id ? null : current));
    setPending((current) => (current?.id === id ? null : current));
  }

  function addFilter() {
    const id = nextId.current++;
    setPending({
      id,
      enabled: true,
      fieldId: null,
      min: null,
      max: null,
    });
    setEditingId(id);
    onOpen();
  }

  function saveFilter(filter) {
    onFiltersChange((current) =>
      pending?.id === filter.id
        ? [...current, filter]
        : current.map((row) =>
            row.id === filter.id ? { ...filter, enabled: row.enabled } : row,
          ),
    );
    closeEditor(filter.id);
  }

  return (
    <section className="filter-panel" aria-label="Filters">
      <h2 className="analysis-title">Filters</h2>
      {filters.length > 0 && (
        <header className="filter-summary">
          <output className="filter-counts">
            {matches?.objectCount ?? index.objects.size} of {index.objects.size}{" "}
            objects · {matches?.surfaceCount ?? index.surfaces.size} of{" "}
            {index.surfaces.size} surfaces
          </output>
        </header>
      )}
      {(filters.length > 0 || pending) && (
        <ul className="filter-list">
          {(pending ? [...filters, pending] : filters).map((filter) => {
            const isNew = filter.id === pending?.id;
            const label =
              index?.fields.get(filter.fieldId)?.label ?? filter.fieldId;
            const editing = editingId === filter.id;
            return (
              <li key={filter.id} className="filter-row">
                <Switch
                  aria-label={
                    isNew
                      ? "Enable new range filter"
                      : `Enable filter ${filter.id} for ${label}`
                  }
                  checked={!isNew && filter.enabled}
                  disabled={isNew}
                  onCheckedChange={(enabled) =>
                    onFiltersChange((current) =>
                      current.map((row) =>
                        row.id === filter.id ? { ...row, enabled } : row,
                      ),
                    )
                  }
                >
                  <SwitchThumb />
                </Switch>
                <span className="filter-row-field" title={label ?? undefined}>
                  <span className="filter-kind">Range</span>
                  <span>{label ?? "Choose an attribute"}</span>
                </span>
                <Popover
                  open={editing}
                  onOpenChange={(open) => {
                    if (open) setEditingId(filter.id);
                    else closeEditor(filter.id);
                  }}
                >
                  <PopoverTrigger
                    className="filter-panel-trigger filter-configure"
                    aria-label={
                      isNew
                        ? "Configure new range filter"
                        : `Edit filter ${filter.id} for ${label}`
                    }
                  >
                    <Chevron aria-hidden="true" />
                  </PopoverTrigger>
                  <PopoverContent
                    className="filter-editor"
                    side={side}
                    align={align}
                    sideOffset={8}
                    finalFocus={isNew ? () => addTrigger.current : undefined}
                  >
                    <PopoverTitle>Range filter</PopoverTitle>
                    {editing && (
                      <RangeEditor
                        filter={filter}
                        index={index}
                        onSave={saveFilter}
                        onPreview={onPreview}
                        onCancel={() => closeEditor(filter.id)}
                        onDelete={
                          isNew
                            ? undefined
                            : () => {
                                addTrigger.current?.focus();
                                onFiltersChange((current) =>
                                  current.filter((row) => row.id !== filter.id),
                                );
                                closeEditor(filter.id);
                              }
                        }
                        label={label}
                      />
                    )}
                  </PopoverContent>
                </Popover>
              </li>
            );
          })}
        </ul>
      )}
      <Menu onAction={addFilter}>
        <MenuTrigger
          ref={addTrigger}
          className="filter-panel-trigger add-filter"
        >
          Add filter
          <Chevron aria-hidden="true" />
        </MenuTrigger>
        <MenuContent
          className="app-menu"
          side={side}
          align={align}
          sideOffset={8}
        >
          <MenuItem value="range">Range</MenuItem>
        </MenuContent>
      </Menu>
    </section>
  );
}

function RangeEditor({
  filter,
  index,
  onSave,
  onCancel,
  onDelete,
  onPreview,
  label,
}) {
  const { dataset, fields } = index;
  const [fieldId, setFieldId] = useState(filter.fieldId);
  const [minimum, setMinimum] = useState(String(filter.min ?? ""));
  const [maximum, setMaximum] = useState(String(filter.max ?? ""));
  const [error, setError] = useState("");
  const [previewBand, setPreviewBand] = useState(null);

  const field = fields.get(fieldId);
  const histogram = useMemo(() => {
    if (!field) return null;
    const analysis = analyzeAttributeValues(
      field.key,
      fieldEntries(dataset, field),
      "continuous",
    );
    return field.rooftopFunction ? withCapacityDomain(analysis) : analysis;
  }, [dataset, field]);
  const min = readBound(minimum);
  const max = readBound(maximum);
  const previewMin = previewBand
    ? Number(boundAt(histogram, previewBand[0] * rangeSteps))
    : min;
  const previewMax = previewBand
    ? Number(boundAt(histogram, previewBand[1] * rangeSteps))
    : max;
  useEffect(() => {
    onPreview(
      field && hasValidBounds(previewMin, previewMax)
        ? [
            {
              fieldId,
              enabled: true,
              min: previewMin,
              max: previewMax,
            },
          ]
        : [],
    );
  }, [fieldId, field, previewMin, previewMax, onPreview]);
  useEffect(() => () => onPreview(null), [onPreview]);
  const range = histogram ? filterRangeSteps(histogram, min, max) : fullRange;
  const band =
    min !== null || max !== null
      ? range.map((step) => step / rangeSteps)
      : null;

  function setBounds(nextMinimum, nextMaximum) {
    setMinimum(nextMinimum);
    setMaximum(nextMaximum);
    setError("");
  }

  function changeRange(next) {
    setBounds(
      next[0] === range[0] ? minimum : boundAt(histogram, next[0]),
      next[1] === range[1] ? maximum : boundAt(histogram, next[1]),
    );
  }

  function changeBand(next) {
    if (!next) {
      setBounds("", "");
      return;
    }
    setBounds(
      boundAt(histogram, next[0] * rangeSteps),
      boundAt(histogram, next[1] * rangeSteps),
    );
  }

  function save(event) {
    event.preventDefault();
    if (!field || !hasValidBounds(min, max)) {
      setError(
        "Choose an attribute and enter a valid minimum, maximum, or both.",
      );
      return;
    }
    onSave({ ...filter, fieldId, min, max });
  }

  return (
    <form onSubmit={save} onChange={() => setError("")}>
      {fields.size > 0 ? (
        <>
          <AttributeFieldPicker
            groups={index.groups}
            field={field}
            label="Filter attribute"
            treeLabel="Filter attributes"
            onFieldChange={(value) => {
              setFieldId(value.value);
              setPreviewBand(null);
              setError("");
            }}
          />
          {histogram && (
            <>
              <ContinuousLegend
                key={field.value}
                model={histogram}
                colors={previewRampColors}
                range={range}
                rampRange={fullRange}
                band={band}
                chartLabel="Select filter range"
                rangeLabel="Filter"
                minStepsBetweenThumbs={0}
                onRangeChange={changeRange}
                onBandChange={changeBand}
                onBandPreview={setPreviewBand}
              />
              {histogram.dataMin === histogram.dataMax && (
                <Button
                  type="button"
                  onClick={() => {
                    const value = String(histogram.dataMin);
                    setBounds(value, value);
                  }}
                >
                  Use {formatValue(histogram.dataMin)}
                </Button>
              )}
            </>
          )}
          <div className="filter-bounds">
            <Field>
              <FieldLabel>Minimum</FieldLabel>
              <Input
                inputMode="decimal"
                value={minimum}
                onValueChange={setMinimum}
              />
            </Field>
            <Field>
              <FieldLabel>Maximum</FieldLabel>
              <Input
                inputMode="decimal"
                value={maximum}
                onValueChange={setMaximum}
              />
            </Field>
          </div>
          {error && (
            <p className="filter-error" role="alert">
              {error}
            </p>
          )}
        </>
      ) : (
        <p>No numeric attributes available.</p>
      )}
      <div className="filter-actions">
        {onDelete && (
          <Button
            aria-label={`Delete filter ${filter.id} for ${label}`}
            onClick={onDelete}
          >
            Delete
          </Button>
        )}
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={!fields.size}>
          Save filter
        </Button>
      </div>
    </form>
  );
}

function readBound(value) {
  return value.trim() === "" ? null : Number(value);
}

function hasValidBounds(min, max) {
  return (
    (min !== null || max !== null) &&
    (min === null || Number.isFinite(min)) &&
    (max === null || Number.isFinite(max)) &&
    (min === null || max === null || min <= max)
  );
}

function filterRangeSteps(model, min, max) {
  const size = model.dataMax - model.dataMin;
  if (!size) return fullRange;
  const toStep = (value, fallback) =>
    Number.isFinite(value)
      ? Math.max(
          0,
          Math.min(
            rangeSteps,
            Math.round(((value - model.dataMin) / size) * rangeSteps),
          ),
        )
      : fallback;
  const lower = toStep(min, 0);
  const upper = toStep(max, rangeSteps);
  return lower <= upper ? [lower, upper] : fullRange;
}

function boundAt(model, step) {
  const value = valueAt(model, step);
  return String(
    step === 0 || step === rangeSteps ? value : Number(value.toPrecision(15)),
  );
}
