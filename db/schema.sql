-- Variant 5: Event Ticketing — PostgreSQL Schema
-- Tables: venues (parent), events (main), tickets (child / M:N link to buyers)

DROP TABLE IF EXISTS tickets, events, venues;

CREATE TABLE venues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  city text NOT NULL,
  address text,
  capacity integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT chk_venues_name_len CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  CONSTRAINT chk_venues_city_len CHECK (char_length(btrim(city)) BETWEEN 2 AND 80),
  CONSTRAINT chk_venues_capacity_range CHECK (capacity >= 1 AND capacity <= 100000)
);

CREATE UNIQUE INDEX idx_venues_city_name_unique
  ON venues (lower(btrim(city)), lower(btrim(name)));

CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE RESTRICT,
  title text NOT NULL,
  category text NOT NULL,
  starts_at timestamptz NOT NULL,
  price numeric(10, 2) NOT NULL,
  capacity integer NOT NULL,
  tickets_sold integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT chk_events_title_len CHECK (char_length(btrim(title)) BETWEEN 2 AND 120),
  CONSTRAINT chk_events_category CHECK (
    category IN ('concert', 'conference', 'theater', 'sports', 'workshop', 'festival')
  ),
  CONSTRAINT chk_events_price_range CHECK (price >= 0 AND price <= 10000000),
  CONSTRAINT chk_events_capacity_range CHECK (capacity >= 1 AND capacity <= 100000),
  CONSTRAINT chk_events_tickets_sold_range CHECK (tickets_sold >= 0 AND tickets_sold <= capacity),
  CONSTRAINT uq_events_venue_starts_at UNIQUE (venue_id, starts_at)
);

CREATE INDEX idx_events_venue_id ON events (venue_id);
CREATE INDEX idx_events_lower_title ON events (lower(title));
CREATE INDEX idx_events_category ON events (category);
CREATE INDEX idx_events_starts_at ON events (starts_at);

CREATE TABLE tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  buyer_email text NOT NULL,
  seat text NOT NULL,
  price_paid numeric(10, 2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT chk_tickets_buyer_email CHECK (position('@' IN btrim(buyer_email)) > 1),
  CONSTRAINT chk_tickets_seat_len CHECK (char_length(btrim(seat)) BETWEEN 1 AND 20),
  CONSTRAINT chk_tickets_price_paid_non_neg CHECK (price_paid >= 0),
  CONSTRAINT uq_tickets_event_seat UNIQUE (event_id, seat)
);

CREATE INDEX idx_tickets_event_id ON tickets (event_id);
