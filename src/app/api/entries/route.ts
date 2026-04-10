import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase";

type EntryPayload = {
  habitId?: string;
  date?: string;
  done?: boolean;
};

function isMissingEntryColumn(message: string, column: string) {
  return (
    message.includes(`'${column}'`) ||
    message.includes(`column habit_entries.${column} does not exist`) ||
    message.includes(`column "${column}" does not exist`)
  );
}

export async function POST(request: Request) {
  const supabase = getSupabaseServerClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase environment variables are missing." },
      { status: 503 },
    );
  }

  const { habitId, date, done }: EntryPayload = await request.json();

  if (!habitId || !date || typeof done !== "boolean") {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const primaryResult = await supabase
    .from("habit_entries")
    .upsert(
      {
        habit_id: habitId,
        entry_date: date,
        done,
      },
      { onConflict: "habit_id,entry_date" },
    );

  if (
    primaryResult.error &&
    isMissingEntryColumn(primaryResult.error.message, "done")
  ) {
    const legacyResult = await supabase
      .from("habit_entries")
      .upsert(
        {
          habit_id: habitId,
          entry_date: date,
          before_done: done,
          after_done: done,
        },
        { onConflict: "habit_id,entry_date" },
      );

    if (legacyResult.error) {
      return NextResponse.json({ error: legacyResult.error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      entry: { habit_id: habitId, entry_date: date, done },
    });
  }

  if (primaryResult.error) {
    return NextResponse.json({ error: primaryResult.error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    entry: { habit_id: habitId, entry_date: date, done },
  });
}
