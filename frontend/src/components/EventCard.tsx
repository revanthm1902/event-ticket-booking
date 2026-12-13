import { Calendar, MapPin, Users, Pencil, Trash2, PlusCircle } from "lucide-react";
import { EventItem } from "../types";

interface Props {
  event: EventItem;
  isAdmin: boolean;
  onBook: (event: EventItem) => void;
  onEdit: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
  onAddSeats: (event: EventItem) => void;
}

export function EventCard({ event, isAdmin, onBook, onEdit, onDelete, onAddSeats }: Props) {
  const hasStarted = new Date(event.dateTime) <= new Date();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = hasStarted || isSoldOut;

  const formattedDate = new Date(event.dateTime).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between shadow-xs hover:shadow-md transition">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wide bg-indigo-50 text-indigo-700">
            {event.category}
          </span>
          <span className="text-xs font-mono text-slate-400">{event.eventCode}</span>
        </div>

        <h3 className="text-lg font-bold text-slate-900 mb-2">{event.name}</h3>

        <div className="space-y-1.5 text-sm text-slate-600 mb-4">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            <span>{formattedDate}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              {isSoldOut ? (
                <span className="text-rose-600 font-medium">Sold out</span>
              ) : (
                `${event.seatsAvailable} seats available`
              )}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="text-xs text-slate-500 block">Price per ticket</span>
            <span className="text-lg font-bold text-slate-900">
              ₹{event.ticketPrice.toLocaleString("en-IN")}
            </span>
          </div>

          <button
            disabled={isDisabled}
            onClick={() => onBook(event)}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition"
          >
            {hasStarted ? "Event Started" : isSoldOut ? "Sold Out" : "Book"}
          </button>
        </div>

        {isAdmin && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-1 text-xs">
            <button
              onClick={() => onAddSeats(event)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-emerald-700 hover:bg-emerald-50 font-medium"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Add Seats</span>
            </button>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onEdit(event)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-slate-700 hover:bg-slate-100 font-medium"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                onClick={() => onDelete(event)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-rose-600 hover:bg-rose-50 font-medium"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}