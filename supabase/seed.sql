-- Test data: 3 guests so you can try the whole flow.
-- Safe to run more than once (it skips guests that already exist by name).

update public.settings
   set party_name = 'Test Party',
       party_date = 'Saturday 9 PM',
       guest_message = 'Can''t wait to see you!'
 where id = 1;

insert into public.guests (name, note)
select v.name, v.note
  from (values
    ('Alex Test',    '+1'),
    ('Béatrice Côté', null),
    ('Sam Sample',   'Bringing dessert')
  ) as v(name, note)
 where not exists (select 1 from public.guests g where g.name = v.name and g.removed_at is null);

-- Show the personal links (prefix with your site URL + /g/)
select name, '/g/' || token as guest_path from public.guests where removed_at is null order by name;
-- Scanner code (also visible on the admin page)
select scanner_code from public.settings;
