import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { EventItem, EventSearchFilters } from "../types";
import { EventFilters } from "../components/EventFilters";
import { EventCard } from "../components/EventCard";
import { BookingModal } from "../components/BookingModal";
import { EventFormModal } from "../components/EventFormModal";
import { AddSeatsModal } from "../components/AddSeatsModal";

export function EventsDashboard() {
  const { isAdmin } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<EventSearchFilters>({});
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState("");

  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [seatEvent, setSeatEvent] = useState<EventItem | null>(null);

  const fetchEvents = async (activeFilters: EventSearchFilters = filters) => {
    setLoading(true);
    try {
      const hasFilter = Object.values(activeFilters).some((v) => Boolean(v));
      const data = hasFilter
        ? await api.searchEvents(activeFilters)
        : await api.getUpcomingEvents();
      setEvents(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    api
      .getUpcomingEvents()
      .then((data) => {
        if (active) setEvents(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const notify = (message: string) => {
    setBanner(message);
    setTimeout(() => setBanner(""), 4000);
  };

  const handleDelete = async (event: EventItem) => {
    if (!window.confirm(`Delete "${event.name}" (${event.eventCode})?`)) return;
    await api.deleteEvent(event.id);
    notify("Event deleted.");
    await fetchEvents();
  };

  return (
    <main className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Upcoming Events</h1>
          <p className="text-sm text-slate-500">
            Browse live concerts, conferences, sports, and theatre shows.
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Event</span>
          </button>
        )}
      </div>

      {banner && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {banner}
        </div>
      )}

      <EventFilters
        filters={filters}
        onChange={setFilters}
        onSearch={() => fetchEvents(filters)}
        onReset={() => {
          setFilters({});
          fetchEvents({});
        }}
      />

      {loading ? (
        <p className="text-center text-slate-500 py-12">Loading events...</p>
      ) : events.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
          <p className="text-slate-600 font-medium">No matching events found.</p>
          <p className="text-sm text-slate-400 mt-1">Try adjusting your search filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isAdmin={isAdmin}
              onBook={setBookingEvent}
              onEdit={setEditingEvent}
              onDelete={handleDelete}
              onAddSeats={setSeatEvent}
            />
          ))}
        </div>
      )}

      {bookingEvent && (
        <BookingModal
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onSuccess={() => {
            setBookingEvent(null);
            notify("Tickets booked successfully!");
            fetchEvents();
          }}
        />
      )}

      {(showCreateModal || editingEvent) && (
        <EventFormModal
          initialEvent={editingEvent}
          onClose={() => {
            setShowCreateModal(false);
            setEditingEvent(null);
          }}
          onSaved={() => {
            setShowCreateModal(false);
            setEditingEvent(null);
            notify(editingEvent ? "Event updated." : "Event created.");
            fetchEvents();
          }}
        />
      )}

      {seatEvent && (
        <AddSeatsModal
          event={seatEvent}
          onClose={() => setSeatEvent(null)}
          onSuccess={() => {
            setSeatEvent(null);
            notify("Seats added to event.");
            fetchEvents();
          }}
        />
      )}
    </main>
  );
}