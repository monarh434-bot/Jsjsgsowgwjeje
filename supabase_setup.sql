create table if not exists public.room_messages (
  id bigint generated always as identity primary key,
  room_id text not null,
  sender_name text not null,
  cipher_text text not null,
  iv text not null,
  salt text not null,
  created_at timestamptz not null default now(),
  reply_to_id bigint null,
  reply_preview text null,
  client_id text null,
  message_type text not null default 'text'
);

alter table public.room_messages enable row level security;

drop policy if exists "public read room_messages" on public.room_messages;
create policy "public read room_messages"
on public.room_messages for select
to public
using (true);

drop policy if exists "public insert room_messages" on public.room_messages;
create policy "public insert room_messages"
on public.room_messages for insert
to public
with check (true);

drop policy if exists "public update room_messages" on public.room_messages;
create policy "public update room_messages"
on public.room_messages for update
to public
using (true)
with check (true);

create index if not exists room_messages_room_id_created_at_idx
on public.room_messages (room_id, created_at);

alter publication supabase_realtime add table public.room_messages;
