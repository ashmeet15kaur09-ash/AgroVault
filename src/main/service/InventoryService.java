package main.service;

import main.dao.FarmerDAO;
import main.dao.ProduceBatchDAO;
import main.dao.StorageRoomDAO;
import main.model.ProduceBatch;
import main.model.StorageRoom;
import main.util.ValidationException;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;

/**
 * Concepts Demonstrated: Collections (ArrayList, HashMap, PriorityQueue), Comparator, FEFO, Validation.
 * Manages agricultural produce batches and inventory checks.
 */
public class InventoryService {

    private final ProduceBatchDAO batchDAO;
    private final FarmerDAO farmerDAO;
    private final StorageRoomDAO roomDAO;

    public InventoryService(ProduceBatchDAO batchDAO, FarmerDAO farmerDAO, StorageRoomDAO roomDAO) {
        this.batchDAO = batchDAO;
        this.farmerDAO = farmerDAO;
        this.roomDAO = roomDAO;
    }

    /**
     * Adds a new produce batch with rigorous validations on quantity, dates, farmer and room existence.
     */
    public ProduceBatch addProduceBatch(String batchId, String farmerId, String cropName,
                                        double quantityKg, LocalDate expiryDate,
                                        String roomId, double pricePerKg) throws ValidationException {
        // Validate Inputs
        if (batchId == null || batchId.trim().isEmpty()) {
            throw new ValidationException("Batch ID cannot be empty.");
        }
        if (farmerDAO.findById(farmerId) == null) {
            throw new ValidationException("Farmer ID '" + farmerId + "' not found. Register the farmer first.");
        }
        if (cropName == null || cropName.trim().isEmpty()) {
            throw new ValidationException("Crop name cannot be empty.");
        }
        if (quantityKg <= 0.0) {
            throw new ValidationException("Quantity must be greater than 0 kg. Provided: " + quantityKg);
        }
        if (expiryDate == null || expiryDate.isBefore(LocalDate.now())) {
            throw new ValidationException("Expiry date cannot be null or in the past: " + expiryDate);
        }
        if (roomDAO.findById(roomId) == null) {
            throw new ValidationException("Storage Room ID '" + roomId + "' not found.");
        }
        if (pricePerKg <= 0.0) {
            throw new ValidationException("Price per kg must be greater than ₹0.0.");
        }

        if (batchDAO.findById(batchId) != null) {
            throw new ValidationException("Batch ID '" + batchId + "' already exists.");
        }

        ProduceBatch batch = new ProduceBatch(
                batchId.trim(),
                farmerId.trim(),
                cropName.trim(),
                quantityKg,
                quantityKg,
                expiryDate,
                roomId.trim(),
                pricePerKg,
                "AVAILABLE"
        );

        batchDAO.save(batch);
        return batch;
    }

    /**
     * Concept Demonstrated: ArrayList Collection
     * Returns all batches currently recorded.
     */
    public List<ProduceBatch> getAllBatches() {
        return batchDAO.findAll();
    }

    /**
     * Concept Demonstrated: HashMap Collection for aggregate stock lookup.
     * Maps crop names to total available quantity in kg.
     */
    public Map<String, Double> getAvailableStockSummary() {
        Map<String, Double> summary = new HashMap<>();
        List<ProduceBatch> allBatches = batchDAO.findAll();

        for (ProduceBatch b : allBatches) {
            if ("AVAILABLE".equalsIgnoreCase(b.getStatus()) && b.getQuantityKg() > 0) {
                String crop = b.getCropName();
                summary.put(crop, summary.getOrDefault(crop, 0.0) + b.getQuantityKg());
            }
        }
        return summary;
    }

    /**
     * Concept Demonstrated: PriorityQueue & FEFO Logic
     * Retrieves queue of batches sorted by earliest expiry date.
     */
    public PriorityQueue<ProduceBatch> getBatchesFEFO(String cropName) {
        return batchDAO.getAvailableBatchesFEFO(cropName);
    }

    public List<StorageRoom> getAllStorageRooms() {
        return roomDAO.findAll();
    }

    public StorageRoom getStorageRoomById(String roomId) {
        return roomDAO.findById(roomId);
    }
}
