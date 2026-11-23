package main.util;

/**
 * Concept Demonstrated: Custom Exception Handling
 * Thrown when requested crop stock is insufficient to fulfill a bulk order.
 */
public class InsufficientStockException extends Exception {
    public InsufficientStockException(String message) {
        super(message);
    }
}
