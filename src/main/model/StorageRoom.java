package main.model;

/**
 * Concept Demonstrated: Encapsulation
 * Represents a cold storage facility monitored by temperature sensors.
 */
public class StorageRoom {
    private String roomId;
    private String roomName;
    private double currentTemp;      // in Celsius
    private double safeTempLimit;    // maximum safe Celsius temperature
    private double capacityKg;

    public StorageRoom(String roomId, String roomName, double currentTemp, double safeTempLimit, double capacityKg) {
        this.roomId = roomId;
        this.roomName = roomName;
        this.currentTemp = currentTemp;
        this.safeTempLimit = safeTempLimit;
        this.capacityKg = capacityKg;
    }

    public String getRoomId() {
        return roomId;
    }

    public void setRoomId(String roomId) {
        this.roomId = roomId;
    }

    public String getRoomName() {
        return roomName;
    }

    public void setRoomName(String roomName) {
        this.roomName = roomName;
    }

    public double getCurrentTemp() {
        return currentTemp;
    }

    public void setCurrentTemp(double currentTemp) {
        this.currentTemp = currentTemp;
    }

    public double getSafeTempLimit() {
        return safeTempLimit;
    }

    public void setSafeTempLimit(double safeTempLimit) {
        this.safeTempLimit = safeTempLimit;
    }

    public double getCapacityKg() {
        return capacityKg;
    }

    public void setCapacityKg(double capacityKg) {
        this.capacityKg = capacityKg;
    }

    /**
     * Checks if room temperature has breached safe limits.
     */
    public boolean isTemperatureUnsafe() {
        return this.currentTemp > this.safeTempLimit;
    }

    @Override
    public String toString() {
        String status = isTemperatureUnsafe() ? "ALERT (UNSAFE)" : "NORMAL";
        return String.format("[Room] ID: %-5s | Name: %-25s | Temp: %5.1f°C | Limit: %5.1f°C | Status: %s | Capacity: %.0f kg",
                roomId, roomName, currentTemp, safeTempLimit, status, capacityKg);
    }
}
