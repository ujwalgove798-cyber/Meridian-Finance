package com.meridian.finance;

/**
 * Budget utilization status thresholds matching the Meridian Finance dashboard.
 */
public enum BudgetStatus {
  ON_TRACK("on_track"),
  NEAR_LIMIT("near_limit"),
  OVER_BUDGET("over_budget");

  private final String value;

  BudgetStatus(String value) {
    this.value = value;
  }

  public String getValue() {
    return value;
  }
}
