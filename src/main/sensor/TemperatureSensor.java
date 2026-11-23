package main.sensor;

import main.model.StorageRoom;
import java.util.Random;

/**
 * Concept Demonstrated: Encapsulation & Simulation
 * Simulates temperature sensor telemetry without physical hardware.
 */
public class TemperatureSensor {
    private final Random random = new Random();

    /**
     * Simulates reading a room's ambient temperature with slight natural fluctuation (+/- 0.3°C).
     */
    public double readFluctuatedTemperature(StorageRoom room) {
        double delta = (random.nextDouble() - 0.5) * 0.6; // between -0.3 and +0.3
        double newTemp = Math.round((room.getCurrentTemp() + delta) * 10.0) / 10.0;
        return newTemp;
    }

    /**
     * Simulates a cooling compressor failure / thermal breach event.
     */
    public double simulateOverheat(StorageRoom room) {
        // Force temperature above safe limit
        return Math.round((room.getSafeTempLimit() + 2.5 + (random.nextDouble() * 2.0)) * 10.0) / 10.0;
    }
}
