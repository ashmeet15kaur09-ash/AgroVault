package main.dao;

import main.model.Buyer;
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
 * Concepts Demonstrated: JDBC PreparedStatement, ArrayList & HashMap Collections.
 * Handles persistence for Buyer entities.
 */
public class BuyerDAO {

    private final Map<String, Buyer> memoryStore = new HashMap<>();

    public BuyerDAO() {
        // Sample demonstration buyers
        saveInMemory(new Buyer("B001", "FreshMart Wholesale Hub", "9123456780"));
        saveInMemory(new Buyer("B002", "GreenGrocer Organics", "9123456781"));
    }

    private void saveInMemory(Buyer buyer) {
        memoryStore.put(buyer.getId(), buyer);
    }

    public boolean save(Buyer buyer) {
        saveInMemory(buyer);

        String sql = "INSERT INTO buyers (buyer_id, name, phone) VALUES (?, ?, ?) "
                   + "ON DUPLICATE KEY UPDATE name=?, phone=?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setString(1, buyer.getId());
            ps.setString(2, buyer.getName());
            ps.setString(3, buyer.getPhone());
            ps.setString(4, buyer.getName());
            ps.setString(5, buyer.getPhone());

            ps.executeUpdate();
            return true;
        } catch (SQLException e) {
            return true;
        }
    }

    public Buyer findById(String id) {
        String sql = "SELECT buyer_id, name, phone FROM buyers WHERE buyer_id = ?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setString(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    Buyer b = new Buyer(rs.getString("buyer_id"), rs.getString("name"), rs.getString("phone"));
                    memoryStore.put(b.getId(), b);
                    return b;
                }
            }
        } catch (SQLException e) {
            // Fall back to memoryStore
        }
        return memoryStore.get(id);
    }

    public List<Buyer> findAll() {
        List<Buyer> list = new ArrayList<>();
        String sql = "SELECT buyer_id, name, phone FROM buyers";

        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {

            while (rs.next()) {
                Buyer b = new Buyer(rs.getString("buyer_id"), rs.getString("name"), rs.getString("phone"));
                list.add(b);
                memoryStore.put(b.getId(), b);
            }
            if (!list.isEmpty()) {
                return list;
            }
        } catch (SQLException e) {
            // Fall back to memoryStore
        }
        return new ArrayList<>(memoryStore.values());
    }
}
