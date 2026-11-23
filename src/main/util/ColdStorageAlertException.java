package main.util;

/**
 * Concept Demonstrated: Custom Exception Handling
 * Thrown when cold storage room temperatures breach maximum safe limits.
 */
public class ColdStorageAlertException extends Exception {
    private String roomId;
    private double currentTemp;
    private double safeLimit;

    public ColdStorageAlertException(String roomId, double currentTemp, double safeLimit) {
        super(String.format("CRITICAL TEMP ALERT in Room %s! Current: %.1f°C exceeds Safe Limit: %.1f°C",
                roomId, currentTemp, safeLimit));
        this.roomId = roomId;
        this.currentTemp = currentTemp;
        this.safeLimit = safeLimit;
    }

    public String getRoomId() {
        return roomId;
    }

    public double getCurrentTemp() {
        return currentTemp;
    }

    public double getSafeLimit() {
        return safeLimit;
    }
}
