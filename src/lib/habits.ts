import { getSupabaseServerClient } from "@/lib/supabase";

export type HabitEntryView = {
  done: boolean;
};

export type HabitView = {
  id: string;
  name: string;
  cue: string | null;
  created_at: string;
  entries: Record<string, HabitEntryView>;
};

export type VisibleDate = {
  value: string;
  label: string;
};

export type TrackerDataResult = {
  habits: HabitView[];
  setupError: string | null;
};

type HabitRow = {
  id: string;
  name: string;
  cue: string | null;
  created_at: string;
};

type LegacyHabitRow = {
  id: string;
  habits: string;
  created_at: string;
};

type EntryRow = {
  habit_id: string;
  entry_date: string;
  done?: boolean | null;
  before_done?: boolean | null;
  after_done?: boolean | null;
};

const labelFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

export function hasSupabaseEnv() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

function isMissingTableError(message: string) {
  return (
    message.includes("Could not find the table") ||
    message.includes("relation") ||
    message.includes("schema cache")
  );
}

function isMissingColumnError(message: string, table: string, column: string) {
  return (
    (message.includes(`'${column}'`) && message.includes("schema cache")) ||
    message.includes(`column ${table}.${column} does not exist`) ||
    message.includes(`column "${column}" does not exist`)
  );
}

export function getVisibleDates(days = 10): VisibleDate[] {
  return Array.from({ length: days }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (days - index - 1));

    return {
      value: date.toISOString().slice(0, 10),
      label: labelFormatter.format(date),
    };
  });
}

async function getHabitsWithFallback() {
  const supabase = getSupabaseServerClient();

  if (!supabase) {
    return { habits: [] as HabitRow[], error: null as { message: string } | null };
  }

  const primaryResult = await supabase
    .from("habits")
    .select("id, name, cue, created_at")
    .order("created_at", { ascending: false });
  const { data, error } = primaryResult;

  if (
    error &&
    (isMissingColumnError(error.message, "habits", "cue") ||
      isMissingColumnError(error.message, "habits", "name"))
  ) {
    const legacyResult = await supabase
      .from("habits")
      .select("id, habits, created_at")
      .order("created_at", { ascending: false });

    return {
      habits: ((legacyResult.data as LegacyHabitRow[] | null) ?? []).map((habit) => ({
        id: String(habit.id),
        name: habit.habits,
        cue: null,
        created_at: habit.created_at,
      })),
      error: legacyResult.error,
    };
  }

  return {
    habits: ((data as HabitRow[] | null) ?? []).map((habit) => ({
      ...habit,
      id: String(habit.id),
    })),
    error,
  };
}

async function getEntriesWithFallback(fromDate: string, toDate: string) {
  const supabase = getSupabaseServerClient();

  if (!supabase) {
    return { entries: [] as EntryRow[], error: null as { message: string } | null };
  }

  const primaryResult = await supabase
    .from("habit_entries")
    .select("habit_id, entry_date, done")
    .gte("entry_date", fromDate)
    .lte("entry_date", toDate);
  const { data, error } = primaryResult;

  if (error && isMissingColumnError(error.message, "habit_entries", "done")) {
    const legacyResult = await supabase
      .from("habit_entries")
      .select("habit_id, entry_date, before_done, after_done")
      .gte("entry_date", fromDate)
      .lte("entry_date", toDate);

    return {
      entries: (legacyResult.data as EntryRow[] | null) ?? [],
      error: legacyResult.error,
    };
  }

  return {
    entries: (data as EntryRow[] | null) ?? [],
    error,
  };
}

export async function getTrackerData(dates: VisibleDate[]): Promise<TrackerDataResult> {
  if (dates.length === 0) {
    return { habits: [], setupError: null };
  }

  const fromDate = dates[0]?.value;
  const toDate = dates[dates.length - 1]?.value;

  const [{ habits, error: habitsError }, { entries, error: entriesError }] = await Promise.all([
    getHabitsWithFallback(),
    getEntriesWithFallback(fromDate, toDate),
  ]);

  if (habitsError) {
    if (isMissingTableError(habitsError.message)) {
      return {
        habits: [],
        setupError:
          "Supabase is connected, but the tracker tables are missing. Run supabase/schema.sql in your Supabase SQL editor.",
      };
    }

    throw new Error(`Unable to load habits: ${habitsError.message}`);
  }

  if (entriesError) {
    if (isMissingTableError(entriesError.message)) {
      return {
        habits: habits.map((habit) => ({ ...habit, entries: {} })),
        setupError:
          "Habits are loading, but the daily entries table is missing. Run supabase/schema.sql to enable progress tracking.",
      };
    }

    throw new Error(`Unable to load habit entries: ${entriesError.message}`);
  }

  const entryMap = entries.reduce<Record<string, Record<string, HabitEntryView>>>(
    (accumulator, entry) => {
      accumulator[String(entry.habit_id)] ??= {};
      accumulator[String(entry.habit_id)][entry.entry_date] = {
        done: Boolean(entry.done ?? entry.before_done ?? entry.after_done),
      };
      return accumulator;
    },
    {},
  );

  return {
    habits: habits.map((habit) => ({
      ...habit,
      entries: entryMap[String(habit.id)] ?? {},
    })),
    setupError: null,
  };
}
