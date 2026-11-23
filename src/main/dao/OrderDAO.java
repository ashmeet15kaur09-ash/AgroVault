package main.dao;

import main.model.Order;
import main.util.DatabaseConnection;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Concepts Demonstrated: JDBC PreparedStatement, Transactional Operations, ArrayList & HashMap Collections.
 * Handles persistence for Order entities.
 */
public class OrderDAO {

    private final Map<String, Order> memoryStore = new HashMap<>();

    public void save(Order order, Connection conn) throws SQLException {
        memoryStore.put(order.getOrderId(), order);

        if (conn != null && !conn.isClosed()) {
            String sql = "INSERT INTO orders (order_id, buyer_id, crop_name, requested_quantity_kg, total_amount, order_date, status) "
                       + "VALUES (?, ?, ?, ?, ?, ?, ?)";
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setString(1, order.getOrderId());
                ps.setString(2, order.getBuyerId());
                ps.setString(3, order.getCropName());
                ps.setDouble(4, order.getRequestedQuantityKg());
                ps.setDouble(5, order.getTotalAmount());
                ps.setTimestamp(6, Timestamp.valueOf(order.getOrderDate()));
                ps.setString(7, order.getStatus());
                ps.executeUpdate();
            }
        }
    }

    public Order findById(String orderId) {
        String sql = "SELECT order_id, buyer_id, crop_name, requested_quantity_kg, total_amount, order_date, status FROM orders WHERE order_id = ?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setString(1, orderId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    Order ord = new Order(
                            rs.getString("order_id"),
                            rs.getString("buyer_id"),
                            rs.getString("crop_name"),
                            rs.getDouble("requested_quantity_kg"),
                            rs.getDouble("total_amount"),
                            rs.getTimestamp("order_date").toLocalDateTime(),
                            rs.getString("status")
                    );
                    memoryStore.put(ord.getOrderId(), ord);
                    return ord;
                }
            }
        } catch (SQLException e) {
            // Fall back to memoryStore
        }
        return memoryStore.get(orderId);
    }

    public List<Order> findAll() {
        List<Order> list = new ArrayList<>();
        String sql = "SELECT order_id, buyer_id, crop_name, requested_quantity_kg, total_amount, order_date, status FROM orders";

        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {

            while (rs.next()) {
                Order ord = new Order(
                        rs.getString("order_id"),
                        rs.getString("buyer_id"),
                        rs.getString("crop_name"),
                        rs.getDouble("requested_quantity_kg"),
                        rs.getDouble("total_amount"),
                        rs.getTimestamp("order_date").toLocalDateTime(),
                        rs.getString("status")
                );
                list.add(ord);
                memoryStore.put(ord.getOrderId(), ord);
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
