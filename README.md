# Habitify

A mobile-friendly habit tracker built with Next.js and Supabase. Habits are displayed in an Excel-style grid with two checkpoints for each day:

- `Before`: morning or pre-task progress
- `After`: evening or post-task progress

## Getting started

1. Install dependencies:

```bash
npm install
```

2. Create `C:\My projects\Habitify\.env.local` from `.env.example` and add:

```env
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

3. Open Supabase SQL Editor and run the script from [supabase/schema.sql](C:\My projects\Habitify\supabase\schema.sql).

4. Start the app:

```bash
npm run dev
```

5. Visit [http://localhost:3000](http://localhost:3000).

## Database schema

The app expects two tables:

- `habits`: habit definitions
- `habit_entries`: one row per habit per day, with `before_done` and `after_done`

The included SQL file creates both tables and the unique constraint needed for upserts.
