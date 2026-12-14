-- Mentorados: pessoas que o palestrante acompanha pelo nome, com conta e consentimento.
-- O participante avulso continua sem conta. O vínculo nasce de um convite do palestrante (link com token) e só vale
-- depois que a pessoa, logada, aceita (maior de 18, texto versionado). Encerrar o vínculo, por qualquer lado,
-- desliga as participações da pessoa nas sessões daquele palestrante: ele deixa de ver os dados pelo nome na hora.

-- -----------------------------------------------------------------------------
-- mentorships
-- -----------------------------------------------------------------------------

create table public.mentorships (
  id               uuid primary key default gen_random_uuid(),
  speaker_id       uuid not null references public.profiles (id) on delete cascade,
  mentee_id        uuid references public.profiles (id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 120),
  email            text check (char_length(email) <= 254),
  group_name       text check (char_length(group_name) between 1 and 60),
  status           text not null default 'invited' check (status in ('invited', 'active', 'ended')),
  -- Segredo do link de convite (null depois do aceite ou do fim: o link deixa de valer).
  invite_token     text unique check (invite_token ~ '^[A-Za-z0-9_-]{20,64}$'),
  consent_version  text check (char_length(consent_version) <= 40),
  consented_at     timestamptz,
  age_confirmed    boolean not null default false,
  ended_at         timestamptz,
  ended_by         text check (ended_by in ('speaker', 'mentee')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint mentorships_active_has_mentee check (status <> 'active' or (mentee_id is not null and consented_at is not null and age_confirmed))
);

create index mentorships_speaker_idx on public.mentorships (speaker_id, status, created_at desc);
create index mentorships_mentee_idx on public.mentorships (mentee_id, status) where mentee_id is not null;
-- Um vínculo ativo por par palestrante/mentorado.
create unique index mentorships_active_pair_uidx on public.mentorships (speaker_id, mentee_id) where status = 'active';

create trigger mentorships_set_updated_at
  before update on public.mentorships
  for each row execute function public.set_updated_at();

alter table public.mentorships enable row level security;

create policy "mentorships: speaker or mentee select" on public.mentorships
  for select to authenticated
  using (speaker_id = (select auth.uid()) or mentee_id = (select auth.uid()));
create policy "mentorships: speaker insert" on public.mentorships
  for insert to authenticated
  with check (speaker_id = (select auth.uid()) and status = 'invited' and mentee_id is null);
create policy "mentorships: speaker update" on public.mentorships
  for update to authenticated
  using (speaker_id = (select auth.uid()))
  with check (speaker_id = (select auth.uid()));
create policy "mentorships: speaker delete" on public.mentorships
  for delete to authenticated
  using (speaker_id = (select auth.uid()));

-- O palestrante só escreve os dados de cadastro; situação, token e consentimento mudam pelas funções abaixo.
revoke insert, update on public.mentorships from authenticated, anon;
grant insert (speaker_id, name, email, group_name, invite_token) on public.mentorships to authenticated;
grant update (name, email, group_name) on public.mentorships to authenticated;

-- -----------------------------------------------------------------------------
-- participants.user_id: participação ligada à conta do mentorado (gravada só pelo servidor)
-- -----------------------------------------------------------------------------

alter table public.participants
  add column user_id uuid references public.profiles (id) on delete set null;

create index participants_user_idx on public.participants (user_id) where user_id is not null;
-- Uma participação por pessoa (com conta) por sessão.
create unique index participants_session_user_uidx on public.participants (session_id, user_id) where user_id is not null;

-- -----------------------------------------------------------------------------
-- interactions.topic: tema da pergunta (evolução por tema)
-- -----------------------------------------------------------------------------

alter table public.interactions
  add column topic text check (char_length(topic) between 1 and 60);

-- -----------------------------------------------------------------------------
-- Desligar participações quando o vínculo acaba (ou é apagado)
-- -----------------------------------------------------------------------------

create or replace function public.unlink_mentee_participations(p_speaker_id uuid, p_mentee_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.participants p
     set user_id = null
    from public.sessions s
   where p.session_id = s.id
     and s.speaker_id = p_speaker_id
     and p.user_id = p_mentee_id;
$$;

revoke execute on function public.unlink_mentee_participations(uuid, uuid) from public, anon, authenticated;

create or replace function public.mentorship_unlink_on_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.mentee_id is not null and old.status = 'active' then
      perform public.unlink_mentee_participations(old.speaker_id, old.mentee_id);
    end if;
    return old;
  end if;
  if old.status = 'active' and new.status = 'ended' then
    perform public.unlink_mentee_participations(old.speaker_id, old.mentee_id);
  end if;
  return new;
end;
$$;

revoke execute on function public.mentorship_unlink_on_change() from public, anon, authenticated;

create trigger mentorships_unlink
  after update or delete on public.mentorships
  for each row execute function public.mentorship_unlink_on_change();

-- -----------------------------------------------------------------------------
-- Convite: leitura pelo token (antes do login) e aceite
-- -----------------------------------------------------------------------------

-- O que a página do convite mostra. Só convites em aberto; nada além do nome de quem convida.
create or replace function public.mentorship_invite(p_token text)
returns table (id uuid, speaker_id uuid, speaker_name text, speaker_avatar text, mentee_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.speaker_id, pr.name, pr.avatar_url, m.name
    from public.mentorships m
    join public.profiles pr on pr.id = m.speaker_id
   where m.invite_token = p_token
     and m.status = 'invited';
$$;

revoke execute on function public.mentorship_invite(text) from public;
grant execute on function public.mentorship_invite(text) to anon, authenticated;

create or replace function public.accept_mentorship(p_token text, p_version text, p_adult boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_row  public.mentorships%rowtype;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not coalesce(p_adult, false) then
    raise exception 'adult_required' using errcode = '22023';
  end if;
  if p_version is null or char_length(p_version) not between 1 and 40 then
    raise exception 'invalid_version' using errcode = '22023';
  end if;

  select * into v_row from public.mentorships
   where invite_token = p_token and status = 'invited'
   for update;
  if not found then
    raise exception 'invite_not_found' using errcode = 'P0002';
  end if;
  if v_row.speaker_id = v_user then
    raise exception 'own_invite' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.mentorships
     where speaker_id = v_row.speaker_id and mentee_id = v_user and status = 'active'
  ) then
    raise exception 'already_mentee' using errcode = '23505';
  end if;

  update public.mentorships
     set mentee_id = v_user,
         status = 'active',
         invite_token = null,
         consent_version = p_version,
         consented_at = now(),
         age_confirmed = true
   where id = v_row.id;
  return v_row.id;
end;
$$;

revoke execute on function public.accept_mentorship(text, text, boolean) from public, anon;
grant execute on function public.accept_mentorship(text, text, boolean) to authenticated;

-- Encerrar: o palestrante (qualquer situação) ou o mentorado (o vínculo dele).
create or replace function public.end_mentorship(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_row  public.mentorships%rowtype;
begin
  select * into v_row from public.mentorships where id = p_id for update;
  if not found or v_user is null or (v_row.speaker_id <> v_user and v_row.mentee_id is distinct from v_user) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_row.status = 'ended' then
    return;
  end if;
  update public.mentorships
     set status = 'ended',
         invite_token = null,
         ended_at = now(),
         ended_by = case when v_row.speaker_id = v_user then 'speaker' else 'mentee' end
   where id = p_id;
end;
$$;

revoke execute on function public.end_mentorship(uuid) from public, anon;
grant execute on function public.end_mentorship(uuid) to authenticated;

-- Novo link de convite (o anterior deixa de valer). Só convites em aberto, só o palestrante.
create or replace function public.renew_mentorship_invite(p_id uuid, p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.mentorships
     set invite_token = p_token
   where id = p_id
     and speaker_id = (select auth.uid())
     and status = 'invited';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.renew_mentorship_invite(uuid, text) from public, anon;
grant execute on function public.renew_mentorship_invite(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- O que o mentorado vê de si: as próprias respostas nas sessões dos palestrantes com vínculo ativo
-- -----------------------------------------------------------------------------

create or replace function public.my_mentee_responses()
returns table (
  mentorship_id    uuid,
  speaker_id       uuid,
  speaker_name     text,
  session_id       uuid,
  session_title    text,
  session_date     timestamptz,
  participant_id   uuid,
  interaction_id   uuid,
  interaction_type text,
  interaction_title text,
  topic            text,
  value            jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.speaker_id, pr.name, s.id, s.title, coalesce(s.started_at, s.scheduled_at, s.created_at),
         p.id, i.id, i.type, i.title, i.topic, r.value
    from public.mentorships m
    join public.profiles pr on pr.id = m.speaker_id
    join public.sessions s on s.speaker_id = m.speaker_id and not s.is_test
    join public.participants p on p.session_id = s.id and p.user_id = m.mentee_id
    left join public.responses r on r.participant_id = p.id
    left join public.interactions i on i.id = r.interaction_id
   where m.mentee_id = (select auth.uid())
     and m.status = 'active';
$$;

revoke execute on function public.my_mentee_responses() from public, anon;
grant execute on function public.my_mentee_responses() to authenticated;

-- Vínculos do mentorado logado, com o nome e a foto de quem acompanha (o RLS de profiles não deixa ler o perfil
-- de outra pessoa).
create or replace function public.my_mentorships()
returns table (id uuid, speaker_id uuid, speaker_name text, speaker_avatar text, status text, consented_at timestamptz, ended_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.speaker_id, pr.name, pr.avatar_url, m.status, m.consented_at, m.ended_at
    from public.mentorships m
    join public.profiles pr on pr.id = m.speaker_id
   where m.mentee_id = (select auth.uid())
     and m.status <> 'invited'
   order by m.consented_at desc;
$$;

revoke execute on function public.my_mentorships() from public, anon;
grant execute on function public.my_mentorships() to authenticated;
