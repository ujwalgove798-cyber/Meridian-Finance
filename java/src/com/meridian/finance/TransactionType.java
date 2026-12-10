package com.meridian.finance;

/**
 * Supported ledger entry types matching the Meridian Finance Firestore schema.
 */
public enum TransactionType {
  INCOME("income"),
  EXPENSE("expense");

  private final String value;

  TransactionType(String value) {
    this.value = value;
  }

  public String getValue() {
    return value;
  }

  public static TransactionType fromString(String raw) {
    if (raw == null) {
      throw new IllegalArgumentException("Transaction type cannot be null.");
    }
    String normalized = raw.trim().toLowerCase();
    for (TransactionType type : values()) {
      if (type.value.equals(normalized)) {
        return type;
      }
    }
    throw new IllegalArgumentException("Unsupported transaction type: " + raw);
  }
}
