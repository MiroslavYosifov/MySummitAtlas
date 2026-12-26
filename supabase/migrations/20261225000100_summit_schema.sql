create schema summit;
revoke all on schema summit from public;

create table summit.plans (
  owner text primary key,
  revision integer not null,
  data text not null,
  updated bigint not null
);

create table summit.workspace_entries (
  owner text not null,
  entry_key text not null,
  version integer not null,
  data text,
  updated bigint not null,
  primary key (owner, entry_key)
);

create table summit.lab_canvases (
  owner text not null,
  card text not null,
  canvas text not null,
  title text not null,
  revision integer not null,
  data text not null,
  updated bigint not null,
  primary key (owner, card, canvas)
);

create table summit.lab_usage (
  owner text not null,
  month text not null,
  request text not null,
  started bigint not null,
  state text not null,
  cost integer not null,
  primary key (owner, month, request)
);

create table summit.workspace_recovery (
  owner text not null,
  id text not null,
  ref text not null,
  kind text not null,
  title text not null,
  created bigint not null,
  data text not null,
  primary key (owner, id)
);

create index workspace_recovery_by_ref on summit.workspace_recovery (owner, ref, kind, created desc);
