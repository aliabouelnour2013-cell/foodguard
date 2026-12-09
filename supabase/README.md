# FoodGuard cloud database setup

The website currently uses IndexedDB in the browser. This keeps the prototype usable without a server account, but records do not automatically sync between your computer and phone.

This folder contains the private cloud schema for a future Supabase connection:
- experiment records and source-data snapshots
- sensor reading JSON
- private storage for original food and test-sample photos
- row-level security so each signed-in user can access only their own records

## Setup later
1. Create a Supabase project.
2. Open the SQL Editor and run schema.sql.
3. Add the project URL and public anon key as Vercel environment variables:
   - NEXT_PUBLIC_SUPABASE_URL
   - NEXT_PUBLIC_SUPABASE_ANON_KEY
4. Integrate sign-in, uploads, and cloud sync in the website.

Never put a Supabase service-role key in browser code or commit it to GitHub. Cloud sync is not active just because this schema file exists.