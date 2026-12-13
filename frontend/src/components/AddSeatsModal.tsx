import { useState, FormEvent } from "react";
import { X } from "lucide-react";
import { EventItem } from "../types";
import { api } from "../api/client";

interface Props {
  event: EventItem;
  onClose: () => void;
  onSuccess: () => void;
}

export function AddSeatsModal({ event, onClose, onSuccess }: Props) {
  const [seats, setSeats] = useState(25);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api.addSeats(event.id, seats);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add seats");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold text-slate-900">Add Seats</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-slate-600 mb-4">
          Current capacity for <span className="font-semibold">{event.name}</span>:{" "}
          {event.seatsAvailable} seats
        </p>

        {error && (
          <div className="mb-3 p-2.5 rounded-lg bg-rose-50 text-rose-700 text-sm border border-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Seats to Add</label>
            <input
              type="number"
              min={1}
              step={1}
              required
              value={seats}
              onChange={(e) => setSeats(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || seats < 1}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? "Adding..." : "Add Seats"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}