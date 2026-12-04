begin;

alter table keytrail.feedback
    add column deleted_at text,
    add constraint feedback_deleted_is_private
        check (deleted_at is null or published_at is null);

do $$
begin
    if exists (select from pg_roles where rolname = 'keytrail_preview_app') then
        grant update (deleted_at) on keytrail.feedback to keytrail_preview_app;
    end if;
end;
$$;

commit;
