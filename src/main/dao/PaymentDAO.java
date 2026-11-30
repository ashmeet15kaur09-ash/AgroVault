package main.dao;

import main.model.Payment;
import main.util.DatabaseConnection;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;

/**
 * Concepts Demonstrated: JDBC PreparedStatement, Transactional Operations, ArrayList Collections.
 * Records farmer payment disbursements.
 */
public class PaymentDAO {

    private final List<Payment> memoryList = new ArrayList<>();

    public void save(Payment payment, Connection conn) throws SQLException {
        if (payment == null) return;
        boolean exists = memoryList.stream()
                .anyMatch(p -> p.getPaymentId().equalsIgnoreCase(payment.getPaymentId()));
        if (!exists) {
            memoryList.add(payment);
        }

        if (conn != null && !conn.isClosed()) {
            String sql = "INSERT INTO payments (payment_id, order_id, farmer_id, amount_paid, payment_date, status) "
                       + "VALUES (?, ?, ?, ?, ?, ?)";
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setString(1, payment.getPaymentId());
                ps.setString(2, payment.getOrderId());
                ps.setString(3, payment.getFarmerId());
                ps.setDouble(4, payment.getAmountPaid());
                ps.setTimestamp(5, Timestamp.valueOf(payment.getPaymentDate()));
                ps.setString(6, payment.getStatus());
                ps.executeUpdate();
            }
        }
    }

    public List<Payment> findAll() {
        List<Payment> list = new ArrayList<>();
        String sql = "SELECT payment_id, order_id, farmer_id, amount_paid, payment_date, status FROM payments";

        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {

            while (rs.next()) {
                Payment p = new Payment(
                        rs.getString("payment_id"),
                        rs.getString("order_id"),
                        rs.getString("farmer_id"),
                        rs.getDouble("amount_paid"),
                        rs.getTimestamp("payment_date").toLocalDateTime(),
                        rs.getString("status")
                );
                list.add(p);
            }
            if (!list.isEmpty()) {
                // Synchronize in-memory cache with database rows
                for (Payment p : list) {
                    boolean exists = memoryList.stream()
                            .anyMatch(mp -> mp.getPaymentId().equalsIgnoreCase(p.getPaymentId()));
                    if (!exists) {
                        memoryList.add(p);
                    }
                }
                return list;
            }
        } catch (SQLException ignored) {
        }
        return new ArrayList<>(memoryList);
    }

    public List<Payment> findByFarmerId(String farmerId) {
        if (farmerId == null) return new ArrayList<>();
        String cleanId = farmerId.trim();
        List<Payment> list = new ArrayList<>();
        for (Payment p : findAll()) {
            if (p.getFarmerId() != null && p.getFarmerId().trim().equalsIgnoreCase(cleanId)) {
                list.add(p);
            }
        }
        return list;
    }
}
