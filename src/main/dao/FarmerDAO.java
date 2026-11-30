package main.dao;

import main.model.Farmer;
import main.util.DatabaseConnection;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Concepts Demonstrated: JDBC PreparedStatement, ArrayList & HashMap Collections, Exception Handling.
 * Handles persistence for Farmer entities.
 */
public class FarmerDAO {

    // In-memory collection fallback ensuring application runs reliably even if MySQL is offline
    private final Map<String, Farmer> memoryStore = new HashMap<>();

    public FarmerDAO() {
        // Initial sample demonstration data
        saveInMemory(new Farmer("F001", "Ramesh Kumar", "9876543210", "Punjab", 0.0));
        saveInMemory(new Farmer("F002", "Suresh Patel", "9876543211", "Gujarat", 0.0));
        saveInMemory(new Farmer("F003", "Anita Devi", "9876543212", "Haryana", 0.0));
    }

    private void saveInMemory(Farmer farmer) {
        memoryStore.put(farmer.getId(), farmer);
    }

    /**
     * Saves a farmer using JDBC PreparedStatement.
     */
    public boolean save(Farmer farmer) {
        saveInMemory(farmer); // Synchronize in-memory cache

        String sql = "INSERT INTO farmers (farmer_id, name, phone, location, total_earnings) VALUES (?, ?, ?, ?, ?) "
                   + "ON DUPLICATE KEY UPDATE name=?, phone=?, location=?, total_earnings=?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setString(1, farmer.getId());
            ps.setString(2, farmer.getName());
            ps.setString(3, farmer.getPhone());
            ps.setString(4, farmer.getLocation());
            ps.setDouble(5, farmer.getTotalEarnings());

            ps.setString(6, farmer.getName());
            ps.setString(7, farmer.getPhone());
            ps.setString(8, farmer.getLocation());
            ps.setDouble(9, farmer.getTotalEarnings());

            ps.executeUpdate();
            return true;
        } catch (SQLException e) {
            // Handled gracefully: in-memory state is preserved
            return true;
        }
    }

    /**
     * Finds a farmer by ID using JDBC PreparedStatement.
     */
    public Farmer findById(String id) {
        if (id == null) return null;
        String trimmedId = id.trim();
        String sql = "SELECT farmer_id, name, phone, location, total_earnings FROM farmers WHERE farmer_id = ?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setString(1, trimmedId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    Farmer f = new Farmer(
                            rs.getString("farmer_id"),
                            rs.getString("name"),
                            rs.getString("phone"),
                            rs.getString("location"),
                            rs.getDouble("total_earnings")
                    );
                    memoryStore.put(f.getId(), f);
                    return f;
                }
            }
        } catch (SQLException e) {
            // Fall back to memoryStore lookup
        }

        Farmer found = memoryStore.get(trimmedId);
        if (found == null) {
            for (Farmer f : memoryStore.values()) {
                if (f.getId().equalsIgnoreCase(trimmedId)) {
                    return f;
                }
            }
        }
        return found;
    }

    /**
     * Retrieves all farmers into an ArrayList.
     */
    public List<Farmer> findAll() {
        List<Farmer> list = new ArrayList<>();
        String sql = "SELECT farmer_id, name, phone, location, total_earnings FROM farmers";

        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {

            while (rs.next()) {
                Farmer f = new Farmer(
                        rs.getString("farmer_id"),
                        rs.getString("name"),
                        rs.getString("phone"),
                        rs.getString("location"),
                        rs.getDouble("total_earnings")
                );
                list.add(f);
                memoryStore.put(f.getId(), f);
            }
            if (!list.isEmpty()) {
                return list;
            }
        } catch (SQLException e) {
            // Database not accessible; return in-memory collection
        }
        return new ArrayList<>(memoryStore.values());
    }

    /**
     * Updates farmer total earnings within a transactional JDBC connection.
     */
    public void updateEarnings(String farmerId, double additionalEarnings, Connection conn) throws SQLException {
        if (farmerId == null) return;
        String cleanId = farmerId.trim();

        // Update in-memory record
        Farmer farmer = memoryStore.get(cleanId);
        if (farmer == null) {
            for (Farmer f : memoryStore.values()) {
                if (f.getId().equalsIgnoreCase(cleanId)) {
                    farmer = f;
                    break;
                }
            }
        }
        if (farmer != null) {
            farmer.addEarnings(additionalEarnings);
        } else {
            Farmer dbFarmer = findById(cleanId);
            if (dbFarmer != null) {
                dbFarmer.addEarnings(additionalEarnings);
                memoryStore.put(dbFarmer.getId(), dbFarmer);
            }
        }

        if (conn != null && !conn.isClosed()) {
            String sql = "UPDATE farmers SET total_earnings = COALESCE(total_earnings, 0.0) + ? WHERE farmer_id = ?";
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setDouble(1, additionalEarnings);
                ps.setString(2, cleanId);
                ps.executeUpdate();
            }
        }
    }
}
