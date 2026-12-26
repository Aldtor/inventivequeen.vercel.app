begin;
-- The existing admin policy still allows staff to curate and publish reviews.
drop policy if exists "Anyone can submit reviews" on public.reviews;
drop policy if exists "Authenticated users can submit reviews" on public.reviews;
create policy "Authenticated users can submit reviews" on public.reviews
  for insert to authenticated with check (
    user_id=auth.uid() and not is_approved and not is_featured
    and order_id is null and artisan_reply is null
  );
commit;
