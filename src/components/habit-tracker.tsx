"use client";

import { FormEvent, ReactNode, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { HabitView, VisibleDate } from "@/lib/habits";

type HabitTrackerProps = {
  dates: VisibleDate[];
  initialHabits: HabitView[];
  isConnected: boolean;
  setupError: string | null;
};

type FormStatus = {
  type: "idle" | "success" | "error";
  message: string;
};

const dayFormatter = new Intl.DateTimeFormat("en-US", { weekday: "short" });

export function HabitTracker({
  dates,
  initialHabits,
  isConnected,
  setupError,
}: HabitTrackerProps) {
  const router = useRouter();
  const [habits, setHabits] = useState(initialHabits);
  const [name, setName] = useState("");
  const [cue, setCue] = useState("");
  const [formStatus, setFormStatus] = useState<FormStatus>({ type: "idle", message: "" });
  const [pendingCells, setPendingCells] = useState<Record<string, boolean>>({});
  const [pendingDeletes, setPendingDeletes] = useState<Record<string, boolean>>({});
  const [isSavingHabit, startSavingHabit] = useTransition();

  const completionStats = useMemo(() => {
    return habits.map((habit) => {
      const completedDays = dates.reduce((total, date) => {
        return total + (habit.entries[date.value]?.done ? 1 : 0);
      }, 0);

      return {
        habitId: habit.id,
        rate: Math.round((completedDays / Math.max(dates.length, 1)) * 100),
      };
    });
  }, [dates, habits]);

  async function handleAddHabit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormStatus({ type: "idle", message: "" });

    startSavingHabit(async () => {
      try {
        const response = await fetch("/api/habits", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, cue }),
        });

        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload.error || "Unable to add habit.");
        }

        setHabits((current) => [{ ...payload.habit, cue: payload.habit.cue ?? null, entries: {} }, ...current]);
        setName("");
        setCue("");
        setFormStatus({ type: "success", message: "Habit added to your tracker." });
        router.refresh();
      } catch (error) {
        setFormStatus({
          type: "error",
          message: error instanceof Error ? error.message : "Unable to add habit.",
        });
      }
    });
  }

  async function toggleEntry(habitId: string, date: string, nextValue: boolean) {
    const key = `${habitId}:${date}`;
    setPendingCells((current) => ({ ...current, [key]: true }));

    setHabits((current) =>
      current.map((habit) =>
        habit.id === habitId
          ? {
              ...habit,
              entries: {
                ...habit.entries,
                [date]: {
                  done: nextValue,
                },
              },
            }
          : habit,
      ),
    );

    try {
      const response = await fetch("/api/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ habitId, date, done: nextValue }),
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error || "Unable to save your progress.");
      }

      router.refresh();
    } catch (error) {
      setFormStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Unable to save your progress.",
      });
      router.refresh();
    } finally {
      setPendingCells((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  }

  async function deleteHabit(habitId: string) {
    setPendingDeletes((current) => ({ ...current, [habitId]: true }));
    const previousHabits = habits;
    setHabits((current) => current.filter((habit) => habit.id !== habitId));

    try {
      const response = await fetch(`/api/habits/${habitId}`, { method: "DELETE" });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error || "Unable to delete habit.");
      }

      setFormStatus({ type: "success", message: "Habit deleted." });
      router.refresh();
    } catch (error) {
      setHabits(previousHabits);
      setFormStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Unable to delete habit.",
      });
    } finally {
      setPendingDeletes((current) => {
        const next = { ...current };
        delete next[habitId];
        return next;
      });
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-8 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
      <section className="animate-rise-in overflow-hidden rounded-[32px] border border-[color:var(--border)] glass-panel">
        <div className="grid gap-6 px-5 py-6 sm:px-8 sm:py-8 lg:grid-cols-[1.2fr_0.8fr] lg:gap-8 lg:px-10">
          <div className="space-y-5">
            <span className="inline-flex w-fit items-center rounded-full bg-[color:var(--accent-soft)] px-3 py-1 text-sm font-medium text-amber-800">
              Habit tracking with a spreadsheet rhythm
            </span>
            <div className="space-y-3">
              <h1 className="max-w-3xl font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl">
                Track one clean checkmark per day.
              </h1>
              <p className="max-w-2xl text-base leading-7 text-[color:var(--muted)] sm:text-lg">
                Add habits, tick off the days you completed them, and scan progress in a simple grid that stays easy to use on mobile.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-sm text-stone-700">
              <span className="rounded-full bg-white/80 px-3 py-2">One habit row</span>
              <span className="rounded-full bg-white/80 px-3 py-2">One green check per day</span>
            </div>
          </div>

          <div className="rounded-[28px] border border-white/70 bg-[color:var(--surface-strong)] p-4 shadow-[0_18px_50px_rgba(120,53,15,0.12)] sm:p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.22em] text-amber-700">Quick setup</p>
                <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold text-stone-900">
                  New habit
                </h2>
              </div>
              <div className="rounded-2xl bg-amber-50 px-3 py-2 text-right text-xs text-amber-900">
                <div>{habits.length} habits</div>
                <div>{dates.length} days in view</div>
              </div>
            </div>

            <form className="space-y-3" onSubmit={handleAddHabit}>
              <label className="block space-y-2">
                <span className="text-sm font-medium text-stone-800">Habit name</span>
                <input
                  className="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-stone-900 outline-none transition focus:border-amber-400 focus:ring-4 focus:ring-amber-100"
                  placeholder="Read 10 pages"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={!isConnected || isSavingHabit}
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium text-stone-800">Note</span>
                <textarea
                  className="min-h-24 w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-stone-900 outline-none transition focus:border-amber-400 focus:ring-4 focus:ring-amber-100"
                  placeholder="Optional reminder or context"
                  value={cue}
                  onChange={(event) => setCue(event.target.value)}
                  disabled={!isConnected || isSavingHabit}
                />
              </label>

              <button
                type="submit"
                disabled={!isConnected || isSavingHabit || !name.trim()}
                className="inline-flex w-full items-center justify-center rounded-2xl bg-amber-600 px-4 py-3 font-medium text-white transition hover:bg-[color:var(--accent-strong)] disabled:cursor-not-allowed disabled:bg-stone-300"
              >
                {isSavingHabit ? "Saving..." : "Add habit"}
              </button>
            </form>

            <p
              className={`mt-3 text-sm ${formStatus.type === "error" ? "text-red-600" : "text-stone-600"}`}
            >
              {isConnected
                ? formStatus.message || setupError 
                : "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to start saving data."}
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="animate-rise-in rounded-[28px] border border-[color:var(--border)] glass-panel p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3 px-2 py-1 sm:px-3">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.22em] text-amber-700">Tracker grid</p>
              <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold text-stone-900">
                Daily check board
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-[color:var(--muted)]">
              Desktop keeps the spreadsheet feel. Mobile stacks the same data into cards with larger tap targets.
            </p>
          </div>

          <div className="hidden overflow-hidden rounded-[24px] border border-white/80 bg-white/80 md:block">
            <div className="grid-scrollbar overflow-x-auto">
              <div
                className="grid min-w-[1040px]"
                style={{ gridTemplateColumns: `240px 96px 88px repeat(${dates.length}, minmax(92px, 1fr))` }}
              >
                <HeaderCell className="sticky left-0 z-20 border-r border-stone-200 bg-stone-50">Habit</HeaderCell>
                <HeaderCell>Rate</HeaderCell>
                <HeaderCell>Delete</HeaderCell>
                {dates.map((date) => (
                  <HeaderCell key={date.value} className="border-l border-stone-200">
                    {date.label}
                  </HeaderCell>
                ))}

                {habits.length === 0 ? (
                  <EmptyGridState dates={dates} />
                ) : (
                  habits.flatMap((habit, index) => {
                    const stat = completionStats.find((item) => item.habitId === habit.id);

                    return [
                      <div
                        key={`${habit.id}-meta`}
                        className={`sticky left-0 z-10 flex min-h-24 flex-col justify-center gap-2 border-r border-t border-stone-200 px-4 py-4 ${
                          index % 2 === 0 ? "bg-white" : "bg-amber-50/40"
                        }`}
                      >
                        <div className="font-semibold text-stone-900">{habit.name}</div>
                        <div className="text-sm leading-6 text-[color:var(--muted)]">
                          {habit.cue || "No note added yet."}
                        </div>
                      </div>,
                      <StatCell key={`${habit.id}-rate`} value={stat?.rate ?? 0} />,
                      <div
                        key={`${habit.id}-delete`}
                        className="flex min-h-24 items-center justify-center border-t border-stone-200 bg-white/90 px-3 py-4"
                      >
                        <DeleteHabitButton
                          busy={pendingDeletes[habit.id] ?? false}
                          onClick={() => deleteHabit(habit.id)}
                        />
                      </div>,
                      ...dates.map((date) => {
                        const entry = habit.entries[date.value];
                        return (
                          <div
                            key={`${habit.id}-${date.value}`}
                            className={`flex min-h-24 items-center justify-center border-l border-t border-stone-200 ${
                              index % 2 === 0 ? "bg-white" : "bg-amber-50/40"
                            }`}
                          >
                            <ProgressButton
                              label={`Toggle ${habit.name} for ${date.label}`}
                              active={entry?.done ?? false}
                              busy={pendingCells[`${habit.id}:${date.value}`] ?? false}
                              onClick={() => toggleEntry(habit.id, date.value, !(entry?.done ?? false))}
                            />
                          </div>
                        );
                      }),
                    ];
                  })
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3 md:hidden">
            {habits.length === 0 ? (
              <div className="rounded-[24px] border border-dashed border-stone-300 bg-white/80 px-5 py-8 text-center text-sm leading-6 text-stone-600">
                Add your first habit above and your mobile tracker cards will appear here.
              </div>
            ) : (
              habits.map((habit) => {
                const stat = completionStats.find((item) => item.habitId === habit.id);

                return (
                  <article key={habit.id} className="rounded-[24px] border border-white/80 bg-white/90 p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-[family-name:var(--font-display)] text-xl font-semibold text-stone-900">
                          {habit.name}
                        </h3>
                        <p className="mt-1 text-sm leading-6 text-[color:var(--muted)]">
                          {habit.cue || "No note added yet."}
                        </p>
                      </div>
                      <div className="space-y-2 text-right text-xs font-medium">
                        <div className="rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900">
                          {stat?.rate ?? 0}% complete
                        </div>
                        <DeleteHabitButton
                          busy={pendingDeletes[habit.id] ?? false}
                          onClick={() => deleteHabit(habit.id)}
                          compact
                        />
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      {dates.map((date) => {
                        const entry = habit.entries[date.value];
                        return (
                          <div key={`${habit.id}-mobile-${date.value}`} className="rounded-2xl border border-stone-200 bg-stone-50/80 p-3">
                            <div className="mb-3">
                              <div className="text-sm font-semibold text-stone-900">{date.label}</div>
                              <div className="text-xs uppercase tracking-[0.16em] text-stone-500">
                                {dayFormatter.format(new Date(date.value))}
                              </div>
                            </div>
                            <ProgressButton
                              label={`Toggle ${habit.name} for ${date.label}`}
                              active={entry?.done ?? false}
                              busy={pendingCells[`${habit.id}:${date.value}`] ?? false}
                              onClick={() => toggleEntry(habit.id, date.value, !(entry?.done ?? false))}
                              wide
                            />
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

function EmptyGridState({ dates }: { dates: VisibleDate[] }) {
  return (
    <>
      <div className="sticky left-0 z-10 flex min-h-24 items-center border-r border-t border-stone-200 bg-white px-4 py-4 font-semibold text-stone-700">
        No habits yet
      </div>
      <div className="flex min-h-24 items-center justify-center border-t border-stone-200 bg-white text-sm text-stone-500">
        0%
      </div>
      <div className="flex min-h-24 items-center justify-center border-t border-stone-200 bg-white text-sm text-stone-400">
        -
      </div>
      {dates.map((date) => (
        <div key={`empty-${date.value}`} className="flex min-h-24 items-center justify-center border-l border-t border-stone-200 bg-white px-3 text-center text-xs leading-5 text-stone-400">
          Add a habit
        </div>
      ))}
    </>
  );
}

function HeaderCell({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex min-h-16 items-center justify-center px-4 py-3 text-center text-sm font-semibold uppercase tracking-[0.18em] text-stone-600 ${className}`}
    >
      {children}
    </div>
  );
}

function StatCell({ value }: { value: number }) {
  return (
    <div className="flex min-h-24 items-center justify-center border-t border-stone-200 bg-white/90 px-4 py-4">
      <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-lg font-semibold text-emerald-900 ring-1 ring-emerald-200">
        {value}%
      </div>
    </div>
  );
}

function ProgressButton({
  active,
  busy,
  label,
  onClick,
  wide = false,
}: {
  active: boolean;
  busy: boolean;
  label: string;
  onClick: () => void;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={busy}
      className={`flex items-center justify-center rounded-2xl border transition ${
        wide ? "min-h-14 w-full" : "h-14 w-14"
      } ${
        active
          ? "border-emerald-300 bg-emerald-100 text-emerald-700"
          : "border-stone-200 bg-white text-stone-300 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-500"
      } ${busy ? "cursor-wait opacity-70" : ""}`}
    >
      {busy ? (
        <span className="text-xs font-semibold">...</span>
      ) : (
        <span className={`text-2xl font-bold ${active ? "text-emerald-600" : "text-stone-300"}`}>✓</span>
      )}
    </button>
  );
}

function DeleteHabitButton({
  busy,
  onClick,
  compact = false,
}: {
  busy: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`rounded-2xl border border-red-200 bg-red-50 font-medium text-red-700 transition hover:bg-red-100 disabled:cursor-wait disabled:opacity-70 ${
        compact ? "px-3 py-2 text-xs" : "px-4 py-2 text-sm"
      }`}
    >
      {busy ? "Deleting..." : "Delete"}
    </button>
  );
}
