import type { ReactNode } from "react";
import { View } from "react-native";

import { AppText } from "@/shared/ui/components/AppText";
import { BottomSheetModal, SheetCloseButton } from "@/shared/ui/components/BottomSheetModal";
import { Button } from "@/shared/ui/components/Button";
import { FilterChip } from "@/shared/ui/components/FilterChip";
import { SettingsRow } from "@/shared/ui/components/SettingsRow";
import { tokens } from "@/shared/ui/theme/tokens";
import type { TransactionType } from "@/shared/types/transactionQuery";
import { addDaysYmd, endOfMonthYmd, startOfMonthYmd, type Ymd } from "@/shared/utils/ledgerDate";
import { hasAdvancedNodes, type DatePreset, type FilterRoot } from "../filterModel";
import type { useActivityFilters } from "../useActivityFilters";

/** The editors that open on top of Activity once this sheet has closed. */
export type FilterEditor = "describe" | "custom" | "category" | "amount" | "payment" | "advanced";

type Filters = Pick<ReturnType<typeof useActivityFilters>, "quick" | "root" | "today" | "setDate" | "setType" | "clearAll">;

/** Every way to narrow Activity, behind its one filter button. Chips apply as they are pressed. */
export function ActivityFilterSheet({
  visible,
  onClose,
  onEdit,
  filters,
  customLabel,
  monthView,
  resultCount,
}: {
  visible: boolean;
  onClose: () => void;
  onEdit: (editor: FilterEditor) => void;
  filters: Filters;
  /** The applied range, when it is not one of the presets. */
  customLabel: string | null;
  monthView: boolean;
  /** null while results are still loading. */
  resultCount: number | null;
}) {
  const { quick, today } = filters;
  const preset = (p: DatePreset) => quick.date?.preset === p;
  const range = (startDate: Ymd, endDate: Ymd, p: DatePreset) => filters.setDate({ startDate, endDate, preset: p });
  const toggleType = (type: TransactionType) => filters.setType(quick.type === type ? null : type);
  const amountActive = quick.amountMinMinor !== null || quick.amountMaxMinor !== null;
  const paymentCount = quick.paymentMethods.length + Number(quick.paymentUnspecified);

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title="Filters"
      scroll
      rightAction={<SheetCloseButton onPress={onClose} />}
      footer={
        <View style={{ flexDirection: "row", gap: tokens.space[3] }}>
          <Button label="Clear" variant="secondary" style={{ flex: 1, width: undefined }} onPress={filters.clearAll} />
          <Button
            label={resultCount === null ? "Show results" : `Show ${resultCount} ${resultCount === 1 ? "result" : "results"}`}
            style={{ flex: 2, width: undefined }}
            onPress={onClose}
          />
        </View>
      }
    >
      <View style={{ borderRadius: tokens.radii.lg, borderWidth: 1, borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.surface }}>
        <SettingsRow icon="sparkles-outline" label="Describe your filter" value="Coffee over $5 last month" onPress={() => onEdit("describe")} />
      </View>

      <Group title="When">
        <FilterChip label="Today" active={preset("today")} onPress={() => range(today, today, "today")} />
        <FilterChip label="7 days" active={preset("7d")} onPress={() => range(addDaysYmd(today, -6), today, "7d")} />
        <FilterChip label="Month" active={monthView} onPress={() => range(startOfMonthYmd(today), endOfMonthYmd(today), "month")} />
        <FilterChip label="All" active={quick.date === null} onPress={() => filters.setDate(null)} />
        <FilterChip label={customLabel ?? "Custom dates"} icon="calendar-outline" active={customLabel !== null} onPress={() => onEdit("custom")} />
      </Group>

      <Group title="Type">
        <FilterChip label="Expenses" active={quick.type === "EXPENSE"} clearable onPress={() => toggleType("EXPENSE")} />
        <FilterChip label="Income" tone="income" active={quick.type === "INCOME"} clearable onPress={() => toggleType("INCOME")} />
      </Group>

      <View style={{ marginTop: tokens.space[5], marginHorizontal: -tokens.space[4] }}>
        <SettingsRow icon="grid-outline" label="Categories" value={count(quick.categoryIds.length)} onPress={() => onEdit("category")} />
        <SettingsRow icon="cash-outline" label="Amount" value={amountActive ? "Set" : "Any"} onPress={() => onEdit("amount")} />
        <SettingsRow icon="card-outline" label="Payment" value={count(paymentCount)} onPress={() => onEdit("payment")} />
        <SettingsRow icon="settings-outline" label="Advanced" value={hasAdvanced(filters.root)} onPress={() => onEdit("advanced")} />
      </View>
    </BottomSheetModal>
  );
}

const count = (n: number) => (n === 0 ? "Any" : `${n} selected`);
const hasAdvanced = (root: FilterRoot) => (hasAdvancedNodes(root) ? "Rules applied" : "Combine rules");

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: tokens.space[5] }}>
      <AppText variant="sm" tone="muted" style={{ marginBottom: tokens.space[2] }}>
        {title}
      </AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space[2] }}>{children}</View>
    </View>
  );
}

export default ActivityFilterSheet;
