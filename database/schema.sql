-- Cadence: Scheduling & SMS Reminder App
-- PostgreSQL Schema

-- Extensions
create extension if not exists "pgcrypto";

-- Clients (bulk-importable via CSV)
create table clients (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  phone         text not null,          -- E.164 for SMS
  email         text,
  notes         text,
  created_at    timestamptz default now()
);

-- Services (duration presets)
create table services (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  duration_min  int not null
);

-- Appointments (the booking; may be recurring)
create table appointments (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid references clients(id) on delete cascade,
  service_id     uuid references services(id),
  title          text,
  start_ts       timestamptz not null,     -- first occurrence start
  duration_min   int not null,
  recurrence     text default 'none',      -- none | weekly | fortnightly | monthly
  recurrence_count int,                     -- number of occurrences (null = uses until_date)
  until_date     date,
  rrule          text,                      -- optional iCal RRULE mirror
  gcal_event_id  text,                      -- Google event id (series master)
  note           text,
  updated_at     timestamptz default now(),
  updated_source text default 'app'         -- 'app' | 'google' (echo-loop guard)
);

-- Occurrences (expanded instances of recurring appts)
create table occurrences (
  id             uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id) on delete cascade,
  occurrence_ts  timestamptz not null,      -- this instance's start
  status         text default 'scheduled',  -- scheduled | completed | cancelled
  gcal_event_id  text,                       -- instance id if split from series
  unique (appointment_id, occurrence_ts)
);

-- Reminder rules per appointment (offsets)
create table reminder_rules (
  id             uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id) on delete cascade,
  offset_min     int not null,              -- minutes before start (e.g. 1440, 120, 10)
  channel        text default 'sms'
);

-- Scheduled reminder jobs (one per occurrence per rule)
create table reminders (
  id             uuid primary key default gen_random_uuid(),
  occurrence_id  uuid references occurrences(id) on delete cascade,
  rule_id        uuid references reminder_rules(id) on delete cascade,
  send_at        timestamptz not null,
  status         text default 'pending',    -- pending | sent | failed | cancelled
  sent_at        timestamptz,
  ghl_message_id text,
  error          text,
  retry_count    int default 0
);

-- Settings (key-value store for tokens, sync state)
create table settings (
  key   text primary key,
  value text not null,
  updated_at timestamptz default now()
);

-- Sync log (debug + echo-loop prevention)
create table sync_log (
  id             uuid primary key default gen_random_uuid(),
  direction      text,                       -- app->gcal | gcal->app
  entity         text,
  entity_id      uuid,
  gcal_event_id  text,
  at             timestamptz default now()
);

-- Indexes
create index idx_appointments_start on appointments(start_ts);
create index idx_appointments_client on appointments(client_id);
create index idx_occurrences_appt on occurrences(appointment_id);
create index idx_occurrences_ts on occurrences(occurrence_ts);
create index idx_reminders_send_at on reminders(send_at) where status = 'pending';
create index idx_reminders_occurrence on reminders(occurrence_id);
create index idx_clients_phone on clients(phone);
create index idx_sync_log_at on sync_log(at);

-- Seed services
insert into services (name, duration_min) values
  ('Consultation', 30),
  ('Facial Treatment', 60),
  ('Chemical Peel', 45),
  ('Microneedling', 60),
  ('Laser Hair Removal - Small', 30),
  ('Laser Hair Removal - Large', 60),
  ('Botox', 30),
  ('Dermal Fillers', 45),
  ('PRP Therapy', 60),
  ('HydraFacial', 45);
