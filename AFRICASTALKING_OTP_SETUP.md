# Africa's Talking OTP Setup for E-Buy Uganda

Phone login and signup now use Africa's Talking through Supabase Edge Functions:

- `supabase/functions/send-otp`
- `supabase/functions/verify-otp`
- `supabase-africastalking-otp-schema.sql`

The Africa's Talking API key must stay in Supabase Edge Function secrets. Do not put it in `login.html`.

## 1. Create the OTP Table

Run this SQL in Supabase SQL Editor:

```sql
-- See the full file in the project:
-- supabase-africastalking-otp-schema.sql
```

## 2. Set Edge Function Secrets

Set these secrets in Supabase:

```bash
supabase secrets set AFRICASTALKING_USERNAME="your_username"
supabase secrets set AFRICASTALKING_API_KEY="your_api_key"
supabase secrets set OTP_SECRET="a_long_random_secret"
```

Supabase automatically provides:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

## 3. Deploy Functions

```bash
supabase functions deploy send-otp
supabase functions deploy verify-otp
```

## 4. Test

Open:

```text
login.html?method=phone
```

Enter a Uganda number like:

```text
700 123 456
```

The app sends:

```text
+256700123456
```

## Important Auth Note

Africa's Talking OTP verifies the phone number and redirects users by role. It does not automatically create a Supabase Auth session like Supabase's built-in phone provider does.

That means features protected by strict Supabase RLS still need a Supabase Auth session. Email/password users already have that. For phone-only users, the next backend step is to exchange a verified OTP for a real Supabase session, or to require phone users to add email/password after verification.
