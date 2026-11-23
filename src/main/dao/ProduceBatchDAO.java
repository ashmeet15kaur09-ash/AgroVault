package main.dao;

import main.model.ProduceBatch;
import main.model.ProduceExpiryComparator;
import main.util.DatabaseConnection;

import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;

/**
 * Concepts Demonstrated: PriorityQueue (FEFO), Comparator, ArrayList, HashMap, JDBC PreparedStatement, Transactions.
 * Manages farm produce batches stored in cold rooms.
 */
public class ProduceBatchDAO {

    // HashMap for fast O(1) lookups by batchId
    private final Map<String, ProduceBatch> memoryStore = new HashMap<>();

    public ProduceBatchDAO() {
        // Load Demonstration Scenario Batches (Section 8)
        // Farmer 1: 100 kg tomatoes - expiry in 2 days
        // Farmer 2: 150 kg tomatoes - expiry in 4 days
        // Farmer 3: 200 kg tomatoes - expiry in 7 days
        LocalDate today = LocalDate.now();
        saveInMemory(new ProduceBatch("BAT001", "F001", "Tomatoes", 100.0, 100.0, today.plusDays(2), "R001", 30.0, "AVAILABLE"));
        saveInMemory(new ProduceBatch("BAT002", "F002", "Tomatoes", 150.0, 150.0, today.plusDays(4), "R001", 30.0, "AVAILABLE"));
        saveInMemory(new ProduceBatch("BAT003", "F003", "Tomatoes", 200.0, 200.0, today.plusDays(7), "R002", 30.0, "AVAILABLE"));
        saveInMemory(new ProduceBatch("BAT004", "F001", "Potatoes", 300.0, 300.0, today.plusDays(30), "R003", 20.0, "AVAILABLE"));
    }

    private void saveInMemory(ProduceBatch batch) {
        memoryStore.put(batch.getBatchId(), batch);
    }

    public boolean save(ProduceBatch batch) {
        saveInMemory(batch);

        String sql = "INSERT INTO produce_batches (batch_id, farmer_id, crop_name, quantity_kg, initial_quantity_kg, "
                   + "expiry_date, room_id, price_per_kg, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) "
                   + "ON DUPLICATE KEY UPDATE quantity_kg=?, room_id=?, status=?";

        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setString(1, batch.getBatchId());
            ps.setString(2, batch.getFarmerId());
            ps.setString(3, batch.getCropName());
            ps.setDouble(4, batch.getQuantityKg());
            ps.setDouble(5, batch.getInitialQuantityKg());
            ps.setDate(6, Date.valueOf(batch.getExpiryDate()));
            ps.setString(7, batch.getRoomId());
            ps.setDouble(8, batch.getPricePerKg());
            ps.setString(9, batch.getStatus());

            ps.setDouble(10, batch.getQuantityKg());
            ps.setString(11, batch.getRoomId());
            ps.setString(12, batch.getStatus());

            ps.executeUpdate();
            return true;
        } catch (SQLException e) {
            return true;
        }
    }

    public ProduceBatch findById(String batchId) {
        String sql = "SELECT batch_id, farmer_id, crop_name, quantity_kg, initial_quantity_kg, expiry_date, room_id, price_per_kg, status "
                   + "FROM produce_batches WHERE batch_id = ?";

        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setString(1, batchId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    ProduceBatch b = new ProduceBatch(
                            rs.getString("batch_id"),
                            rs.getString("farmer_id"),
                            rs.getString("crop_name"),
                            rs.getDouble("quantity_kg"),
                            rs.getDouble("initial_quantity_kg"),
                            rs.getDate("expiry_date").toLocalDate(),
                            rs.getString("room_id"),
                            rs.getDouble("price_per_kg"),
                            rs.getString("status")
                    );
                    memoryStore.put(b.getBatchId(), b);
                    return b;
                }
            }
        } catch (SQLException e) {
            // Fall back to memoryStore
        }
        return memoryStore.get(batchId);
    }

    public List<ProduceBatch> findAll() {
        List<ProduceBatch> list = new ArrayList<>();
        String sql = "SELECT batch_id, farmer_id, crop_name, quantity_kg, initial_quantity_kg, expiry_date, room_id, price_per_kg, status FROM produce_batches";

        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {

            while (rs.next()) {
                ProduceBatch b = new ProduceBatch(
                        rs.getString("batch_id"),
                        rs.getString("farmer_id"),
                        rs.getString("crop_name"),
                        rs.getDouble("quantity_kg"),
                        rs.getDouble("initial_quantity_kg"),
                        rs.getDate("expiry_date").toLocalDate(),
                        rs.getString("room_id"),
                        rs.getDouble("price_per_kg"),
                        rs.getString("status")
                );
                list.add(b);
                memoryStore.put(b.getBatchId(), b);
            }
            if (!list.isEmpty()) {
                return list;
            }
        } catch (SQLException e) {
            // Fall back to memoryStore
        }
        return new ArrayList<>(memoryStore.values());
    }

    /**
     * Concept Demonstrated: PriorityQueue & Comparator (FEFO Algorithm)
     * Retrieves all available batches for a given crop ordered by earliest expiry date.
     */
    public PriorityQueue<ProduceBatch> getAvailableBatchesFEFO(String cropName) {
        // PriorityQueue ordered using ProduceExpiryComparator
        PriorityQueue<ProduceBatch> pq = new PriorityQueue<>(new ProduceExpiryComparator());

        List<ProduceBatch> all = findAll();
        for (ProduceBatch b : all) {
            if (b.getCropName().equalsIgnoreCase(cropName)
                    && b.getQuantityKg() > 0.0
                    && !"DEPLETED".equalsIgnoreCase(b.getStatus())) {
                pq.offer(b);
            }
        }
        return pq;
    }

    /**
     * Updates batch quantity within a transactional JDBC connection.
     */
    public void updateQuantity(String batchId, double newQuantity, String status, Connection conn) throws SQLException {
        ProduceBatch batch = memoryStore.get(batchId);
        if (batch != null) {
            batch.setQuantityKg(newQuantity);
            batch.setStatus(status);
        }

        if (conn != null && !conn.isClosed()) {
            String sql = "UPDATE produce_batches SET quantity_kg = ?, status = ? WHERE batch_id = ?";
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setDouble(1, newQuantity);
                ps.setString(2, status);
                ps.setString(3, batchId);
                ps.executeUpdate();
            }
        }
    }

    /**
     * Transfers all batches stored in fromRoom to toRoom (used during cold storage temperature alert).
     */
    public int transferBatchesRoom(String fromRoomId, String toRoomId) {
        int count = 0;
        for (ProduceBatch batch : memoryStore.values()) {
            if (batch.getRoomId().equalsIgnoreCase(fromRoomId)) {
                batch.setRoomId(toRoomId);
                count++;
            }
        }

        String sql = "UPDATE produce_batches SET room_id = ? WHERE room_id = ?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, toRoomId);
            ps.setString(2, fromRoomId);
            ps.executeUpdate();
        } catch (SQLException ignored) {
        }
        return count;
    }
}
