-- Development fixture only. Replace schedule/location before accepting real participants.
insert into public.events(id,slug,title,description,capacity,registration_open,status)
values('d1c96752-6abe-45bb-8702-8d754ee3e815','jejak-sahabat','Mabit Pemuda MTA Cabang Depok, DIY','Semalam menjalin ukhuwah. Selangkah membawa perubahan.',100,true,'live')
on conflict(slug) do nothing;
