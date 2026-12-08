-- The read policy alone is not enough: this project does not grant table access to the app's roles by default.
grant select on public.mirror_mints to anon, authenticated;
