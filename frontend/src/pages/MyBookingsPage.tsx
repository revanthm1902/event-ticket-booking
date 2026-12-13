import { useEffect, useState } from "react";
import { Calendar, MapPin, Ticket } from "lucide-react";
import { api } from "../api/client";
import { BookingItem } from "../types";

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const refreshBookings = async () => {
    setLoading(true);
    try {
      const data = await api.getMyBookings();
      setBookings(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load bookings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    api
      .getMyBookings()
      .then((data) => {
        if (active) setBookings(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load bookings");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleCancel = async (bookingId: string) => {
    if (!window.confirm("Cancel this booking and release your seats?")) return;
    setError("");
    setCancellingId(bookingId);
    try {
      await api.cancelBooking(bookingId);
      await refreshBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancellation failed");
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
        <p className="text-sm text-slate-500">
          View your ticket reservations and manage cancellations.
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-center text-slate-500 py-12">Loading your bookings...</p>
      ) : bookings.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
          <Ticket className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-slate-600 font-medium">You haven&apos;t booked any tickets yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const eventStarted = new Date(booking.event.dateTime) <= new Date();
            const canCancel = booking.status === "CONFIRMED" && !eventStarted;

            return (
              <div
                key={booking.id}
                className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        booking.status === "CONFIRMED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      {booking.event.eventCode}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">{booking.event.name}</h3>

                  <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-slate-400" />
                      {booking.event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      {new Date(booking.event.dateTime).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400">
                    Booked on {new Date(booking.bookedAt).toLocaleString("en-IN")}
                  </p>
                </div>

                <div className="flex sm:flex-col items-end justify-between gap-3 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                  <div className="text-right">
                    <span className="text-xs text-slate-500 block">
                      {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
                    </span>
                    <span className="text-lg font-bold text-slate-900">
                      ₹{booking.totalPrice.toLocaleString("en-IN")}
                    </span>
                  </div>

                  {canCancel && (
                    <button
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="px-3.5 py-1.5 rounded-lg border border-rose-300 text-rose-600 text-sm font-medium hover:bg-rose-50 disabled:opacity-50 transition"
                    >
                      {cancellingId === booking.id ? "Cancelling..." : "Cancel Booking"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}