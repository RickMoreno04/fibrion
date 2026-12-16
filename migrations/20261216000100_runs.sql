-- Only authenticated players have persistent runs. One run can be claimed once.
create table if not exists planet.run (
  id uuid primary key,
  player text not null check (left(player,2)='u:'),
  day text not null,
  round_number int not null check (round_number >= 0),
  results jsonb not null check (jsonb_array_length(results)=5),
  total int not null check (total between 0 and 400),
  finished_at timestamptz not null default now()
);
create index if not exists recent_runs on planet.run(player, day, finished_at desc);
-- Short-lived replay protection. No answer, player identifier or score.
create table if not exists planet.clock (
  digest text primary key, started bigint not null, used boolean not null default false
);
create index if not exists old_clocks on planet.clock(started);
revoke all on all tables in schema planet from public;
