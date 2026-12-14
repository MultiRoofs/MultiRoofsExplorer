"use client";

import { Input } from "@ui-sdk/react/input";
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import {
  createTreeController,
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemIndicator,
  TreeItemLabel,
} from "@ui-sdk/react/tree";
import { Box, ChevronRight, ChevronUp, Layers, Warehouse } from "lucide-react";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { rooftopFunctionGroup } from "./attribute-fields";
import { ColorSwatch } from "./numeric-histogram";

const groupIcons = {
  [rooftopFunctionGroup]: Warehouse,
  object: Box,
  surface: Layers,
};
const compactMenuQuery = "(max-width: 32rem)";

function subscribeToCompactMenu(onChange) {
  const media = window.matchMedia(compactMenuQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function isCompactMenu() {
  return window.matchMedia(compactMenuQuery).matches;
}

function isCompactMenuOnServer() {
  return false;
}

function useCompactMenu() {
  return useSyncExternalStore(
    subscribeToCompactMenu,
    isCompactMenu,
    isCompactMenuOnServer,
  );
}

function renderFieldItem(item) {
  return (
    <TreeItem key={item.value} value={item.value}>
      <TreeItemLabel>
        {item.accentColor && <ColorSwatch color={item.accentColor} />}
        {item.label}
      </TreeItemLabel>
    </TreeItem>
  );
}

export function AttributeFieldPicker({
  groups,
  field,
  onFieldChange,
  trigger,
  label,
  treeLabel,
  placeholder = "Choose an attribute",
  className = "field-selector",
  finalFocus,
  onOpen,
  openAbove = false,
  defaultExpanded = [rooftopFunctionGroup],
}) {
  const compactMenu = useCompactMenu();
  const above = openAbove || compactMenu;
  const FieldChevron = above ? ChevronUp : ChevronRight;
  const selectsField = field !== undefined;
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [query, setQuery] = useState("");
  const searchInput = useRef(null);
  const [tree] = useState(createTreeController);
  const fields = useMemo(
    () => groups.flatMap((group) => group.children),
    [groups],
  );
  const searchTerm = query.trim().toLowerCase();
  const results = searchTerm
    ? fields.filter(
        ({ key, label }) =>
          label.toLowerCase().includes(searchTerm) ||
          key.toLowerCase().includes(searchTerm),
      )
    : null;

  function changeOpen(nextOpen) {
    setOpen(nextOpen);
    if (nextOpen) onOpen?.();
    else setQuery("");
  }

  function chooseField(value, details) {
    const nextField = fields.find((item) => item.value === value);
    if (!nextField) {
      details?.cancel();
      return;
    }
    onFieldChange(nextField);
    changeOpen(false);
  }

  function searchKeyDown(event) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && results?.length) {
      event.preventDefault();
      chooseField(results[0].value);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      tree.focus(
        (event.key === "ArrowDown" ? results?.[0] : results?.at(-1))?.value,
      );
    }
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger ref={trigger} aria-label={label} className={className}>
        <span
          className="field-selection"
          data-placeholder={field === null ? "" : undefined}
          data-rooftop-function={field?.rooftopFunction ? "" : undefined}
        >
          {field?.label ?? placeholder}
          {field?.rooftopFunction && " capacity"}
        </span>
        <FieldChevron aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        className="attribute-menu"
        side={above ? "top" : "right"}
        align={above ? "start" : "end"}
        sideOffset={8}
        initialFocus={() => searchInput.current}
        finalFocus={finalFocus}
      >
        {fields.length === 0 || results?.length === 0 ? (
          <output className="attribute-search-empty">
            {fields.length === 0
              ? "No attributes available."
              : "No matching attributes."}
          </output>
        ) : (
          <Tree
            aria-label={treeLabel}
            controller={tree}
            items={results ?? groups}
            mode={selectsField ? "single" : "none"}
            activation="manual"
            value={selectsField ? (field?.value ?? null) : undefined}
            onValueChange={selectsField ? chooseField : undefined}
            onAction={(value) => {
              if (!selectsField) chooseField(value);
              else if (value === field?.value) changeOpen(false);
            }}
            expanded={expanded}
            onExpandedChange={setExpanded}
            expandOnPress
          >
            {results
              ? results.map(renderFieldItem)
              : groups.map((group) => {
                  const Icon = groupIcons[group.value];
                  return (
                    <TreeItem key={group.value} value={group.value}>
                      <TreeItemLabel>
                        <Icon aria-hidden="true" />
                        {group.label}
                        <TreeItemIndicator />
                      </TreeItemLabel>
                      <TreeGroup>
                        {group.children.map(renderFieldItem)}
                      </TreeGroup>
                    </TreeItem>
                  );
                })}
          </Tree>
        )}
        <Input
          ref={searchInput}
          aria-label="Search attributes"
          placeholder="Search attributes…"
          value={query}
          onValueChange={setQuery}
          onKeyDown={searchKeyDown}
        />
      </PopoverContent>
    </Popover>
  );
}
