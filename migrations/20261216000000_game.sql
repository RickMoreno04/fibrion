-- Private schema. There are no PostgREST grants to the browser.
create schema if not exists planet;
revoke all on schema planet from public;
create table if not exists planet.player (
  key text primary key, city text, streak int not null default 0,
  best int not null default 0, last_day text
);
create table if not exists planet.player_day (
  player text not null, day text not null, results jsonb not null default '[]',
  total int not null default 0, completed boolean not null default false,
  signed boolean not null, primary key(player,day)
);
create index if not exists daily_ranking on planet.player_day(day,total desc,player) where signed and completed;
create table if not exists planet.submission (
  player text not null, day text not null, prompt text not null, started bigint not null,
  canonical text, tier smallint, city text, created_at timestamptz,
  primary key(player,day,prompt)
);
create table if not exists planet.answer_count (
  prompt text not null, answer text not null, n int not null, primary key(prompt,answer)
);
create table if not exists planet.prompt_total (prompt text primary key,n int not null);
create table if not exists planet.unmatched (
  prompt text not null, normalized text not null, n int not null, primary key(prompt,normalized)
);
create table if not exists planet.daily_count(day text primary key,n int not null);
create table if not exists planet.recent_ping (
  slot int primary key, day text not null, n int not null,
  city text not null, region text not null, ms int not null, tier smallint not null, at timestamptz default now()
);
create table if not exists planet.limiter (bucket text primary key, hits jsonb not null, expires bigint not null);
create index if not exists expired_limits on planet.limiter(expires);
create table if not exists planet.claims(guest text not null,day text not null,primary key(guest,day));
create table if not exists planet.sessions(digest text primary key, player text not null, expires bigint not null);
create index if not exists expired_sessions on planet.sessions(expires);
