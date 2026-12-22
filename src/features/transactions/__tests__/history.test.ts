import type { Transaction } from "../model";
import { frequentCategoryIds, usedPaymentMethods } from "../history";

const tx = (categoryId: string, paymentMethod: Transaction["paymentMethod"] = null, type: Transaction["type"] = "EXPENSE") =>
  ({ categoryId, paymentMethod, type }) as Transaction;

it("ranks categories by use within one direction, newest first on a tie", () => {
  expect(frequentCategoryIds([tx("bus"), tx("food"), tx("food"), tx("pay", null, "INCOME"), tx("rent")], "EXPENSE")).toEqual(["food", "bus", "rent"]);
});

it("offers only payment methods that were used, and cash before any history", () => {
  expect(usedPaymentMethods([tx("a", "CARD"), tx("a", "CASH"), tx("a", "CASH"), tx("a")])).toEqual(["CASH", "CARD"]);
  expect(usedPaymentMethods([tx("a")])).toEqual(["CASH"]);
});
