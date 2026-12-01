-- 佐川 e飛伝Ⅲ 用CSVの出力履歴
create table if not exists public.shipping_label_exports (
  id bigserial primary key,
  batch_id uuid not null,
  order_id bigint not null,
  order_number text not null default '',
  recipient text not null default '',
  carrier text not null default 'sagawa',
  exported_by text not null default '',
  exported_at timestamptz not null default now()
);
create index if not exists shipping_label_exports_order_idx on public.shipping_label_exports (order_id);
create index if not exists shipping_label_exports_at_idx on public.shipping_label_exports (exported_at desc);
alter table public.shipping_label_exports enable row level security;
grant select, insert, update, delete on public.shipping_label_exports to service_role;
grant usage, select on sequence public.shipping_label_exports_id_seq to service_role;
