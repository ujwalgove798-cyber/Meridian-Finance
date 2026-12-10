package com.meridian.finance;

import java.time.YearMonth;
import java.time.format.DateTimeParseException;

/**
 * Immutable monthly budget model mirroring users/{uid}/budgets/{budgetId} in Firestore.
 */
public final class Budget {
  public static final double MAX_LIMIT = 100_000_000.0;

  private final String id;
  private final String userId;
  private final String category;
  private final double limit;
  private final YearMonth period;

  public Budget(String id, String userId, String category, double limit, String periodStr) {
    if (id == null || id.trim().isEmpty()) {
      throw new IllegalArgumentException("Budget id cannot be empty.");
    }
    if (userId == null || userId.trim().isEmpty()) {
      throw new IllegalArgumentException("User id cannot be empty.");
    }
    this.id = id.trim();
    this.userId = userId.trim();

    String trimmedCategory = category == null ? "" : category.trim();
    if (trimmedCategory.isEmpty() || trimmedCategory.length() > 40) {
      throw new IllegalArgumentException("Category must be between 1 and 40 characters.");
    }
    this.category = trimmedCategory;

    if (!Double.isFinite(limit) || limit <= 0.0 || limit > MAX_LIMIT) {
      throw new IllegalArgumentException("Budget limit must be positive and up to 100,000,000.");
    }
    this.limit = Math.round(limit * 100.0) / 100.0;

    if (periodStr == null) {
      throw new IllegalArgumentException("Budget period cannot be null.");
    }
    try {
      this.period = YearMonth.parse(periodStr.trim());
    } catch (DateTimeParseException ex) {
      throw new IllegalArgumentException("Period must follow YYYY-MM format: " + periodStr, ex);
    }
  }

  public String getId() {
    return id;
  }

  public String getUserId() {
    return userId;
  }

  public String getCategory() {
    return category;
  }

  public double getLimit() {
    return limit;
  }

  public YearMonth getPeriod() {
    return period;
  }

  public String getPeriodString() {
    return period.toString();
  }

  @Override
  public String toString() {
    return String.format(
        "Budget{id='%s', category='%s', limit=%.2f, period=%s}",
        id, category, limit, period);
  }
}
