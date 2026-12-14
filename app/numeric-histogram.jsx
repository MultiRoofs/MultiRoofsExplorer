"use client";

import { bindDrag, dragThreshold } from "@ui-sdk/core";
import {
  Slider,
  SliderControl,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider";
import { useEffect, useRef, useState } from "react";
import { ATTRIBUTE_COLOR_BIN_COUNT } from "vimoc/colors";
import { missingAttributeColor } from "./model-colors";

const formatBound = new Intl.NumberFormat("en", {
  maximumSignificantDigits: 5,
  useGrouping: false,
});
const formatSmallOrLargeBound = new Intl.NumberFormat("en", {
  maximumSignificantDigits: 4,
  notation: "scientific",
});

export function formatValue(value) {
  const magnitude = Math.abs(value);
  return magnitude >= 100000 || (magnitude > 0 && magnitude < 0.001)
    ? formatSmallOrLargeBound.format(value)
    : formatBound.format(value);
}

export const rangeSteps = 1000;
export const fullRange = [0, rangeSteps];

export function withCapacityDomain(analysis) {
  const binCount = ATTRIBUTE_COLOR_BIN_COUNT;
  const bins = Array.from({ length: binCount }, (_, index) => ({
    start: index / binCount,
    end: (index + 1) / binCount,
    count: 0,
  }));
  for (const score of analysis.values) {
    const index = Math.max(
      0,
      Math.min(Math.floor(score * binCount), binCount - 1),
    );
    bins[index].count++;
  }
  return { ...analysis, dataMin: 0, dataMax: 1, bins };
}

export function valueAt(model, step) {
  const fraction = step / rangeSteps;
  return model.dataMin * (1 - fraction) + model.dataMax * fraction;
}

export function rampBackground(colors, range) {
  const [min, max] = range;
  const stops = colors.map((color, index) => {
    const position = min + ((max - min) * index) / (colors.length - 1);
    return `${color} ${(100 * position) / rangeSteps}%`;
  });
  return `linear-gradient(var(--ramp-direction), ${stops.join(", ")})`;
}

export function ColorSwatch({ color }) {
  return (
    <i
      className="legend-swatch"
      style={{ backgroundColor: color }}
      aria-hidden="true"
    />
  );
}

function chartScale(chart) {
  const { left, width } = chart.getBoundingClientRect();
  const rtl = getComputedStyle(chart).direction === "rtl";
  return {
    width,
    positionAt(clientX) {
      const fraction = Math.max(0, Math.min((clientX - left) / width, 1));
      return rtl ? 1 - fraction : fraction;
    },
  };
}

function BandLabel({ position, children }) {
  return (
    <span
      className="colormap-band-label"
      style={{ "--band-position": `${100 * position}%` }}
    >
      {children}
    </span>
  );
}

export function HistogramRamp({ model, colors, range, activeBand }) {
  const maxCount = Math.max(1, ...model.bins.map((bin) => bin.count));
  return (
    <>
      <span className="histogram">
        {model.bins.map((bin) => (
          <span
            key={bin.start}
            title={`${formatBound.format(bin.start)}–${formatBound.format(bin.end)} (${bin.count})`}
            style={{ "--bin-fill": `${(100 * bin.count) / maxCount}%` }}
          />
        ))}
      </span>
      <span
        className="color-ramp"
        data-muted={activeBand ? "" : undefined}
        style={{
          "--ramp-background":
            model.dataMin === model.dataMax
              ? colors[0]
              : rampBackground(colors, range),
          ...(activeBand && {
            "--ramp-muted-color": missingAttributeColor,
            "--ramp-band-start": `${100 * activeBand[0]}%`,
            "--ramp-band-end": `${100 * activeBand[1]}%`,
          }),
        }}
      />
    </>
  );
}

function ColorBandChart({
  model,
  colors,
  range,
  band,
  onBandChange,
  onBandPreview,
  children,
}) {
  const stopDrag = useRef(null);
  const [draft, setDraft] = useState(null);

  useEffect(() => () => stopDrag.current?.(), []);

  const selected = onBandChange ? (draft ?? band) : null;
  const activeBand = onBandChange ? (draft ?? band) : null;
  const [from, to] = selected ?? [null, null];
  const showBounds = selected && model.dataMin !== model.dataMax;
  const minLabel =
    from !== null ? formatValue(valueAt(model, from * rangeSteps)) : null;
  const maxLabel = showBounds
    ? formatValue(valueAt(model, to * rangeSteps))
    : null;

  function startBandDrag(event) {
    if (!event.isPrimary || event.button !== 0 || stopDrag.current) return;
    const chart = event.currentTarget;
    const { width, positionAt } = chartScale(chart);
    if (!width) return;
    const origin = positionAt(event.clientX);
    let nextBand = null;
    stopDrag.current = bindDrag(chart, event.nativeEvent, {
      threshold: dragThreshold,
      cancelOnEscape: true,
      onMove({ x }) {
        const position = positionAt(x);
        nextBand =
          position === origin
            ? null
            : [Math.min(origin, position), Math.max(origin, position)];
        setDraft(nextBand);
        onBandPreview?.(nextBand);
      },
      onEnd(_event, canceled) {
        stopDrag.current = null;
        setDraft(null);
        if (!canceled && nextBand) onBandChange(nextBand);
        onBandPreview?.(null);
      },
    });
  }

  return (
    <div
      className="continuous-chart"
      onPointerDown={onBandChange ? startBandDrag : undefined}
    >
      <HistogramRamp
        model={model}
        colors={colors}
        range={range}
        activeBand={activeBand}
      />
      {selected && (
        <>
          <span
            className="colormap-band"
            style={{
              insetInlineStart: `${100 * from}%`,
              width: `${100 * (to - from)}%`,
            }}
            aria-hidden="true"
          />
          {draft &&
            (showBounds && to - from >= 0.35 ? (
              <>
                <BandLabel position={from}>{minLabel}</BandLabel>
                <BandLabel position={to}>{maxLabel}</BandLabel>
              </>
            ) : (
              <BandLabel position={(from + to) / 2}>
                {showBounds ? `${minLabel} – ${maxLabel}` : minLabel}
              </BandLabel>
            ))}
        </>
      )}
      {children}
    </div>
  );
}

export function ContinuousLegend({
  model,
  colors,
  range,
  onBandPreview,
  rangeLabel = "Mapped",
  compact = false,
  rampRange = range,
  minStepsBetweenThumbs = 1,
  band,
  onBandChange,
  onRangeChange,
  children,
}) {
  if (!model.bins.length) {
    return (
      <>
        <p className="colormap-empty">No values</p>
        {children}
      </>
    );
  }
  const constant = model.dataMin === model.dataMax;
  const formatStep = (step) => formatValue(valueAt(model, step));
  const [min, max] = range;
  const labelsClose = max - min < rangeSteps / 5;
  const midpoint = (min + max) / 2;
  const slider = !constant && (
    <Slider
      className="domain-slider"
      aria-label={`${rangeLabel} range`}
      orientation="horizontal"
      min={0}
      max={rangeSteps}
      minStepsBetweenThumbs={minStepsBetweenThumbs}
      format={formatStep}
      value={range}
      onValueChange={onRangeChange}
    >
      <SliderControl>
        <SliderTrack>
          <SliderThumb index={0} aria-label={`${rangeLabel} minimum`} />
          <SliderThumb index={1} aria-label={`${rangeLabel} maximum`} />
        </SliderTrack>
      </SliderControl>
    </Slider>
  );

  return (
    <figure
      className="continuous-legend"
      aria-label="Value distribution"
      data-compact={compact || undefined}
    >
      <div className="continuous-plot">
        <ColorBandChart
          model={model}
          colors={colors}
          range={rampRange}
          onBandPreview={onBandPreview}
          band={band}
          onBandChange={onBandChange}
        >
          {compact && !constant && (
            <>
              <div className="range-ticks" aria-hidden="true">
                {[0.25, 0.5, 0.75].map((fraction) => (
                  <span
                    key={fraction}
                    style={{
                      insetInlineStart: `${(100 * (min + (max - min) * fraction)) / rangeSteps}%`,
                    }}
                  />
                ))}
              </div>
              {slider}
            </>
          )}
        </ColorBandChart>
        {!compact && slider}
        {children ?? (
          <div className="range-labels" data-close={labelsClose || undefined}>
            {!constant && (
              <span
                title={`${rangeLabel} minimum`}
                style={{ "--range-position": `${(100 * min) / rangeSteps}%` }}
              >
                {formatStep(min)}
              </span>
            )}
            {compact && !constant && max - min >= rangeSteps / 2 && (
              <span
                title={`${rangeLabel} midpoint`}
                style={{
                  "--range-position": `${(100 * midpoint) / rangeSteps}%`,
                }}
              >
                {formatStep(midpoint)}
              </span>
            )}
            <span
              title={`${rangeLabel} maximum`}
              style={{
                "--range-position": `${constant ? 0 : (100 * max) / rangeSteps}%`,
              }}
            >
              {formatStep(max)}
            </span>
          </div>
        )}
      </div>
      {compact && model.missingCount > 0 && (
        <figcaption className="missing-values">
          <ColorSwatch color={missingAttributeColor} />
          {model.missingCount} missing
        </figcaption>
      )}
    </figure>
  );
}
