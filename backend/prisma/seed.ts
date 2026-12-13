import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const adminPassword = await bcrypt.hash("Admin@123", 10);
  const userPassword = await bcrypt.hash("User@123", 10);

  await prisma.user.upsert({
    where: { email: "admin@eventhub.com" },
    update: {},
    create: {
      name: "System Admin",
      email: "admin@eventhub.com",
      password: adminPassword,
      role: Role.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: "user@eventhub.com" },
    update: {},
    create: {
      name: "Demo User",
      email: "user@eventhub.com",
      password: userPassword,
      role: Role.USER,
    },
  });

  const sampleEvents = [
    {
      eventCode: "CON-2026",
      name: "Deccan Indie Music Festival",
      venue: "Gachibowli Outdoor Arena, Hyderabad",
      category: "concert",
      dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      ticketPrice: 1499,
      seatsAvailable: 120,
    },
    {
      eventCode: "CNF-2026",
      name: "Cloud & AI Systems Summit",
      venue: "HICC Novotel, Hyderabad",
      category: "conference",
      dateTime: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      ticketPrice: 999,
      seatsAvailable: 80,
    },
    {
      eventCode: "SPT-2026",
      name: "Premier Futsal Championship",
      venue: "GMC Balayogi Indoor Stadium",
      category: "sports",
      dateTime: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000),
      ticketPrice: 599,
      seatsAvailable: 200,
    },
  ];

  for (const event of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {},
      create: event,
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });