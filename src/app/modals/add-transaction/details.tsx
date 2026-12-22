import { withBookScope } from "@/features/books/ui/BookScope";
import { useCallback, useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { parseISO } from "date-fns";

import { tokens } from "@/shared/ui/theme/tokens";
import { useBooksStore } from "@/features/books/store";
import { useBookCurrency } from "@/features/books/useBookCurrency";
import { useCategoriesStore } from "@/features/categories/store";
import { useAddTransactionDraftStore } from "@/features/transactions/addDraftStore";
import { createTransaction } from "@/features/transactions/actions";
import { frequentCategoryIds, usedPaymentMethods } from "@/features/transactions/history";
import { useRecentTransactions } from "@/features/transactions/queries";
import { HISTORY_ROWS } from "@/features/review/useDuePayments";
import { PaymentMethodPicker } from "@/features/transactions/ui/PaymentMethodPicker";
import { getApiErrorMessage } from "@/shared/api/errors";
import { formatCurrency, parseAmountToMinor } from "@/shared/utils/formatCurrency";

import { AppText } from "@/shared/ui/components/AppText";
import { Button, LinkButton } from "@/shared/ui/components/Button";
import { FlowHeader } from "@/shared/ui/components/FlowHeader";
import { FilterChip } from "@/shared/ui/components/FilterChip";
import { useScrollToError } from "@/shared/ui/utils/useScrollToError";
import { FormField } from "@/shared/ui/components/FormField";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { MoneyAmount } from "@/shared/ui/components/MoneyAmount";
import { useScreenPaddingX, Container } from "@/shared/ui/components/Screen";
import { Icon } from "@/shared/ui/components/Icon";
import { DateTimeField } from "@/shared/ui/components/DateTimeField";

const TITLE_MAX = 120;
const NOTE_MAX = 280;
const QUICK_CATEGORIES = 4;

function parseWhen(iso: string) {
  try {
    const d = parseISO(iso);
    if (Number.isNaN(d.getTime())) return new Date();
    return d;
  } catch {
    return new Date();
  }
}

/** Step 2 of 2: title and category are needed; when, payment and note have defaults or are optional. */
function AddTransactionDetails() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const paddingX = useScreenPaddingX();

  const books = useBooksStore((s) => s.books);
  const selectedBookId = useBooksStore((s) => s.selectedBookId);

  const categories = useCategoriesStore((s) => s.categories);
  const loadCategories = useCategoriesStore((s) => s.loadCategories);
  const consumeLastCreatedCategoryId = useCategoriesStore((s) => s.consumeLastCreatedCategoryId);

  const amount = useAddTransactionDraftStore((s) => s.amount);
  const kind = useAddTransactionDraftStore((s) => s.kind);
  const title = useAddTransactionDraftStore((s) => s.title);
  const note = useAddTransactionDraftStore((s) => s.note);
  const categoryId = useAddTransactionDraftStore((s) => s.categoryId);
  const categoryName = useAddTransactionDraftStore((s) => s.categoryName);
  const occurredAt = useAddTransactionDraftStore((s) => s.occurredAt);
  const paymentMethod = useAddTransactionDraftStore((s) => s.paymentMethod);
  const idempotencyKey = useAddTransactionDraftStore((s) => s.idempotencyKey);
  const draftBookId = useAddTransactionDraftStore((s) => s.bookId);

  const setTitle = useAddTransactionDraftStore((s) => s.setTitle);
  const setNote = useAddTransactionDraftStore((s) => s.setNote);
  const setCategory = useAddTransactionDraftStore((s) => s.setCategory);
  const setOccurredAt = useAddTransactionDraftStore((s) => s.setOccurredAt);
  const setPaymentMethod = useAddTransactionDraftStore((s) => s.setPaymentMethod);

  const occurredAtDate = useMemo(() => parseWhen(occurredAt), [occurredAt]);
  const onOccurredAtChange = useCallback(
    (next: Date) => setOccurredAt(next.toISOString()),
    [setOccurredAt]
  );

  const [attempted, setAttempted] = useState(false);
  const { ref: scrollRef, mark, scrollToError } = useScrollToError();
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [noteOpen, setNoteOpen] = useState(Boolean(note));

  const bookId = draftBookId || selectedBookId;
  const selectedBook = books.find((b) => b.id === bookId) ?? null;
  const currency = useBookCurrency(bookId);
  const amountMinor = useMemo(() => parseAmountToMinor(amount, currency), [amount, currency]);

  // Re-fetch on entry so a category added on another device (or created while
  // the local cache was stale) is selectable without leaving the flow.
  useEffect(() => {
    if (!bookId) return;
    loadCategories(bookId).catch(() => {});
  }, [bookId, loadCategories]);

  // Pick up a category created from the full browser and select it here.
  useFocusEffect(
    useCallback(() => {
      const createdId = consumeLastCreatedCategoryId();
      if (!createdId) return;
      const created = categories.find((c) => c.id === createdId);
      if (created) setCategory(created.id, created.name);
    }, [categories, consumeLastCreatedCategoryId, setCategory])
  );

  const options = useMemo(
    () => categories.filter((c) => c.bookId === bookId && c.type === kind && !c.isDisabled),
    [categories, bookId, kind]
  );

  const history = useRecentTransactions(HISTORY_ROWS, bookId || undefined).data;
  const paymentMethods = useMemo(() => usedPaymentMethods(history ?? []), [history]);
  const quickCategories = useMemo(() => {
    const rank = new Map(frequentCategoryIds(history ?? [], kind).map((id, i) => [id, i]));
    const top = [...options].sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) || 0).slice(0, QUICK_CATEGORIES);
    // A choice made in the full list stays visible here.
    const chosen = options.find((c) => c.id === categoryId);
    return chosen && !top.includes(chosen) ? [chosen, ...top.slice(0, QUICK_CATEGORIES - 1)] : top;
  }, [categoryId, history, kind, options]);

  // From Review there is no amount screen behind this one to go back to.
  const { from } = useLocalSearchParams<{ from?: string }>();
  const editAmount = () =>
    from === "review" ? router.replace({ pathname: "/modals/add-transaction", params: { keep: "1" } }) : router.back();

  const canSave = Boolean(title.trim()) && amountMinor !== null && amountMinor > 0 && Boolean(categoryId) && Boolean(selectedBook);

  const onSave = async () => {
    // Guarding on `isSaving` is what stops a double submit: the request is
    // idempotent server-side, but a second tap must not start a second one.
    if (isSaving) return;
    if (!canSave || amountMinor === null) {
      setAttempted(true);
      scrollToError(title.trim() ? "category" : "title");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      return;
    }

    setIsSaving(true);
    setSubmitError("");
    try {
      // Create + centralised invalidation (search, analyze, balance, summary, ...). The draft's
      // idempotency key makes a double submit a replay, not a second row.
      const created = await createTransaction(bookId, idempotencyKey, {
        type: kind,
        amountMinor,
        categoryId: categoryId as string,
        title: title.trim() || undefined,
        note: note.trim() || undefined,
        // Unpicked stays unspecified (omitted), never a fabricated CASH.
        paymentMethod: paymentMethod ?? undefined,
        occurredAt,
      });
      // null = the account changed while this was in flight; the result is not ours to show.
      if (!created) return;

      router.replace({
        pathname: "/modals/add-transaction/success",
        params: {
          amount,
          kind,
          title: title.trim(),
          categoryId,
          categoryName,
          note: note.trim(),
          bookId,
          occurredAt,
          currency,
        },
      });
    } catch (err) {
      setSubmitError(getApiErrorMessage(err, "Could not save transaction."));
      setIsSaving(false);
    }
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: tokens.colors.app,
        paddingTop: insets.top + tokens.layout.screenPadTop,
      }}
    >
    <Container width="form" style={{ flex: 1 }}>

        <View style={{ paddingHorizontal: paddingX }}>
          <FlowHeader
            title="New transaction"
            subtitle="Step 2 of 2"
            onBack={() => router.back()}
            step={2}
            totalSteps={2}
          />
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={insets.top + 24}
        >
          <ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            contentContainerStyle={{
              paddingHorizontal: paddingX,
              paddingTop: tokens.space[6],
              paddingBottom: tokens.space[7],
            }}
          >
            {/* Tapping returns to step 1, so there is exactly one place a number can be typed. */}
            <HapticPressable
              onPress={editAmount}
              haptic="none"
              pressScale={0.995}
              accessibilityRole="button"
              accessibilityLabel="Edit amount"
              style={{ flexDirection: "row", alignItems: "center", gap: tokens.space[3], minHeight: tokens.layout.minTap }}
            >
              <MoneyAmount
                value={amountMinor === null ? "Invalid amount" : formatCurrency(amountMinor, currency)}
                kind={kind}
                size="3xl"
                style={{ flexShrink: 1 }}
              />
              <Icon name="pencil" size={tokens.icon.chip} color={tokens.colors.muted} />
            </HapticPressable>

            <View onLayout={mark("title")}>
              <FormField
                label="Title"
                value={title}
                onChangeText={setTitle}
                placeholder="Light bill, coffee, rent"
                maxLength={TITLE_MAX}
                autoCapitalize="sentences"
                autoFocus={!title}
                returnKeyType="done"
                error={attempted && !title.trim() ? "Add a title." : undefined}
                containerStyle={{ marginTop: tokens.space[5] }}
              />
            </View>

            {/* The four most used, then everything else (and creating one) behind "All". */}
            <View style={{ marginTop: tokens.space[6] }} onLayout={mark("category")}>
              <AppText variant="xs" tone="muted" style={{ marginBottom: tokens.space[2] }}>
                Category
              </AppText>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space[2] }}>
                {quickCategories.map((c) => (
                  <FilterChip
                    key={c.id}
                    label={c.name}
                    icon={c.icon}
                    active={c.id === categoryId}
                    // Picking a category commits a choice, so it ticks.
                    role="category"
                    onPress={() => setCategory(c.id, c.name)}
                  />
                ))}
                {options.length > quickCategories.length ? (
                  <FilterChip label={`All ${options.length}`} icon="grid-outline" active={false} onPress={() => router.push("/modals/add-transaction/category")} />
                ) : null}
                <FilterChip
                  label="New category"
                  icon="add"
                  active={false}
                  onPress={() => router.push({ pathname: "/modals/category-editor", params: { origin: "add-transaction" } })}
                />
              </View>
              {attempted && !categoryId ? (
                <AppText variant="sm" tone="danger" style={{ marginTop: tokens.space[2] }}>
                  Choose a category before saving.
                </AppText>
              ) : null}
            </View>

            <DateTimeField mode="datetime" label="Date and time" value={occurredAtDate} onChange={onOccurredAtChange} style={{ marginTop: tokens.space[6] }} />

            <View style={{ marginTop: tokens.space[6] }}>
              <AppText variant="xs" tone="muted" style={{ marginBottom: tokens.space[2] }}>
                Payment, optional
              </AppText>
              <PaymentMethodPicker value={paymentMethod} onChange={setPaymentMethod} used={paymentMethods} />
            </View>

            {noteOpen ? (
              <FormField
                label="Note"
                hint="Optional"
                value={note}
                onChangeText={(next) => setNote(next.slice(0, NOTE_MAX))}
                placeholder="Anything worth remembering"
                multiline
                showCount
                autoFocus={!note}
                maxLength={NOTE_MAX}
                containerStyle={{ marginTop: tokens.space[6] }}
              />
            ) : (
              <View style={{ marginTop: tokens.space[4] }}>
                <LinkButton label="Add a note" tone="muted" onPress={() => setNoteOpen(true)} />
              </View>
            )}
          </ScrollView>

          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: tokens.colors.divider,
              backgroundColor: tokens.colors.app,
              paddingHorizontal: paddingX,
              paddingTop: tokens.space[4],
              paddingBottom: insets.bottom + tokens.space[4],
            }}
          >
            {/* In the footer, not the scroll body: a failed save is never off-screen, and the draft above is untouched. */}
            {submitError ? (
              <AppText variant="sm" tone="danger" role="alert" style={{ marginBottom: tokens.space[3] }}>
                {submitError} Your entries are kept - try again.
              </AppText>
            ) : null}
            <Button
              label={isSaving ? "Saving…" : "Save transaction"}
              onPress={onSave}
              loading={isSaving}
              disabled={isSaving}
              size="lg"
            />
          </View>
        </KeyboardAvoidingView>
    </Container>
    </View>
  );
}

export default withBookScope(AddTransactionDetails);
