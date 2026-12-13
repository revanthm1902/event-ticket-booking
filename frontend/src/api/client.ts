import { BookingItem, EventItem, EventSearchFilters, User } from "../types";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem("token");
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data as T;
}

export const api = {
  register: (body: { name: string; email: string; password: string }) =>
    request<{ user: User; token: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    request<{ user: User; token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getUpcomingEvents: () => request<EventItem[]>("/events"),

  searchEvents: (filters: EventSearchFilters) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== "") {
        params.append(key, value);
      }
    });
    const query = params.toString();
    return request<EventItem[]>(query ? `/events/search?${query}` : "/events");
  },

  createEvent: (body: Omit<EventItem, "id">) =>
    request<EventItem>("/events", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateEvent: (id: string, body: Partial<Omit<EventItem, "id">>) =>
    request<EventItem>(`/events/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  deleteEvent: (id: string) =>
    request<void>(`/events/${id}`, {
      method: "DELETE",
    }),

  addSeats: (id: string, seats: number) =>
    request<EventItem>(`/events/${id}/add-seats`, {
      method: "POST",
      body: JSON.stringify({ seats }),
    }),

  bookTickets: (eventId: string, tickets: number) =>
    request<BookingItem>(`/events/${eventId}/book`, {
      method: "POST",
      body: JSON.stringify({ tickets }),
    }),

  getMyBookings: () => request<BookingItem[]>("/bookings/me"),

  cancelBooking: (bookingId: string) =>
    request<BookingItem>(`/bookings/${bookingId}/cancel`, {
      method: "POST",
    }),
};