"use client";

import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";
import { Button } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@ui-sdk/react/popover";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { ChevronDown, Funnel, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { analyzeAttributeValues } from "vimoc/colors";
import { AttributeColormap } from "./attribute-colormap";
import { fieldEntries, fieldGroups } from "./attribute-fields";
import { AttributeFieldPicker } from "./attribute-picker";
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

export function FilterControls({ model, onFieldChange }) {
  const { dataset, viewer, roofAssessment, roofRules } = model;
  const layer = viewer.cityLayer;
  const field = model.field ?? null;
  const [loadBearingOnly, setLoadBearingOnly] = useState(true);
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
      <FilterPanel
        index={index}
        onOpen={() => setFiltersOpened(true)}
        filters={filters}
        onFiltersChange={setFilters}
        onPreview={setPreviewFilters}
        loadBearingOnly={field?.rooftopFunction ? loadBearingOnly : null}
        onLoadBearingChange={setLoadBearingOnly}
      />
      <AttributeColormap
        dataset={dataset}
        groups={groups}
        field={field}
        onFieldChange={onFieldChange}
        matches={matches}
        previewColors={previewFilters ? previewModelColors : null}
        layer={layer}
        roofBuildings={roofAssessment?.buildings}
        loadBearingOnly={loadBearingOnly}
        feasibilityThreshold={roofRules.feasibilityThreshold}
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
  loadBearingOnly,
  onLoadBearingChange,
}) {
  const [editingId, setEditingId] = useState(null);
  const nextId = useRef(1);
  const editorTrigger = useRef(null);
  const addTrigger = useRef(null);
  const addingFilter = useRef(false);

  function addFilter(field) {
    const id = String(nextId.current++);
    const histogram = filterHistogram(index, field);
    addingFilter.current = true;
    onFiltersChange((current) => [
      ...current,
      {
        id,
        enabled: true,
        fieldId: field.value,
        min: histogram.dataMin,
        max: histogram.dataMax,
      },
    ]);
    setEditingId(id);
  }

  function applyFilter(filter) {
    editorTrigger.current?.focus();
    onFiltersChange((current) =>
      current.map((row) =>
        row.id === filter.id ? { ...filter, enabled: row.enabled } : row,
      ),
    );
    setEditingId(null);
  }

  return (
    <Popover
      onOpenChange={(open, details) => {
        if (open) return;
        if (
          details.reason === "outside-press" ||
          details.reason === "focus-out" ||
          details.reason === "window-blur"
        ) {
          details.cancel();
          return;
        }
        setEditingId(null);
      }}
    >
      <PopoverTrigger
        className="analysis-filter-trigger"
        aria-label="Filters"
        aria-description={`${filters.length} saved filters`}
        title="Filters"
      >
        <Funnel aria-hidden="true" />
        {filters.length > 0 && (
          <span className="filter-badge" aria-hidden="true">
            {filters.length}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        className="filter-panel"
        side="top"
        align="start"
        sideOffset={8}
      >
        <header className="filter-panel-header">
          <PopoverTitle className="analysis-title">Filters</PopoverTitle>
          <PopoverClose
            className="filter-close"
            aria-label="Close filters"
            title="Close filters"
          >
            <X aria-hidden="true" />
          </PopoverClose>
        </header>
        {loadBearingOnly !== null && (
          <Field className="roof-load-filter">
            <Switch
              checked={loadBearingOnly}
              onCheckedChange={onLoadBearingChange}
            >
              <SwitchThumb />
            </Switch>
            <FieldLabel>Load-bearing check</FieldLabel>
          </Field>
        )}
        {filters.length > 0 && (
          <Accordion
            className="filter-list"
            value={editingId === null ? [] : [editingId]}
            onValueChange={([id]) => setEditingId(id ?? null)}
            collapsible
          >
            {filters.map((filter) => {
              const label = index.fields.get(filter.fieldId).label;
              const editing = editingId === filter.id;
              return (
                <AccordionItem key={filter.id} value={filter.id}>
                  <div className="filter-row">
                    <Switch
                      aria-label={`Enable filter ${filter.id} for ${label}`}
                      checked={filter.enabled}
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
                    <AccordionHeader>
                      <AccordionTrigger
                        ref={editing ? editorTrigger : undefined}
                        className="filter-panel-trigger filter-configure"
                        aria-label={`Edit filter ${filter.id} for ${label}`}
                      >
                        <span className="filter-row-field" title={label}>
                          <span className="filter-kind">Range</span>
                          <span>{label}</span>
                        </span>
                        <ChevronDown aria-hidden="true" />
                      </AccordionTrigger>
                    </AccordionHeader>
                  </div>
                  <AccordionPanel>
                    {editing && (
                      <RangeEditor
                        filter={filter}
                        index={index}
                        onApply={applyFilter}
                        onPreview={onPreview}
                        onDelete={() => {
                          addTrigger.current?.focus();
                          onFiltersChange((current) =>
                            current.filter((row) => row.id !== filter.id),
                          );
                          setEditingId(null);
                        }}
                      />
                    )}
                  </AccordionPanel>
                </AccordionItem>
              );
            })}
          </Accordion>
        )}
        <AttributeFieldPicker
          className="filter-panel-trigger add-filter"
          groups={index?.groups ?? []}
          defaultExpanded={[]}
          label="Add filter"
          placeholder="Add filter"
          treeLabel="Filter attributes"
          trigger={addTrigger}
          finalFocus={() => {
            const target = addingFilter.current ? editorTrigger.current : null;
            addingFilter.current = false;
            return target ?? addTrigger.current;
          }}
          onOpen={onOpen}
          onFieldChange={addFilter}
        />
      </PopoverContent>
    </Popover>
  );
}

function filterHistogram(index, field) {
  let histogram = index.histograms.get(field.value);
  if (!histogram) {
    const analysis = analyzeAttributeValues(
      field.key,
      fieldEntries(index.dataset, field),
      "continuous",
    );
    const { dataMin, dataMax, bins } = field.rooftopFunction
      ? withCapacityDomain(analysis)
      : analysis;
    histogram = { dataMin, dataMax, bins };
    index.histograms.set(field.value, histogram);
  }
  return histogram;
}

function RangeEditor({ filter, index, onApply, onDelete, onPreview }) {
  const { fieldId } = filter;
  const field = index.fields.get(fieldId);
  const histogram = filterHistogram(index, field);
  const [minimum, setMinimum] = useState(String(filter.min ?? ""));
  const [maximum, setMaximum] = useState(String(filter.max ?? ""));
  const [error, setError] = useState("");
  const [previewBand, setPreviewBand] = useState(null);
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
      hasValidBounds(previewMin, previewMax)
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
  }, [fieldId, previewMin, previewMax, onPreview]);
  useEffect(() => () => onPreview(null), [onPreview]);
  const range = filterRangeSteps(histogram, min, max);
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

  function apply(event) {
    event.preventDefault();
    if (!hasValidBounds(min, max)) {
      setError("Enter a valid minimum, maximum, or both.");
      return;
    }
    onApply({ ...filter, min, max });
  }

  return (
    <form
      className="filter-editor"
      onSubmit={apply}
      onChange={() => setError("")}
    >
      <ContinuousLegend
        model={histogram}
        colors={previewRampColors}
        range={range}
        rampRange={fullRange}
        band={band}
        rangeLabel="Filter"
        minStepsBetweenThumbs={0}
        onRangeChange={changeRange}
        onBandChange={changeBand}
        onBandPreview={setPreviewBand}
      >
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
      </ContinuousLegend>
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
      {error && (
        <p className="filter-error" role="alert">
          {error}
        </p>
      )}
      <div className="filter-actions">
        <Button
          aria-label={`Delete filter ${filter.id} for ${field.label}`}
          onClick={onDelete}
        >
          Delete
        </Button>
        <Button className="primary-action" type="submit">
          Apply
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
