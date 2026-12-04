begin;

alter table keytrail.feedback
    add column publish_consent boolean not null default false,
    add column reviewed_at text,
    add column published_at text,
    add constraint feedback_requires_publish_permission
        check (published_at is null or (publish_consent and reviewed_at is not null));

create index feedback_recent on keytrail.feedback (created_at desc, id desc);
create index feedback_published on keytrail.feedback (published_at desc, id desc)
    where published_at is not null;

create table keytrail.feedback_owner (
    singleton integer primary key default 1 check (singleton = 1),
    user_id bigint not null references keytrail.users(id) on delete cascade
);

alter table keytrail.feedback_owner enable row level security;
revoke all on keytrail.feedback_owner from public;

-- The Vercel Preview role can read the owner binding and change moderation status.
-- Only a database operator can create or change the owner binding.
do $$
begin
    if exists (select from pg_roles where rolname = 'keytrail_preview_app') then
        grant select on keytrail.feedback_owner to keytrail_preview_app;
        create policy preview_owner_lookup on keytrail.feedback_owner for select
            to keytrail_preview_app using (true);
        grant update (reviewed_at, published_at) on keytrail.feedback to keytrail_preview_app;
    end if;
end;
$$;

commit;
