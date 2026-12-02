-- Admin-only voucher details for generating downloadable images in the browser.
-- Never disclose one-time gift codes after redemption.
create or replace function public.training_voucher_download_info(p_serial text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Acces rezervat administratorilor.' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'serial', v.serial,
    'source', v.source,
    'recipient', case when v.owner is not null
      then coalesce(
        nullif(trim(p.full_name), ''),
        nullif(trim(concat_ws(' ', p.first_name, p.last_name)), ''),
        nullif(trim(p.display_name), ''),
        'Jucător PoliSport-TT'
      )
      else null end,
    'claimed', v.owner is not null,
    'code', case when v.source = 'gift' and v.owner is null then v.code else null end,
    'used', exists (
      select 1 from training.bookings b
      where b.voucher_id = v.id and b.status = 'COMPLETED'
    )
  ) into result
  from training.vouchers v
  left join public.players p on p.id = v.owner
  where v.serial = p_serial and v.source in ('gift','admin');

  if result is null then
    raise exception 'Voucherul nu a fost găsit.';
  end if;
  return result;
end;
$$;

revoke all on function public.training_voucher_download_info(text) from public, anon, authenticated;
grant execute on function public.training_voucher_download_info(text) to authenticated;
