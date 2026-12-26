-- Run after the base store schema. Pricing and payment checks run on the server.
begin;

alter table public.orders add column if not exists razorpay_order_id text;
create unique index if not exists orders_gateway_reference
  on public.orders(razorpay_order_id) where razorpay_order_id is not null;
create unique index if not exists orders_gateway_payment
  on public.orders(payment_id) where razorpay_order_id is not null and payment_id like 'pay\_%';

-- Require server-side verification for new online orders. Keep the admin tools.
revoke execute on function public.confirm_order_payment(uuid,text,uuid)
  from public, anon, authenticated;
drop policy if exists "Authenticated users can create orders" on public.orders;
drop policy if exists "Anyone can create orders" on public.orders;
drop policy if exists "Users can insert own order items" on public.order_items;
drop policy if exists "Anyone can insert order items" on public.order_items;
drop policy if exists "Users can update own orders during payment" on public.orders;
drop policy if exists "Users can update own cancelled or failed orders" on public.orders;

-- Customers can still clear old failed orders but not a checkout awaiting verification.
drop policy if exists "Users can delete own cancelled or failed orders" on public.orders;
create policy "Users can delete own cancelled or failed orders" on public.orders
  for delete to authenticated using (user_id=auth.uid() and
    (payment_status='failed' or (payment_status='pending' and
      (status='cancelled' or razorpay_order_id is null))));
drop policy if exists "Users can delete own order items" on public.order_items;

drop policy if exists "Public can browse active products" on public.cms_products;
create policy "Public can browse active products" on public.cms_products
  for select using (is_active or public.is_admin());

create or replace function public.prepare_store_checkout(p_order jsonb, p_items jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := (p_order->>'id')::uuid;
begin
  if coalesce(jsonb_array_length(p_items),0) not between 1 and 100
    or p_order->>'razorpay_order_id' is null then
    raise exception 'Missing order information';
  end if;
  insert into public.orders (id,order_number,razorpay_order_id,user_id,
    customer_name,phone,address,pincode,gift_note,amount_total,admin_notes,status,payment_status)
  values(v_id,p_order->>'order_number',p_order->>'razorpay_order_id',(p_order->>'user_id')::uuid,
    p_order->>'customer_name',p_order->>'phone',p_order->>'address',p_order->>'pincode',
    p_order->>'gift_note',(p_order->>'amount_total')::numeric,p_order->>'admin_notes','pending','pending');

  insert into public.order_items (order_id,product_id,product_name,quantity,price_text,unit_price,image_url,custom)
    select v_id,item.* from jsonb_to_recordset(p_items) as item(
      product_id text, product_name text, quantity integer, price_text text, unit_price numeric,
      image_url text, custom text);
  return true;
end $$;

create or replace function public.confirm_store_checkout(p_id uuid,p_user uuid,p_gateway_order text,
  p_payment text,p_paise bigint)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform set_config('app.payment_verification_in_progress','true',true);
  update public.orders
    set payment_id=p_payment, payment_status='paid', status='confirmed', updated_at=now()
    where id=p_id and user_id=p_user and razorpay_order_id=p_gateway_order
      and amount_total*100=p_paise and payment_status='pending' and status='pending';
  return exists(select 1 from public.orders where id=p_id and user_id=p_user
    and razorpay_order_id=p_gateway_order and payment_id=p_payment
    and payment_status='paid' and amount_total*100=p_paise);
end $$;

revoke execute on function public.prepare_store_checkout(jsonb,jsonb),
  public.confirm_store_checkout(uuid,uuid,text,text,bigint) from public,anon,authenticated;
grant execute on function public.prepare_store_checkout(jsonb,jsonb),
  public.confirm_store_checkout(uuid,uuid,text,text,bigint) to service_role;

commit;
