package com.meridian.finance;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

/**
 * Standalone Java verification runner and demo CLI for the Meridian Finance calculation engine.
 */
public final class MeridianFinanceRunner {
  private MeridianFinanceRunner() {}

  public static void main(String[] args) {
    String userId = "demo-user-001";

    List<Transaction> ledger =
        Arrays.asList(
            new Transaction(
                "tx-1",
                userId,
                TransactionType.INCOME,
                "Monthly Salary",
                5000.00,
                "Salary",
                "2026-12-01",
                "Primary payroll deposit"),
            new Transaction(
                "tx-2",
                userId,
                TransactionType.EXPENSE,
                "Apartment Rent",
                1600.00,
                "Housing",
                "2026-12-02",
                "December rent"),
            new Transaction(
                "tx-3",
                userId,
                TransactionType.EXPENSE,
                "Team Lunch",
                100.00,
                "Dining",
                "2026-12-05",
                "Lunch test transaction"),
            new Transaction(
                "tx-4",
                userId,
                TransactionType.EXPENSE,
                "Weekly Groceries",
                450.00,
                "Groceries",
                "2026-12-06",
                "Fresh produce and pantry"));

    List<Budget> budgets =
        Arrays.asList(
            new Budget("b-1", userId, "Housing", 1600.00, "2026-12"),
            new Budget("b-2", userId, "Dining", 120.00, "2026-12"),
            new Budget("b-3", userId, "Groceries", 700.00, "2026-12"));

    DashboardTotals totals = FinanceCalculator.calculateDashboardTotals(ledger);
    requireClose(totals.getTotalIncome(), 5000.00, "Total income mismatch");
    requireClose(totals.getTotalExpenses(), 2150.00, "Total expenses mismatch");
    requireClose(totals.getNetBalance(), 2850.00, "Net balance mismatch");
    requireClose(totals.getSavingsRate(), 57.0, "Savings rate mismatch");
    require(totals.getTransactionCount() == 4, "Transaction count mismatch");

    List<BudgetProgress> progress = FinanceCalculator.calculateBudgetProgress(budgets, ledger);
    require(progress.size() == 3, "Budget progress count mismatch");
    require(
        progress.get(0).getBudget().getCategory().equals("Housing")
            && progress.get(0).getStatus() == BudgetStatus.NEAR_LIMIT,
        "Housing budget should be NEAR_LIMIT at 100%");
    require(
        progress.get(1).getBudget().getCategory().equals("Dining")
            && progress.get(1).getStatus() == BudgetStatus.NEAR_LIMIT,
        "Dining budget should be NEAR_LIMIT at 83.3%");
    require(
        progress.get(2).getBudget().getCategory().equals("Groceries")
            && progress.get(2).getStatus() == BudgetStatus.ON_TRACK,
        "Groceries budget should be ON_TRACK");

    Map<String, Double> categoryExpenses = FinanceCalculator.calculateCategoryExpenses(ledger);
    requireClose(categoryExpenses.get("Housing"), 1600.00, "Housing total mismatch");
    requireClose(categoryExpenses.get("Dining"), 100.00, "Dining total mismatch");

    List<Transaction> diningFiltered =
        FinanceCalculator.filterTransactions(
            ledger, TransactionType.EXPENSE, "Dining", "2026-12", "lunch");
    require(diningFiltered.size() == 1, "Filtered dining transaction count mismatch");

    boolean rejectedInvalidAmount = false;
    try {
      new Transaction(
          "tx-bad",
          userId,
          TransactionType.EXPENSE,
          "Invalid",
          -25.00,
          "Dining",
          "2026-12-06",
          "");
    } catch (IllegalArgumentException expected) {
      rejectedInvalidAmount = true;
    }
    require(rejectedInvalidAmount, "Negative transaction amount must be rejected");

    System.out.println("Meridian Finance Java Engine Verified:");
    System.out.println("  " + totals);
    for (BudgetProgress item : progress) {
      System.out.println("  " + item);
    }
  }

  private static void require(boolean condition, String message) {
    if (!condition) {
      throw new AssertionError(message);
    }
  }

  private static void requireClose(double actual, double expected, String message) {
    if (Math.abs(actual - expected) > 0.001) {
      throw new AssertionError(message + " (expected=" + expected + ", actual=" + actual + ")");
    }
  }
}
