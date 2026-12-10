package com.meridian.finance;

/**
 * Aggregated dashboard KPI summary computed from user transactions.
 */
public final class DashboardTotals {
  private final double totalIncome;
  private final double totalExpenses;
  private final double netBalance;
  private final double savingsRate;
  private final int transactionCount;

  public DashboardTotals(
      double totalIncome,
      double totalExpenses,
      double netBalance,
      double savingsRate,
      int transactionCount) {
    this.totalIncome = totalIncome;
    this.totalExpenses = totalExpenses;
    this.netBalance = netBalance;
    this.savingsRate = savingsRate;
    this.transactionCount = transactionCount;
  }

  public double getTotalIncome() {
    return totalIncome;
  }

  public double getTotalExpenses() {
    return totalExpenses;
  }

  public double getNetBalance() {
    return netBalance;
  }

  public double getSavingsRate() {
    return savingsRate;
  }

  public int getTransactionCount() {
    return transactionCount;
  }

  @Override
  public String toString() {
    return String.format(
        "DashboardTotals{income=%.2f, expenses=%.2f, netBalance=%.2f, savingsRate=%.1f%%, count=%d}",
        totalIncome, totalExpenses, netBalance, savingsRate, transactionCount);
  }
}
