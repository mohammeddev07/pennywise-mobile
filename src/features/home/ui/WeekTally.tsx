import { useState } from "react";
import { View } from "react-native";
import { format } from "date-fns";

import { AppText } from "@/shared/ui/components/AppText";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { tokens } from "@/shared/ui/theme/tokens";
import { ymdToLocalDate, type Ymd } from "@/shared/utils/ledgerDate";

export type TallyDay = { day: Ymd; count: number; spentMinor: number };

const MAX_MARKS = 8;
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

/** One mark per entry, per day. It shows that you logged, never how much you spent; tap a day for that. */
export function WeekTally({ days, money }: { days: TallyDay[]; money: (minor: number) => string }) {
  const [picked, setPicked] = useState<Ymd | null>(null);
  const today = days[days.length - 1];
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const day = days.find((d) => d.day === picked);
  const entries = (n: number, count: string | number = n) => `${count} ${n === 1 ? "entry" : "entries"}`;
  const todayCount = today?.count ?? 0;

  return (
    <View>
      <View style={{ flexDirection: "row", borderBottomWidth: 1, borderBottomColor: tokens.colors.divider }}>
        {days.map((d) => {
          const active = d.day === picked || (!picked && d === today);
          return (
            <HapticPressable
              key={d.day}
              onPress={() => setPicked(d.day === picked ? null : d.day)}
              pressScale={1}
              accessibilityRole="button"
              accessibilityState={{ selected: d.day === picked }}
              accessibilityLabel={`${format(ymdToLocalDate(d.day), "EEEE")}, ${entries(d.count)}`}
              style={{ flex: 1, height: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3 }}
            >
              {Array.from({ length: Math.min(MAX_MARKS, d.count) }, (_, i) => (
                <View key={i} style={{ width: 1.5, height: 28, backgroundColor: active ? tokens.colors.text : tokens.colors.muted }} />
              ))}
            </HapticPressable>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", marginTop: tokens.space[2] }}>
        {days.map((d) => (
          <AppText key={d.day} variant="sm" weight={d === today ? "bold" : "regular"} tone={d === today ? "default" : "muted"} numberOfLines={1} style={{ flex: 1, textAlign: "center" }}>
            {format(ymdToLocalDate(d.day), "EEE")}
          </AppText>
        ))}
      </View>
      <AppText variant="sm" tone="muted" style={{ marginTop: tokens.space[3] }}>
        {day
          ? `${format(ymdToLocalDate(day.day), "EEEE, MMM d")}: ${day.count ? `${money(day.spentMinor)} spent` : "nothing logged"}`
          : `${entries(todayCount, WORDS[todayCount])} today, ${total} this week`}
      </AppText>
    </View>
  );
}

export default WeekTally;
