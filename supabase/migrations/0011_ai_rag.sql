-- PART 9: AI + RAG engine (organization-scoped)
-- Knowledge is always filtered by organization_id; never mixed across owners.

do $$ begin create extension if not exists vector; exception when others then raise notice 'pgvector not available: %', sqlerrm; end $$;

-- ---------- Knowledge documents ----------
alter table public.knowledge_documents
  add column if not exists property_id uuid references public.properties(id) on delete set null,
  add column if not exists status text not null default 'processing' check (status in ('processing','ready','failed')),
  add column if not exists mime_type text,
  add column if not exists size_bytes bigint,
  add column if not exists uploaded_by uuid references auth.users(id) on delete set null,
  add column if not exists error text,
  add column if not exists chunk_count int not null default 0,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists knowledge_docs_org_idx on public.knowledge_documents(organization_id);
create index if not exists knowledge_docs_property_idx on public.knowledge_documents(property_id);

-- ---------- Knowledge chunks ----------
alter table public.knowledge_chunks
  add column if not exists organization_id uuid references public.organizations(id) on delete cascade,
  add column if not exists chunk_index int not null default 0,
  add column if not exists token_count int not null default 0;

-- Backfill org scope from the parent document (idempotent).
update public.knowledge_chunks c
set organization_id = d.organization_id
from public.knowledge_documents d
where c.document_id = d.id and c.organization_id is null;

create index if not exists knowledge_chunks_doc_idx on public.knowledge_chunks(document_id);
create index if not exists knowledge_chunks_org_idx on public.knowledge_chunks(organization_id);
create index if not exists knowledge_chunks_text_trgm_idx on public.knowledge_chunks using gin (chunk_text gin_trgm_ops);

do $$ begin
  if exists (select 1 from pg_extension where extname = 'vector') then
    execute 'alter table public.knowledge_chunks add column if not exists embedding vector(768)';
    begin
      execute 'create index if not exists knowledge_chunks_embedding_idx on public.knowledge_chunks using hnsw (embedding vector_cosine_ops)';
    exception when others then
      raise notice 'hnsw index skipped: %', sqlerrm;
    end;
  end if;
end $$;

-- ---------- AI tool execution log ----------
create table if not exists public.ai_tool_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  tool_name text not null,
  arguments jsonb not null default '{}'::jsonb,
  result_summary jsonb not null default '{}'::jsonb,
  allowed boolean not null default true,
  duration_ms int not null default 0,
  error text,
  created_at timestamptz not null default now()
);

create index if not exists ai_tool_runs_org_idx on public.ai_tool_runs(organization_id, created_at desc);
create index if not exists ai_tool_runs_conv_idx on public.ai_tool_runs(conversation_id);

alter table public.ai_conversations
  add column if not exists property_id uuid references public.properties(id) on delete set null,
  add column if not exists surface text not null default 'owner' check (surface in ('owner','tenant','marketplace')),
  add column if not exists updated_at timestamptz not null default now();

alter table public.ai_messages
  add column if not exists metadata jsonb not null default '{}'::jsonb;

-- ---------- Org-scoped retrieval ----------
-- Only chunks that belong to the caller's organization are ever returned.
create or replace function public.match_knowledge_chunks(
  p_organization_id uuid,
  p_query_embedding vector(768),
  p_match_count int default 6,
  p_property_id uuid default null
)
returns table (
  chunk_id uuid,
  document_id uuid,
  document_title text,
  chunk_text text,
  similarity float
)
language sql stable security definer set search_path = public as $$
  select
    c.id as chunk_id,
    c.document_id,
    d.title as document_title,
    c.chunk_text,
    (1 - (c.embedding <=> p_query_embedding))::float as similarity
  from public.knowledge_chunks c
  join public.knowledge_documents d on d.id = c.document_id
  where c.organization_id = p_organization_id
    and d.organization_id = p_organization_id
    and d.status = 'ready'
    and c.embedding is not null
    and (p_property_id is null or d.property_id is null or d.property_id = p_property_id)
  order by c.embedding <=> p_query_embedding
  limit greatest(1, least(coalesce(p_match_count, 6), 20));
$$;

revoke all on function public.match_knowledge_chunks(uuid, vector, int, uuid) from public, anon, authenticated;
grant execute on function public.match_knowledge_chunks(uuid, vector, int, uuid) to service_role;

-- ---------- RLS ----------
alter table public.knowledge_documents enable row level security;
alter table public.knowledge_chunks enable row level security;
alter table public.ai_tool_runs enable row level security;

drop policy if exists knowledge_docs_org_read on public.knowledge_documents;
create policy knowledge_docs_org_read on public.knowledge_documents for select to authenticated
using (public.is_org_member(organization_id));

drop policy if exists knowledge_docs_org_write on public.knowledge_documents;
create policy knowledge_docs_org_write on public.knowledge_documents for all to authenticated
using (public.is_org_member(organization_id))
with check (public.is_org_member(organization_id));

drop policy if exists knowledge_chunks_org_read on public.knowledge_chunks;
create policy knowledge_chunks_org_read on public.knowledge_chunks for select to authenticated
using (
  public.is_org_member(organization_id)
  or exists (
    select 1 from public.knowledge_documents d
    where d.id = knowledge_chunks.document_id and public.is_org_member(d.organization_id)
  )
);

drop policy if exists ai_tool_runs_org_read on public.ai_tool_runs;
create policy ai_tool_runs_org_read on public.ai_tool_runs for select to authenticated
using (public.is_org_member(organization_id));

-- Storage bucket for uploaded source documents (private).
insert into storage.buckets (id, name, public)
values ('knowledge', 'knowledge', false)
on conflict (id) do nothing;

drop policy if exists knowledge_files_org on storage.objects;
create policy knowledge_files_org on storage.objects for all to authenticated
using (bucket_id = 'knowledge' and public.is_org_member(((storage.foldername(name))[1])::uuid))
with check (bucket_id = 'knowledge' and public.is_org_member(((storage.foldername(name))[1])::uuid));
