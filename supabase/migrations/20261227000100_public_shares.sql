-- Only the Summit server may resolve a bearer link. One snapshot per item.
create table summit.public_shares (
  owner text not null,
  target text not null,
  token uuid not null unique,
  snapshot text not null check (octet_length(snapshot) <= 3000000),
  primary key (owner, target)
);
revoke all on summit.public_shares from public;

-- A soft delete (including a folder deletion) must invalidate the link even
-- if the owner subsequently restores the item from the trash.
create function summit.revoke_deleted_share() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from summit.public_shares where owner = new.owner and target = new.entry_key;
  return new;
end
$$;
create trigger revoke_deleted_share after insert or update of data on summit.workspace_entries
  for each row when (new.data is null) execute function summit.revoke_deleted_share();
