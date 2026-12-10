package com.meridian.finance;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Objects;

/**
 * Immutable transaction model mirroring users/{uid}/transactions/{transactionId} in Firestore.
 */
public final class Transaction {
  public static final double MAX_AMOUNT = 100_000_000.0;

  private final String id;
  private final String userId;
  private final TransactionType type;
  private final String title;
  private final double amount;
  private final String category;
  private final LocalDate date;
  private final String notes;

  public Transaction(
      String id,
      String userId,
      TransactionType type,
      String title,
      double amount,
      String category,
      String dateIso,
      String notes) {
    this.id = requireNonBlank(id, "Transaction id");
    this.userId = requireNonBlank(userId, "User id");
    this.type = Objects.requireNonNull(type, "Transaction type cannot be null.");

    String trimmedTitle = title == null ? "" : title.trim();
    if (trimmedTitle.isEmpty() || trimmedTitle.length() > 100) {
      throw new IllegalArgumentException("Title must be between 1 and 100 characters.");
    }
    this.title = trimmedTitle;

    if (!Double.isFinite(amount) || amount <= 0.0 || amount > MAX_AMOUNT) {
      throw new IllegalArgumentException("Amount must be positive and up to 100,000,000.");
    }
    this.amount = Math.round(amount * 100.0) / 100.0;

    String trimmedCategory = category == null ? "" : category.trim();
    if (trimmedCategory.isEmpty() || trimmedCategory.length() > 40) {
      throw new IllegalArgumentException("Category must be between 1 and 40 characters.");
    }
    this.category = trimmedCategory;

    if (dateIso == null) {
      throw new IllegalArgumentException("Date cannot be null.");
    }
    try {
      this.date = LocalDate.parse(dateIso.trim());
    } catch (DateTimeParseException ex) {
      throw new IllegalArgumentException("Date must follow YYYY-MM-DD format: " + dateIso, ex);
    }

    String trimmedNotes = notes == null ? "" : notes.trim();
    if (trimmedNotes.length() > 300) {
      throw new IllegalArgumentException("Notes cannot exceed 300 characters.");
    }
    this.notes = trimmedNotes;
  }

  private static String requireNonBlank(String value, String fieldName) {
    if (value == null || value.trim().isEmpty()) {
      throw new IllegalArgumentException(fieldName + " cannot be empty.");
    }
    return value.trim();
  }

  public String getId() {
    return id;
  }

  public String getUserId() {
    return userId;
  }

  public TransactionType getType() {
    return type;
  }

  public String getTitle() {
    return title;
  }

  public double getAmount() {
    return amount;
  }

  public String getCategory() {
    return category;
  }

  public LocalDate getDate() {
    return date;
  }

  public String getDateIso() {
    return date.toString();
  }

  public String getPeriod() {
    return date.toString().substring(0, 7);
  }

  public String getNotes() {
    return notes;
  }

  @Override
  public String toString() {
    return String.format(
        "Transaction{id='%s', type=%s, title='%s', amount=%.2f, category='%s', date=%s}",
        id, type.getValue(), title, amount, category, date);
  }
}
