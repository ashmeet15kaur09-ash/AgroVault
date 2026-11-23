package main.sensor;

import main.dao.ProduceBatchDAO;
import main.dao.StorageRoomDAO;
import main.model.StorageRoom;
import main.util.ColdStorageAlertException;

import java.util.List;

/**
 * Concepts Demonstrated: Multithreading (implements Runnable), Custom Exceptions, Encapsulation.
 * Monitors cold storage rooms in an independent background thread and triggers automated stock evacuation.
 */
public class ColdStorageMonitor implements Runnable {

    private final StorageRoomDAO roomDAO;
    private final ProduceBatchDAO batchDAO;
    private final TemperatureSensor sensor;
    private volatile boolean running = true;
    private Thread workerThread;

    public ColdStorageMonitor(StorageRoomDAO roomDAO, ProduceBatchDAO batchDAO) {
        this.roomDAO = roomDAO;
        this.batchDAO = batchDAO;
        this.sensor = new TemperatureSensor();
    }

    /**
     * Starts the independent temperature monitoring thread.
     */
    public synchronized void startMonitoring() {
        if (workerThread == null || !workerThread.isAlive()) {
            running = true;
            workerThread = new Thread(this, "ColdStorage-Monitor-Thread");
            workerThread.setDaemon(true); // Allows JVM to exit cleanly
            workerThread.start();
        }
    }

    /**
     * Stops background monitoring thread.
     */
    public synchronized void stopMonitoring() {
        running = false;
        if (workerThread != null) {
            workerThread.interrupt();
        }
    }

    /**
     * Concept Demonstrated: Multithreading execution via run()
     */
    @Override
    public void run() {
        while (running) {
            try {
                // Periodic health-check every 15 seconds
                Thread.sleep(15000);
                performRoutineScan();
            } catch (InterruptedException e) {
                // Thread interrupted on stop
                break;
            }
        }
    }

    /**
     * Scans all rooms, applies slight sensor fluctuation, and verifies temperatures.
     */
    public synchronized void performRoutineScan() {
        List<StorageRoom> rooms = roomDAO.findAll();
        for (StorageRoom room : rooms) {
            double newTemp = sensor.readFluctuatedTemperature(room);
            roomDAO.updateTemperature(room.getRoomId(), newTemp);
            if (newTemp > room.getSafeTempLimit()) {
                handleThermalBreach(room);
            }
        }
    }

    /**
     * Concept Demonstrated: Custom Exception Handling & Automated Remediation
     * Handles thermal breach: raises alert and simulates transferring stock to a safe room.
     */
    public synchronized String handleThermalBreach(StorageRoom unsafeRoom) {
        StringBuilder report = new StringBuilder();
        try {
            // Throw and catch custom exception for logging and demonstration
            throw new ColdStorageAlertException(unsafeRoom.getRoomId(), unsafeRoom.getCurrentTemp(), unsafeRoom.getSafeTempLimit());
        } catch (ColdStorageAlertException e) {
            report.append("\n=================================================================\n");
            report.append("  [!] CRITICAL TEMPERATURE ALERT - FOOD SPOILAGE RISK DETECTED!\n");
            report.append("=================================================================\n");
            report.append("  Incident Room : ").append(unsafeRoom.getRoomName()).append(" (ID: ").append(unsafeRoom.getRoomId()).append(")\n");
            report.append("  Current Temp  : ").append(unsafeRoom.getCurrentTemp()).append("°C\n");
            report.append("  Safe Limit    : ").append(unsafeRoom.getSafeTempLimit()).append("°C\n");
            report.append("  Alert Message : ").append(e.getMessage()).append("\n");

            // Locate a safe destination room
            StorageRoom safeRoom = findSafeRoom(unsafeRoom.getRoomId());
            if (safeRoom != null) {
                int transferredCount = batchDAO.transferBatchesRoom(unsafeRoom.getRoomId(), safeRoom.getRoomId());
                report.append("-----------------------------------------------------------------\n");
                report.append("  [AUTOMATED EVACUATION DISPATCHED]\n");
                report.append("  Target Room   : ").append(safeRoom.getRoomName()).append(" (ID: ").append(safeRoom.getRoomId()).append(")\n");
                report.append("  Target Temp   : ").append(safeRoom.getCurrentTemp()).append("°C (Safe Limit: ").append(safeRoom.getSafeTempLimit()).append("°C)\n");
                report.append("  Stock Batches : ").append(transferredCount).append(" produce batch(es) successfully evacuated!\n");
                report.append("  Spoilage Risk : PREVENTED. Produce integrity preserved.\n");
                report.append("=================================================================\n");
            } else {
                report.append("  [WARNING] No alternative safe cold room currently available!\n");
            }
        }
        return report.toString();
    }

    /**
     * Simulates an overheating scenario in a specific room (Demonstration Scenario step 6 & 7).
     */
    public synchronized String triggerRoomOverheat(String roomId) {
        StorageRoom room = roomDAO.findById(roomId);
        if (room == null) {
            return "Room ID '" + roomId + "' not found.";
        }
        // Force high temperature
        double highTemp = sensor.simulateOverheat(room);
        roomDAO.updateTemperature(roomId, highTemp);
        room.setCurrentTemp(highTemp);

        // Process breach
        return handleThermalBreach(room);
    }

    /**
     * Finds another room operating comfortably within safe limits.
     */
    private StorageRoom findSafeRoom(String currentRoomId) {
        List<StorageRoom> rooms = roomDAO.findAll();
        for (StorageRoom r : rooms) {
            if (!r.getRoomId().equalsIgnoreCase(currentRoomId) && !r.isTemperatureUnsafe()) {
                return r;
            }
        }
        return null;
    }
}
