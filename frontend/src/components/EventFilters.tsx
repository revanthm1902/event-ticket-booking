import { Search, RotateCcw } from "lucide-react";
import { EventSearchFilters } from "../types";

interface Props {
  filters: EventSearchFilters;
  onChange: (next: EventSearchFilters) => void;
  onSearch: () => void;
  onReset: () => void;
}

export function EventFilters({ filters, onChange, onSearch, onReset }: Props) {
  const update = (key: keyof EventSearchFilters, value: string) => {
    onChange({ ...filters, [key]: value });
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 mb-6 shadow-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input
          type="text"
          placeholder="Search event name..."
          value={filters.name || ""}
          onChange={(e) => update("name", e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />

        <input
          type="text"
          placeholder="Filter by venue..."
          value={filters.venue || ""}
          onChange={(e) => update("venue", e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />

        <select
          value={filters.category || ""}
          onChange={(e) => update("category", e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All Categories</option>
          <option value="concert">Concert</option>
          <option value="conference">Conference</option>
          <option value="sports">Sports</option>
          <option value="theatre">Theatre</option>
        </select>

        <div className="flex gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min ₹"
            value={filters.minPrice || ""}
            onChange={(e) => update("minPrice", e.target.value)}
            className="w-1/2 px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <input
            type="number"
            min={0}
            placeholder="Max ₹"
            value={filters.maxPrice || ""}
            onChange={(e) => update("maxPrice", e.target.value)}
            className="w-1/2 px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <span>Date range:</span>
          <input
            type="date"
            value={filters.startDate ? filters.startDate.slice(0, 10) : ""}
            onChange={(e) =>
              update("startDate", e.target.value ? new Date(e.target.value).toISOString() : "")
            }
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
          />
          <span>to</span>
          <input
            type="date"
            value={filters.endDate ? filters.endDate.slice(0, 10) : ""}
            onChange={(e) =>
              update(
                "endDate",
                e.target.value ? new Date(`${e.target.value}T23:59:59.999Z`).toISOString() : ""
              )
            }
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onSearch}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search</span>
          </button>
        </div>
      </div>
    </div>
  );
}