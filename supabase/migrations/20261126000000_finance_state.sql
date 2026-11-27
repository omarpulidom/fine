-- One current snapshot per authenticated owner. The publishable key grants no
-- direct access to another user's data; RLS applies to every operation.
create table public.finance_state (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.finance_state enable row level security;

create policy "Owner can read finance state"
  on public.finance_state for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Owner can insert finance state"
  on public.finance_state for insert to authenticated
  with check ((select auth.uid()) = owner_id and revision = 1);

create policy "Owner can update finance state"
  on public.finance_state for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

grant select, insert, update on public.finance_state to authenticated;
revoke all on public.finance_state from anon;

create function public.save_finance_state(
  expected_revision bigint,
  next_payload jsonb
) returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare new_revision bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if jsonb_typeof(next_payload) <> 'object'
     or not (next_payload ? 'ledger' and next_payload ? 'scheduledMovements' and next_payload ? 'skippedOccurrences') then
    raise exception 'Invalid finance snapshot';
  end if;

  if expected_revision = 0 then
    insert into public.finance_state (owner_id, revision, payload)
      values (auth.uid(), 1, next_payload)
      on conflict (owner_id) do nothing
      returning revision into new_revision;
  else
    update public.finance_state
      set payload = next_payload,
          revision = revision + 1,
          updated_at = now()
      where owner_id = auth.uid() and revision = expected_revision
      returning revision into new_revision;
  end if;

  return coalesce(new_revision, 0);
end;
$$;

grant execute on function public.save_finance_state(bigint, jsonb) to authenticated;
revoke execute on function public.save_finance_state(bigint, jsonb) from anon;
