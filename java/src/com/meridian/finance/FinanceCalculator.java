package com.meridian.finance;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Pure Java calculation engine mirroring src/utils/financeCalculations.ts.
 */
public final class FinanceCalculator {
  private FinanceCalculator() {}

  public static DashboardTotals calculateDashboardTotals(List<Transaction> transactions) {
    if (transactions == null || transactions.isEmpty()) {
      return new DashboardTotals(0.0, 0.0, 0.0, 0.0, 0);
    }

    double totalIncome = 0.0;
    double totalExpenses = 0.0;

    for (Transaction tx : transactions) {
      if (tx == null) {
        continue;
      }
      if (tx.getType() == TransactionType.INCOME) {
        totalIncome += tx.getAmount();
      } else if (tx.getType() == TransactionType.EXPENSE) {
        totalExpenses += tx.getAmount();
      }
    }

    double roundedIncome = roundToCents(totalIncome);
    double roundedExpenses = roundToCents(totalExpenses);
    double netBalance = roundToCents(roundedIncome - roundedExpenses);
    double savingsRate =
        roundedIncome > 0.0
            ? roundToOneDecimal(((roundedIncome - roundedExpenses) / roundedIncome) * 100.0)
            : 0.0;

    return new DashboardTotals(
        roundedIncome, roundedExpenses, netBalance, savingsRate, transactions.size());
  }

  public static List<BudgetProgress> calculateBudgetProgress(
      List<Budget> budgets, List<Transaction> transactions) {
    if (budgets == null || budgets.isEmpty()) {
      return Collections.emptyList();
    }

    List<Transaction> safeTransactions =
        transactions == null ? Collections.emptyList() : transactions;
    List<BudgetProgress> progressList = new ArrayList<>();

    for (Budget budget : budgets) {
      if (budget == null) {
        continue;
      }
      double spent = 0.0;
      for (Transaction tx : safeTransactions) {
        if (tx != null
            && tx.getType() == TransactionType.EXPENSE
            && tx.getCategory().equals(budget.getCategory())
            && tx.getPeriod().equals(budget.getPeriodString())) {
          spent += tx.getAmount();
        }
      }

      double roundedSpent = roundToCents(spent);
      double remaining = roundToCents(budget.getLimit() - roundedSpent);
      double utilizationPercent =
          budget.getLimit() > 0.0
              ? roundToOneDecimal((roundedSpent / budget.getLimit()) * 100.0)
              : 0.0;

      BudgetStatus status = BudgetStatus.ON_TRACK;
      if (roundedSpent > budget.getLimit()) {
        status = BudgetStatus.OVER_BUDGET;
      } else if (utilizationPercent >= 80.0) {
        status = BudgetStatus.NEAR_LIMIT;
      }

      progressList.add(
          new BudgetProgress(budget, roundedSpent, remaining, utilizationPercent, status));
    }

    progressList.sort(
        Comparator.comparingDouble(BudgetProgress::getUtilizationPercent).reversed());
    return progressList;
  }

  public static Map<String, Double> calculateCategoryExpenses(List<Transaction> transactions) {
    if (transactions == null || transactions.isEmpty()) {
      return Collections.emptyMap();
    }

    Map<String, Double> totals = new LinkedHashMap<>();
    for (Transaction tx : transactions) {
      if (tx != null && tx.getType() == TransactionType.EXPENSE) {
        totals.merge(tx.getCategory(), tx.getAmount(), Double::sum);
      }
    }

    List<Map.Entry<String, Double>> entries = new ArrayList<>(totals.entrySet());
    entries.sort((a, b) -> Double.compare(b.getValue(), a.getValue()));

    Map<String, Double> sorted = new LinkedHashMap<>();
    for (Map.Entry<String, Double> entry : entries) {
      sorted.put(entry.getKey(), roundToCents(entry.getValue()));
    }
    return sorted;
  }

  public static List<Transaction> filterTransactions(
      List<Transaction> transactions,
      TransactionType typeFilter,
      String categoryFilter,
      String periodFilter,
      String searchText) {
    if (transactions == null || transactions.isEmpty()) {
      return Collections.emptyList();
    }

    String query = searchText == null ? "" : searchText.trim().toLowerCase();
    List<Transaction> filtered = new ArrayList<>();

    for (Transaction tx : transactions) {
      if (tx == null) {
        continue;
      }
      if (typeFilter != null && tx.getType() != typeFilter) {
        continue;
      }
      if (categoryFilter != null
          && !categoryFilter.trim().isEmpty()
          && !categoryFilter.equalsIgnoreCase("all")
          && !tx.getCategory().equals(categoryFilter)) {
        continue;
      }
      if (periodFilter != null
          && !periodFilter.trim().isEmpty()
          && !periodFilter.equalsIgnoreCase("all")
          && !tx.getPeriod().equals(periodFilter)) {
        continue;
      }
      if (!query.isEmpty()) {
        String haystack =
            (tx.getTitle() + " " + tx.getCategory() + " " + tx.getNotes()).toLowerCase();
        if (!haystack.contains(query)) {
          continue;
        }
      }
      filtered.add(tx);
    }

    filtered.sort(
        Comparator.comparing(Transaction::getDate)
            .reversed()
            .thenComparing(Transaction::getTitle, Comparator.reverseOrder()));
    return filtered;
  }

  private static double roundToCents(double value) {
    return Math.round(value * 100.0) / 100.0;
  }

  private static double roundToOneDecimal(double value) {
    return Math.round(value * 10.0) / 10.0;
  }
}
