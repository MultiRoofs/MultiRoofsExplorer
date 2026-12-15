"use client";

import { bindDrag, dragThreshold } from "@ui-sdk/core";
import { useLayoutEffect, useRef, useState } from "react";

const left = 42,
  top = 46,
  bottom = 202;
const scores = [0, 0.25, 0.5, 0.75, 1];
const graphHeight = 254;

function Handles({ points, x, color }) {
  return points.map((value, i) => {
    const upper = i === 1 || i === 2;
    const y = upper ? top : bottom;
    const cx = x(value);
    const other = points[3 - i];
    // Offset the letter grips so both ends of a zero-width interval remain draggable.
    const close = other !== undefined && Math.abs(cx - x(other)) < 28;
    const labelX = close ? (cx + x(other)) / 2 + (i < 2 ? -14 : 14) : cx;
    const labelY = upper ? y - 21 : y + 19;
    return (
      <g key={"ABCD"[i]} data-point={i}>
        <line
          x1={cx}
          x2={labelX}
          y1={y}
          y2={labelY}
          stroke={color}
          strokeWidth="2"
        />
        <circle
          cx={cx}
          cy={y}
          r={5}
          fill="white"
          stroke={color}
          strokeWidth={3}
        />
        <circle cx={labelX} cy={labelY} r={12} fill="var(--app-ink)" />
        <text x={labelX} y={labelY + 4} fill="white">
          {"ABCD"[i]}
        </text>
      </g>
    );
  });
}

export function MembershipGraph({
  groups,
  chart,
  selected,
  onMove,
  onSelect,
  inspection,
}) {
  const container = useRef(null);
  const stopDrag = useRef(null);
  const [width, setWidth] = useState(720);
  useLayoutEffect(() => {
    const element = container.current;
    setWidth(Math.max(340, element.getBoundingClientRect().width));
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(340, entry.contentRect.width)),
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      stopDrag.current?.();
    };
  }, []);
  const all = groups.flatMap((g) => g.points);
  if (inspection) {
    for (const value of [inspection.observed.value, inspection.trial?.value]) {
      if (Number.isFinite(value)) all.push(value);
    }
  }
  const min = Math.min(chart.min, ...all);
  const max = Math.max(chart.max, ...all);
  const right = width - 24;
  const scale = (right - left) / (max - min);
  const x = (v) => left + (v - min) * scale;
  const active = groups.find((g) => g.keys.includes(selected));
  const tickCount = Math.min(
    (chart.max - chart.min) / chart.step,
    Math.floor((right - left) / 60),
  );
  const ticks = Array.from(
    { length: tickCount + 1 },
    (_, i) => min + ((max - min) * i) / tickCount,
  );

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0 || stopDrag.current) return;
    const target = event.target.closest("[data-point],[data-function]");
    if (inspection) {
      const chartElement = event.currentTarget;
      const rect = chartElement.getBoundingClientRect();
      const update = (clientX) => {
        const value =
          min + (((clientX - rect.left) * width) / rect.width - left) / scale;
        inspection.onTest(
          Math.round(Math.min(max, Math.max(min, value)) * 100) / 100,
        );
      };
      update(event.clientX);
      stopDrag.current = bindDrag(chartElement, event.nativeEvent, {
        cancelOnEscape: true,
        onMove: ({ x }) => update(x),
        onEnd: (_, canceled) => {
          stopDrag.current = null;
          if (canceled) inspection.onTest(inspection.trial?.value ?? null);
        },
      });
      return;
    }
    if (!target) return;
    if (target.dataset.function) {
      onSelect(target.dataset.function);
      return;
    }
    const i = Number(target.dataset.point);
    const origin = event.clientX;
    const points = active.points;
    const pixelsPerUnit =
      (scale * event.currentTarget.getBoundingClientRect().width) / width;
    stopDrag.current = bindDrag(event.currentTarget, event.nativeEvent, {
      threshold: dragThreshold,
      cancelOnEscape: true,
      onMove({ x }) {
        const v = points[i] + (x - origin) / pixelsPerUnit;
        onMove(
          i,
          Math.max(
            points[i - 1] ?? min,
            Math.min(points[i + 1] ?? max, Math.round(v * 100) / 100),
          ),
        );
      },
      onEnd(_, canceled) {
        stopDrag.current = null;
        if (canceled) onMove(i, points[i]);
      },
    });
  }

  const markers = inspection
    ? [inspection.observed, inspection.trial]
        .filter((item) => Number.isFinite(item?.value))
        .map((item) => ({
          cx: x(item.value),
          cy: bottom - item.score * (bottom - top),
          trial: item === inspection.trial,
        }))
    : [];
  const occupied = [...markers];
  const curves = groups.map((group) => {
    const { points, keys, color, number } = group;
    const [a, b, c, d] = points;
    const coords = `${left},${bottom} ${x(a)},${bottom} ${x(b)},${top} ${x(c ?? max)},${top} ${d === undefined ? "" : `${x(d)},${bottom} ${right},${bottom}`}`;
    const selectedCurve = group === active;
    const key = selectedCurve ? selected : keys[0];
    const anchor = x(
      c === undefined || b - a > d - c ? (a + b) / 2 : (c + d) / 2,
    );
    const mid = (top + bottom) / 2;
    let cx = anchor,
      cy = mid;
    for (
      let j = 0;
      occupied.some((p) => Math.hypot(p.cx - cx, p.cy - cy) < 25);
      j++
    ) {
      cy = mid + [0, -26, 26, -52, 52][j % 5];
      cx = anchor + (anchor > width / 2 ? -1 : 1) * 26 * Math.floor(j / 5);
    }
    occupied.push({ cx, cy });
    return {
      selectedCurve,
      line: (
        <g key={`curve-${key}`} data-function={key}>
          {selectedCurve && (
            <polygon
              points={`${coords} ${right},${bottom}`}
              fill={color}
              fillOpacity={0.075}
              pointerEvents="none"
            />
          )}
          <polyline
            points={coords}
            fill="none"
            stroke={color}
            strokeWidth={selectedCurve ? 3.7 : 2.4}
            strokeLinejoin="round"
          />
          {c === undefined && (
            <path
              d={`M${right - 6} ${top - 5}l7 5 -7 5`}
              fill="none"
              stroke={color}
              strokeWidth={2}
            />
          )}
        </g>
      ),
      badge: (
        <g key={`badge-${key}`} data-function={key}>
          <line x1={anchor} y1={mid} x2={cx} y2={cy} stroke={color} />
          <circle
            cx={cx}
            cy={cy}
            r={11}
            fill="white"
            stroke={color}
            strokeWidth={2}
          />
          <text x={cx} y={cy + 4}>
            {number}
          </text>
        </g>
      ),
    };
  });
  const comparisons = curves.filter((c) => !c.selectedCurve);
  const current = curves.find((c) => c.selectedCurve);
  return (
    <div
      ref={container}
      className="membership-graph"
      data-inspecting={!!inspection}
      onPointerDown={startDrag}
    >
      <svg
        aria-hidden="true"
        height={graphHeight}
        viewBox={`0 0 ${width} ${graphHeight}`}
        textAnchor="middle"
        fill="currentColor"
      >
        <text x="21" y="13">
          Score
        </text>
        {scores.map((score) => {
          const y = bottom - score * (bottom - top);
          return (
            <g key={score}>
              <line
                x1={left}
                x2={right}
                y1={y}
                y2={y}
                stroke="var(--app-divider)"
              />
              <text x="18" y={y + 4}>
                {score.toFixed(2)}
              </text>
            </g>
          );
        })}
        {ticks.map((v) => (
          <g key={v}>
            <line
              x1={x(v)}
              x2={x(v)}
              y1={top}
              y2={bottom}
              stroke="var(--app-hover)"
            />
            <text x={x(v)} y="246">
              {Number(v.toFixed(2))}
            </text>
          </g>
        ))}
        <g opacity={0.25}>
          {comparisons.map((c) => c.line)}
          {comparisons.map((c) => c.badge)}
        </g>
        {current.line}
        {current.badge}
        {inspection ? (
          markers.map(({ cx, cy, trial }) => (
            <g
              key={trial ? "trial" : "observed"}
              stroke={trial ? active.color : "var(--app-ink)"}
              strokeWidth={2}
            >
              <line
                x1={cx}
                x2={cx}
                y1={top - 9}
                y2={bottom}
                strokeDasharray={trial ? undefined : "5 4"}
              />
              <circle
                cx={cx}
                cy={cy}
                r={6}
                fill={trial ? active.color : "white"}
              />
            </g>
          ))
        ) : (
          <Handles points={active.points} x={x} color={active.color} />
        )}
        {markers.length > 0 && (
          <text
            x={Math.max(98, Math.min(width - 80, markers.at(-1).cx))}
            y={24}
            fontWeight={600}
          >
            {inspection.trial ? "Test" : "Observed"}{" "}
            {Number((inspection.trial ?? inspection.observed).value.toFixed(3))}
          </text>
        )}
      </svg>
    </div>
  );
}
