-- Variant 5: Event Ticketing — Seed Data
-- 10 venues, 10 events (matching data/events.json UUIDs), 10 tickets

INSERT INTO venues (id, name, city, address, capacity, created_at) VALUES
  ('11111111-1111-4111-8111-111111111101', 'Astana Opera', 'Astana', '1 Dinmukhamed Kunayev St', 1250, '2026-12-01T09:00:00.000Z'),
  ('11111111-1111-4111-8111-111111111102', 'Astana Hub Event Hall', 'Astana', '55/8 Mangilik El Ave, Pavilion C4.6', 180, '2026-12-01T09:05:00.000Z'),
  ('11111111-1111-4111-8111-111111111103', 'Abay Kazakh National Opera and Ballet Theatre', 'Almaty', '110 Kabanbay Batyr St', 790, '2026-12-01T09:10:00.000Z'),
  ('11111111-1111-4111-8111-111111111104', 'Astana Arena', 'Astana', '48 Turan Ave', 30000, '2026-12-01T09:15:00.000Z'),
  ('11111111-1111-4111-8111-111111111105', 'EXPO International Exhibition Center', 'Astana', '53/1 Mangilik El Ave', 120, '2026-12-01T09:20:00.000Z'),
  ('11111111-1111-4111-8111-111111111106', 'Palace of the Republic', 'Almaty', '56 Dostyk Ave', 2500, '2026-12-01T09:25:00.000Z'),
  ('11111111-1111-4111-8111-111111111107', 'Almaty Arena', 'Almaty', '7 Nurkent Microdistrict', 12000, '2026-12-01T09:30:00.000Z'),
  ('11111111-1111-4111-8111-111111111108', 'Qazaqstan Central Concert Hall', 'Astana', '10/1 Mangilik El Ave', 3500, '2026-12-01T09:35:00.000Z'),
  ('11111111-1111-4111-8111-111111111109', 'Barys Arena', 'Astana', '57 Turan Ave', 11500, '2026-12-01T09:40:00.000Z'),
  ('11111111-1111-4111-8111-111111111110', 'Turkestan Palace', 'Shymkent', 'Nursultan Nazarbayev Ave', 1800, '2026-12-01T09:45:00.000Z');

INSERT INTO events (id, venue_id, title, category, starts_at, price, capacity, tickets_sold, created_at, updated_at) VALUES
  ('a1f4c9d2-3b7e-4a81-9c52-1f0d8e4b7a01', '11111111-1111-4111-8111-111111111101', 'Astana Symphony Gala Night', 'concert', '2027-02-14T14:00:00.000Z', 12000.00, 1250, 3, '2026-12-01T10:00:00.000Z', '2026-12-01T10:00:00.000Z'),
  ('b2e5d8c3-4a6f-4b92-8d43-2e1c7f5a6b02', '11111111-1111-4111-8111-111111111102', 'Backend Engineering Meetup by Yerassyl Irangait (251743)', 'conference', '2027-02-26T09:30:00.000Z', 0.00, 180, 2, '2026-12-02T11:15:00.000Z', '2026-12-02T11:15:00.000Z'),
  ('c3d6e7b4-5f8a-4c03-9e34-3d2b6a4c5c03', '11111111-1111-4111-8111-111111111103', 'Abay Ballet: Swan Lake', 'theater', '2027-03-08T13:00:00.000Z', 9500.00, 790, 1, '2026-12-03T09:30:00.000Z', '2026-12-03T09:30:00.000Z'),
  ('d4c7f6a5-6e9b-4d14-8f25-4c3a5b3d4d04', '11111111-1111-4111-8111-111111111104', 'Kazakhstan Premier League: Astana vs Kairat', 'sports', '2027-04-12T12:00:00.000Z', 4500.00, 30000, 2, '2026-12-04T14:20:00.000Z', '2026-12-04T14:20:00.000Z'),
  ('e5b8a5f6-7d0c-4e25-9a16-5b494c2e3e05', '11111111-1111-4111-8111-111111111105', 'Node.js and Express 5 Hands-On Workshop', 'workshop', '2027-04-24T05:00:00.000Z', 7500.00, 120, 1, '2026-12-05T08:45:00.000Z', '2026-12-05T08:45:00.000Z'),
  ('f6a9b4e7-8c1d-4f36-8b07-6a583d1f2f06', '11111111-1111-4111-8111-111111111106', 'Nauryz Spring Music Festival', 'festival', '2027-03-21T11:00:00.000Z', 8000.00, 2500, 1, '2026-12-06T12:00:00.000Z', '2026-12-06T12:00:00.000Z'),
  ('1790c3d8-9b2e-4a47-9c98-79672e0a1a07', '11111111-1111-4111-8111-111111111107', 'Nomad Rock Live in Almaty', 'concert', '2027-05-15T14:30:00.000Z', 18000.00, 12000, 0, '2026-12-07T15:10:00.000Z', '2026-12-07T15:10:00.000Z'),
  ('2881d2c9-0a3f-4b58-8d89-88761f9b0b08', '11111111-1111-4111-8111-111111111108', 'Central Asia Tech Summit 2027', 'conference', '2027-06-10T04:30:00.000Z', 25000.00, 3500, 0, '2026-12-08T10:30:00.000Z', '2026-12-08T10:30:00.000Z'),
  ('3972e1ba-1940-4c69-9e7a-97850a8c9c09', '11111111-1111-4111-8111-111111111109', 'Barys Ice Hockey Open Cup', 'sports', '2027-07-04T13:00:00.000Z', 6000.00, 11500, 0, '2026-12-09T13:00:00.000Z', '2026-12-09T13:00:00.000Z'),
  ('4a63f0cb-2851-4d7a-8f6b-a6949b7d8d10', '11111111-1111-4111-8111-111111111110', 'Steppe Echoes Jazz & Food Festival', 'festival', '2027-08-21T12:30:00.000Z', 5500.00, 1800, 0, '2026-12-10T10:00:00.000Z', '2026-12-10T10:00:00.000Z');

INSERT INTO tickets (id, event_id, buyer_email, seat, price_paid, created_at) VALUES
  ('33333333-3333-4333-8333-333333333301', 'a1f4c9d2-3b7e-4a81-9c52-1f0d8e4b7a01', 'yerassyl.irangait@example.com', 'A-12', 9600.00, '2026-12-11T10:00:00.000Z'),
  ('33333333-3333-4333-8333-333333333302', 'a1f4c9d2-3b7e-4a81-9c52-1f0d8e4b7a01', 'aida.nurlan@example.com', 'A-13', 12000.00, '2026-12-11T11:20:00.000Z'),
  ('33333333-3333-4333-8333-333333333303', 'a1f4c9d2-3b7e-4a81-9c52-1f0d8e4b7a01', 'timur.bek@example.com', 'B-04', 10200.00, '2026-12-12T08:15:00.000Z'),
  ('33333333-3333-4333-8333-333333333304', 'b2e5d8c3-4a6f-4b92-8d43-2e1c7f5a6b02', 'aida.nurlan@example.com', 'R1-01', 0.00, '2026-12-12T14:00:00.000Z'),
  ('33333333-3333-4333-8333-333333333305', 'b2e5d8c3-4a6f-4b92-8d43-2e1c7f5a6b02', 'daniyar.k@example.com', 'R1-02', 0.00, '2026-12-13T09:40:00.000Z'),
  ('33333333-3333-4333-8333-333333333306', 'c3d6e7b4-5f8a-4c03-9e34-3d2b6a4c5c03', 'madina.s@example.com', 'P-07', 9500.00, '2026-12-14T16:10:00.000Z'),
  ('33333333-3333-4333-8333-333333333307', 'd4c7f6a5-6e9b-4d14-8f25-4c3a5b3d4d04', 'yerassyl.irangait@example.com', 'W-101', 3600.00, '2026-12-15T12:30:00.000Z'),
  ('33333333-3333-4333-8333-333333333308', 'd4c7f6a5-6e9b-4d14-8f25-4c3a5b3d4d04', 'nurlan.t@example.com', 'W-102', 4500.00, '2026-12-15T13:05:00.000Z'),
  ('33333333-3333-4333-8333-333333333309', 'e5b8a5f6-7d0c-4e25-9a16-5b494c2e3e05', 'alina.m@example.com', 'S-05', 6000.00, '2026-12-16T10:25:00.000Z'),
  ('33333333-3333-4333-8333-333333333310', 'f6a9b4e7-8c1d-4f36-8b07-6a583d1f2f06', 'bekzat.o@example.com', 'GA-14', 8000.00, '2026-12-17T15:50:00.000Z');
