"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { Kbd } from "./email-viewer";
import { useMail } from "./store";

type Filters = {
  from: string;
  to: string;
  subject: string;
  hasAttachment: boolean;
  unreadOnly: boolean;
  newerThan: string; // e.g. "7d"
  olderThan: string;
};

const EMPTY_FILTERS: Filters = {
  from: "",
  to: "",
  subject: "",
  hasAttachment: false,
  unreadOnly: false,
  newerThan: "",
  olderThan: "",
};

const dateOptions = [
  { value: "", label: "Any time" },
  { value: "1d", label: "1 day" },
  { value: "3d", label: "3 days" },
  { value: "7d", label: "1 week" },
  { value: "30d", label: "1 month" },
  { value: "365d", label: "1 year" },
];

/** Quotes a value for a Gmail operator when it contains spaces. */
function quoted(value: string) {
  return /\s/.test(value) ? `"${value.replace(/"/g, "")}"` : value;
}

function buildQuery(text: string, filters: Filters) {
  const parts = [
    text.trim(),
    filters.from && `from:${quoted(filters.from.trim())}`,
    filters.to && `to:${quoted(filters.to.trim())}`,
    filters.subject && `subject:${quoted(filters.subject.trim())}`,
    filters.hasAttachment && "has:attachment",
    filters.unreadOnly && "is:unread",
    filters.newerThan && `newer_than:${filters.newerThan}`,
    filters.olderThan && `older_than:${filters.olderThan}`,
  ].filter(Boolean);
  return parts.join(" ");
}

/**
 * Search input + visual filter builder. Users never need to know Gmail
 * syntax: chips compile to operators (from:, has:attachment, newer_than:…)
 * behind the scenes, but typed operators in the text box pass through too.
 */
export function SearchBar() {
  const { search, setSearch, searchInputRef } = useMail();
  const [text, setText] = useState("");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [panelOpen, setPanelOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // Debounce free text; apply structured filters immediately.
  useEffect(() => {
    const handle = setTimeout(() => setSearch(buildQuery(text, filters)), 250);
    return () => clearTimeout(handle);
  }, [text, filters, setSearch]);

  // Palette-initiated searches arrive through the store.
  useEffect(() => {
    if (search && search !== buildQuery(text, filters)) {
      setText(search);
      setFilters(EMPTY_FILTERS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    if (!panelOpen) return;
    function onClick(e: MouseEvent) {
      if (!panelRef.current?.contains(e.target as Node)) setPanelOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [panelOpen]);

  const chips = useMemo(() => {
    const list: Array<{ key: keyof Filters; label: string }> = [];
    if (filters.from) list.push({ key: "from", label: `From: ${filters.from}` });
    if (filters.to) list.push({ key: "to", label: `To: ${filters.to}` });
    if (filters.subject)
      list.push({ key: "subject", label: `Subject: ${filters.subject}` });
    if (filters.hasAttachment)
      list.push({ key: "hasAttachment", label: "Has attachment" });
    if (filters.unreadOnly) list.push({ key: "unreadOnly", label: "Unread" });
    if (filters.newerThan)
      list.push({
        key: "newerThan",
        label: `Last ${dateOptions.find((d) => d.value === filters.newerThan)?.label}`,
      });
    if (filters.olderThan)
      list.push({
        key: "olderThan",
        label: `Older than ${dateOptions.find((d) => d.value === filters.olderThan)?.label}`,
      });
    return list;
  }, [filters]);

  function clearFilter(key: keyof Filters) {
    setFilters((f) => ({
      ...f,
      [key]: typeof f[key] === "boolean" ? false : "",
    }));
  }

  const active = Boolean(text || chips.length > 0);

  return (
    <div className="relative min-w-0 flex-1" ref={panelRef}>
      <div className="flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 transition duration-150 focus-within:border-accent">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-ink-faint" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>

        {chips.map((chip) => (
          <span
            key={chip.key}
            className="flex shrink-0 items-center gap-1 rounded-md border border-accent/25 bg-accent-tint px-1.5 py-0.5 text-xs text-accent"
          >
            {chip.label}
            <button
              type="button"
              aria-label={`Remove filter ${chip.label}`}
              onClick={() => clearFilter(chip.key)}
              className="hover:text-ink-deep"
            >
              <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </span>
        ))}

        <input
          ref={searchInputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setText("");
              setFilters(EMPTY_FILTERS);
              (e.target as HTMLInputElement).blur();
            }
            e.stopPropagation();
          }}
          placeholder={chips.length > 0 ? "" : "Search mail…"}
          className="min-w-20 flex-1 bg-transparent py-1.5 text-sm text-ink placeholder-ink-faint outline-none"
        />

        {active && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setText("");
              setFilters(EMPTY_FILTERS);
            }}
            className="shrink-0 text-ink-faint hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )}
        {!active && <Kbd>/</Kbd>}

        <button
          type="button"
          aria-label="Search filters"
          aria-expanded={panelOpen}
          onClick={() => setPanelOpen((v) => !v)}
          className={`shrink-0 rounded p-1 transition duration-100 ${
            panelOpen || chips.length > 0
              ? "text-accent"
              : "text-ink-faint hover:text-ink"
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />
          </svg>
        </button>
      </div>

      {panelOpen && (
        <div className="absolute top-full right-0 z-30 mt-1.5 w-80 rounded-xl border border-line bg-surface p-4 shadow-[0_8px_32px_rgba(33,30,25,0.16)]">
          <p className="mb-3 text-xs font-semibold tracking-wide text-ink-faint uppercase">
            Filter mail
          </p>
          <div className="space-y-2.5">
            <FilterInput
              label="From"
              value={filters.from}
              onChange={(from) => setFilters((f) => ({ ...f, from }))}
            />
            <FilterInput
              label="To"
              value={filters.to}
              onChange={(to) => setFilters((f) => ({ ...f, to }))}
            />
            <FilterInput
              label="Subject"
              value={filters.subject}
              onChange={(subject) => setFilters((f) => ({ ...f, subject }))}
            />
            <div className="flex gap-2.5">
              <FilterSelect
                label="Within"
                value={filters.newerThan}
                onChange={(newerThan) =>
                  setFilters((f) => ({ ...f, newerThan }))
                }
              />
              <FilterSelect
                label="Older than"
                value={filters.olderThan}
                onChange={(olderThan) =>
                  setFilters((f) => ({ ...f, olderThan }))
                }
              />
            </div>
            <div className="flex gap-4 pt-1">
              <FilterCheckbox
                label="Has attachment"
                checked={filters.hasAttachment}
                onChange={(hasAttachment) =>
                  setFilters((f) => ({ ...f, hasAttachment }))
                }
              />
              <FilterCheckbox
                label="Unread only"
                checked={filters.unreadOnly}
                onChange={(unreadOnly) =>
                  setFilters((f) => ({ ...f, unreadOnly }))
                }
              />
            </div>
          </div>
          <div className="mt-4 flex justify-between border-t border-line pt-3">
            <button
              type="button"
              onClick={() => setFilters(EMPTY_FILTERS)}
              className="text-xs text-ink-faint transition duration-100 hover:text-ink"
            >
              Clear filters
            </button>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-paper transition duration-150 hover:bg-accent-deep"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-ink-soft">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.stopPropagation()}
        className="w-full rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm text-ink outline-none focus:border-accent"
      />
    </label>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block flex-1">
      <span className="mb-1 block text-xs text-ink-soft">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-line bg-paper px-2 py-1.5 text-sm text-ink outline-none focus:border-accent"
      >
        {dateOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function FilterCheckbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-1.5 text-sm text-ink-soft">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-3.5 w-3.5 accent-accent"
      />
      {label}
    </label>
  );
}
