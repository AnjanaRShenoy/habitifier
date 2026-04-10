import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase";

type HabitPayload = {
  name?: string;
  cue?: string;
};

function isMissingHabitColumn(message: string, column: string) {
  return (
    message.includes(`'${column}'`) ||
    message.includes(`column habits.${column} does not exist`) ||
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

  const { name, cue }: HabitPayload = await request.json();

  if (!name?.trim()) {
    return NextResponse.json({ error: "Habit name is required." }, { status: 400 });
  }

  const primaryResult = await supabase
    .from("habits")
    .insert({
      name: name.trim(),
      cue: cue?.trim() || null,
    })
    .select("id, name, cue, created_at")
    .single();

  const { data, error } = primaryResult;

  if (
    error &&
    (isMissingHabitColumn(error.message, "cue") ||
      isMissingHabitColumn(error.message, "name"))
  ) {
    const legacyResult = await supabase
      .from("habits")
      .insert({
        habits: name.trim(),
      })
      .select("id, habits, created_at")
      .single();

    if (legacyResult.error) {
      return NextResponse.json({ error: legacyResult.error.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        habit: {
          id: String(legacyResult.data.id),
          name: legacyResult.data.habits,
          cue: null,
          created_at: legacyResult.data.created_at,
        },
      },
      { status: 201 },
    );
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: "Habit insert returned no data." }, { status: 500 });
  }

  return NextResponse.json(
    {
      habit: {
        ...data,
        id: String(data.id),
      },
    },
    { status: 201 },
  );
}
