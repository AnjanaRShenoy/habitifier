import { HabitTracker } from "@/components/habit-tracker";
import { getTrackerData, getVisibleDates, hasSupabaseEnv } from "@/lib/habits";

export const dynamic = "force-dynamic";

export default async function Home() {
  const dates = getVisibleDates();
  const isConnected = hasSupabaseEnv();
  const trackerData = isConnected
    ? await getTrackerData(dates)
    : { habits: [], setupError: null };

  return (
    <HabitTracker
      dates={dates}
      initialHabits={trackerData.habits}
      isConnected={isConnected}
      setupError={trackerData.setupError}
    />
  );
}
