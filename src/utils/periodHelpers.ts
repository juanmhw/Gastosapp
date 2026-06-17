import { Account, Transaction } from "../types.ts";

export function getStartOfWeek(d: Date): number {
  const date = new Date(d);
  const day = date.getDay();
  // Adjust to Monday: if Sunday (0) diff is -6, otherwise 1 - day
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(date.setDate(diff)).setHours(0, 0, 0, 0);
}

export function isTxInCurrentPeriod(txOccurredAt: string, frequency: Account["frequency"]): boolean {
  const today = new Date();
  const txDate = new Date(txOccurredAt);

  if (frequency === "daily") {
    return (
      today.getFullYear() === txDate.getFullYear() &&
      today.getMonth() === txDate.getMonth() &&
      today.getDate() === txDate.getDate()
    );
  }

  if (frequency === "weekly") {
    return getStartOfWeek(today) === getStartOfWeek(txDate);
  }

  if (frequency === "monthly") {
    return (
      today.getFullYear() === txDate.getFullYear() &&
      today.getMonth() === txDate.getMonth()
    );
  }

  if (frequency === "once") {
    return true; // Any transaction ever matches
  }

  return false;
}

export function getAccountCollectionTxForCurrentPeriod(
  account: Account,
  transactions: Transaction[]
): Transaction | undefined {
  return transactions.find((t) => {
    if (t.deleted || t.tipo !== "income" || t.account_id !== account.id) {
      return false;
    }
    return isTxInCurrentPeriod(t.occurred_at, account.frequency);
  });
}
