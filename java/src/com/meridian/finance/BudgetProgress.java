package com.meridian.finance;

import java.util.Objects;

/**
 * Computed budget utilization metrics for a category and month.
 */
public final class BudgetProgress {
  private final Budget budget;
  private final double spent;
  private final double remaining;
  private final double utilizationPercent;
  private final BudgetStatus status;

  public BudgetProgress(
      Budget budget,
      double spent,
      double remaining,
      double utilizationPercent,
      BudgetStatus status) {
    this.budget = Objects.requireNonNull(budget, "Budget cannot be null.");
    this.spent = spent;
    this.remaining = remaining;
    this.utilizationPercent = utilizationPercent;
    this.status = Objects.requireNonNull(status, "Budget status cannot be null.");
  }

  public Budget getBudget() {
    return budget;
  }

  public double getSpent() {
    return spent;
  }

  public double getRemaining() {
    return remaining;
  }

  public double getUtilizationPercent() {
    return utilizationPercent;
  }

  public BudgetStatus getStatus() {
    return status;
  }

  @Override
  public String toString() {
    return String.format(
        "BudgetProgress{category='%s', period=%s, spent=%.2f, limit=%.2f, utilization=%.1f%%, status=%s}",
        budget.getCategory(),
        budget.getPeriodString(),
        spent,
        budget.getLimit(),
        utilizationPercent,
        status.getValue());
  }
}
