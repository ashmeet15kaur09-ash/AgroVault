package main.model;

import java.util.Comparator;

/**
 * Concept Demonstrated: Comparator Interface
 * Explicit comparator used to sort produce batches by earliest expiry date.
 * Demonstrates the distinction between Comparable (natural order) and Comparator (custom ordering strategy).
 */
public class ProduceExpiryComparator implements Comparator<ProduceBatch> {

    @Override
    public int compare(ProduceBatch b1, ProduceBatch b2) {
        // First compare by expiry date (earliest first)
        int dateComparison = b1.getExpiryDate().compareTo(b2.getExpiryDate());
        if (dateComparison != 0) {
            return dateComparison;
        }
        // Secondary tie-breaker: batch with smaller remaining quantity to clear fragmented stock
        return Double.compare(b1.getQuantityKg(), b2.getQuantityKg());
    }
}
