package main.dao;

import main.model.OrderAllocation;
import main.util.DatabaseConnection;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

/**
 * Concepts Demonstrated: JDBC PreparedStatement, Transactional Operations, Traceability, ArrayList.
 * Records exact stock contribution per farmer/batch for each order.
 */
public class OrderAllocationDAO {

    private final List<OrderAllocation> memoryList = new ArrayList<>();

    public void save(OrderAllocation alloc, Connection conn) throws SQLException {
        memoryList.add(alloc);

        if (conn != null && !conn.isClosed()) {
            String sql = "INSERT INTO order_allocations (allocation_id, order_id, batch_id, farmer_id, allocated_quantity_kg, amount) "
                       + "VALUES (?, ?, ?, ?, ?, ?)";
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setString(1, alloc.getAllocationId());
                ps.setString(2, alloc.getOrderId());
                ps.setString(3, alloc.getBatchId());
                ps.setString(4, alloc.getFarmerId());
                ps.setDouble(5, alloc.getAllocatedQuantityKg());
                ps.setDouble(6, alloc.getAmount());
                ps.executeUpdate();
            }
        }
    }

    public List<OrderAllocation> findByOrderId(String orderId) {
        List<OrderAllocation> list = new ArrayList<>();
        String sql = "SELECT allocation_id, order_id, batch_id, farmer_id, allocated_quantity_kg, amount FROM order_allocations WHERE order_id = ?";

        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setString(1, orderId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    OrderAllocation oa = new OrderAllocation(
                            rs.getString("allocation_id"),
                            rs.getString("order_id"),
                            rs.getString("batch_id"),
                            rs.getString("farmer_id"),
                            rs.getDouble("allocated_quantity_kg"),
                            rs.getDouble("amount")
                    );
                    list.add(oa);
                }
            }
            if (!list.isEmpty()) {
                return list;
            }
        } catch (SQLException ignored) {
        }

        // Fall back to memoryList
        for (OrderAllocation oa : memoryList) {
            if (oa.getOrderId().equalsIgnoreCase(orderId)) {
                list.add(oa);
            }
        }
        return list;
    }

    public List<OrderAllocation> findAll() {
        List<OrderAllocation> list = new ArrayList<>();
        String sql = "SELECT allocation_id, order_id, batch_id, farmer_id, allocated_quantity_kg, amount FROM order_allocations";

        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {

            while (rs.next()) {
                OrderAllocation oa = new OrderAllocation(
                        rs.getString("allocation_id"),
                        rs.getString("order_id"),
                        rs.getString("batch_id"),
                        rs.getString("farmer_id"),
                        rs.getDouble("allocated_quantity_kg"),
                        rs.getDouble("amount")
                );
                list.add(oa);
            }
            if (!list.isEmpty()) {
                return list;
            }
        } catch (SQLException ignored) {
        }
        return new ArrayList<>(memoryList);
    }
}
