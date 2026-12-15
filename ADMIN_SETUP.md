# Happy Paws — Admin setup

The customer storefront and admin area now use the same Supabase project. The storefront displays only **active** database products. Checkout remains disabled until stock-safe order creation and payment verification are completed.

## Admin access (one-time)
1. Visit `/admin.html` after deploying the feature branch.
2. Select **Create account**, enter your email and a strong unique password. Confirm your email if Supabase requires it.
3. In your Supabase dashboard open **Authentication → Users** and copy the UUID for your own email account.
4. In the Supabase SQL Editor run the following with the UUID substituted (do **not** put a password in the SQL):

```sql
insert into private.admin_users (user_id)
values ('REPLACE_WITH_YOUR_AUTH_USER_UUID'::uuid)
on conflict (user_id) do nothing;
```

5. Sign out and back into the admin portal. Only UUIDs explicitly listed in `private.admin_users` can administer inventory or orders.

## Operational notes
- Add actual brands, packs and confirmed prices before marking catalog products active.
- Do not upload sensitive information into product descriptions.
- Customer checkout is intentionally unavailable; never represent a bag as a completed order.
- The public browser configuration file holds a **publishable** Supabase key, not a secret. Do not put service role keys in GitHub.
- Supabase row-level security protects all public tables. Product costs and customer details are restricted to approved admins.
- A confirmed payment and order-processing backend must be implemented before accepting real purchases.
