package main.dao;

import main.model.StorageRoom;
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
 * Concepts Demonstrated: JDBC PreparedStatement, Encapsulation, ArrayList & HashMap.
 * Handles persistence for Cold Storage Rooms.
 */
public class StorageRoomDAO {

    private final Map<String, StorageRoom> memoryStore = new HashMap<>();

    public StorageRoomDAO() {
        // Sample cold storage rooms
        saveInMemory(new StorageRoom("R001", "Cold Room Alpha (Chilled)", 4.0, 6.0, 1000.0));
        saveInMemory(new StorageRoom("R002", "Cold Room Beta (Deep Chill)", 3.5, 5.5, 1000.0));
        saveInMemory(new StorageRoom("R003", "Cold Room Gamma (Reserve)", 4.2, 6.0, 1500.0));
    }

    private void saveInMemory(StorageRoom room) {
        memoryStore.put(room.getRoomId(), room);
    }

    public boolean save(StorageRoom room) {
        saveInMemory(room);

        String sql = "INSERT INTO storage_rooms (room_id, room_name, current_temp, safe_temp_limit, capacity_kg) "
                   + "VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE current_temp=?, safe_temp_limit=?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setString(1, room.getRoomId());
            ps.setString(2, room.getRoomName());
            ps.setDouble(3, room.getCurrentTemp());
            ps.setDouble(4, room.getSafeTempLimit());
            ps.setDouble(5, room.getCapacityKg());

            ps.setDouble(6, room.getCurrentTemp());
            ps.setDouble(7, room.getSafeTempLimit());

            ps.executeUpdate();
            return true;
        } catch (SQLException e) {
            return true;
        }
    }

    public StorageRoom findById(String roomId) {
        String sql = "SELECT room_id, room_name, current_temp, safe_temp_limit, capacity_kg FROM storage_rooms WHERE room_id = ?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setString(1, roomId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    StorageRoom r = new StorageRoom(
                            rs.getString("room_id"),
                            rs.getString("room_name"),
                            rs.getDouble("current_temp"),
                            rs.getDouble("safe_temp_limit"),
                            rs.getDouble("capacity_kg")
                    );
                    memoryStore.put(r.getRoomId(), r);
                    return r;
                }
            }
        } catch (SQLException e) {
            // Fall back to memoryStore
        }
        return memoryStore.get(roomId);
    }

    public List<StorageRoom> findAll() {
        List<StorageRoom> list = new ArrayList<>();
        String sql = "SELECT room_id, room_name, current_temp, safe_temp_limit, capacity_kg FROM storage_rooms";

        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {

            while (rs.next()) {
                StorageRoom r = new StorageRoom(
                        rs.getString("room_id"),
                        rs.getString("room_name"),
                        rs.getDouble("current_temp"),
                        rs.getDouble("safe_temp_limit"),
                        rs.getDouble("capacity_kg")
                );
                list.add(r);
                memoryStore.put(r.getRoomId(), r);
            }
            if (!list.isEmpty()) {
                return list;
            }
        } catch (SQLException e) {
            // Fall back to memoryStore
        }
        return new ArrayList<>(memoryStore.values());
    }

    public void updateTemperature(String roomId, double newTemp) {
        StorageRoom room = memoryStore.get(roomId);
        if (room != null) {
            room.setCurrentTemp(newTemp);
        }

        String sql = "UPDATE storage_rooms SET current_temp = ? WHERE room_id = ?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setDouble(1, newTemp);
            ps.setString(2, roomId);
            ps.executeUpdate();
        } catch (SQLException ignored) {
        }
    }
}
