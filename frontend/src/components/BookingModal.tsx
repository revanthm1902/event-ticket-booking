import { useState, FormEvent } from "react";
import { X } from "lucide-react";
import { EventItem } from "../types";
import { api } from "../api/client";

interface Props {
  event: EventItem;
  onClose: () => void;
  onSuccess: () => void;
}

export function BookingModal({ event, onClose, onSuccess }: Props) {
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await api.bookTickets(event.id, tickets);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">Book Tickets</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm font-medium text-slate-800">{event.name}</p>
        <p className="text-xs text-slate-500 mb-4">
          {event.venue} • {event.seatsAvailable} seats remaining
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 text-rose-700 text-sm border border-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Number of Tickets
            </label>
            <input
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              required
              value={tickets}
              onChange={(e) => setTickets(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="p-3 rounded-lg bg-slate-50 flex items-center justify-between text-sm">
            <span className="text-slate-600">Total Amount</span>
            <span className="font-bold text-slate-900 text-base">
              ₹{(event.ticketPrice * Math.max(0, tickets)).toLocaleString("en-IN")}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || tickets < 1 || tickets > event.seatsAvailable}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? "Confirming..." : "Confirm Booking"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}