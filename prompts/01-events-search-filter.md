### User
how do i build a clean dynamic search filter in prisma for GET /api/events/search? i need optional filters for name, venue, category, date range (startDate, endDate), and price range (minPrice, maxPrice) without writing messy nested ifs, and also make sure express doesn't confuse /search with /:id

### Gemini
Build a small `buildSearchFilter(query: SearchEventQuery): Prisma.EventWhereInput` helper inside `EventService` that conditionally attaches each filter property only when present:

```ts
private buildSearchFilter(query: SearchEventQuery): Prisma.EventWhereInput {
  const where: Prisma.EventWhereInput = {};

  if (query.name) {
    where.name = { contains: query.name, mode: "insensitive" };
  }
  if (query.venue) {
    where.venue = { contains: query.venue, mode: "insensitive" };
  }
  if (query.category) {
    where.category = { equals: query.category.toLowerCase(), mode: "insensitive" };
  }
  if (query.startDate || query.endDate) {
    where.dateTime = {
      ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
      ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
    };
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.ticketPrice = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
    };
  }

  return where;
}