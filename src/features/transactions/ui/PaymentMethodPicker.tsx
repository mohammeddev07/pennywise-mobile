import { useState } from "react";
import { View } from "react-native";

import { FilterChip } from "@/shared/ui/components/FilterChip";
import { tokens } from "@/shared/ui/theme/tokens";
import { PAYMENT_OPTIONS } from "../filterModel";
import type { PaymentMethod } from "../model";

/**
 * The server's fixed payment methods as chips. Optional by design: nothing is
 * preselected, and pressing the selected chip clears it back to `null`.
 *
 * With `used`, only methods from the book's history show; "Add", or a long press on
 * any chip, reveals the rest.
 */
export function PaymentMethodPicker({
  value,
  onChange,
  used,
}: {
  value: PaymentMethod | null;
  onChange: (next: PaymentMethod | null) => void;
  used?: PaymentMethod[];
}) {
  const [showAll, setShowAll] = useState(!used);
  const options = showAll ? PAYMENT_OPTIONS : PAYMENT_OPTIONS.filter((o) => used?.includes(o.value) || o.value === value);

  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space[2] }}>
      {options.map((option) => {
        const active = value === option.value;
        return (
          <FilterChip
            key={option.value}
            label={option.label}
            active={active}
            clearable
            role="category"
            onPress={() => onChange(active ? null : option.value)}
            onLongPress={() => setShowAll(true)}
          />
        );
      })}
      {options.length < PAYMENT_OPTIONS.length ? <FilterChip label="Add" icon="add" active={false} onPress={() => setShowAll(true)} /> : null}
    </View>
  );
}
