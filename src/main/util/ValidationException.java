package main.util;

/**
 * Concept Demonstrated: Custom Exception Handling
 * Thrown when user inputs invalid dates, negative quantities, or empty fields.
 */
public class ValidationException extends Exception {
    public ValidationException(String message) {
        super(message);
    }
}
