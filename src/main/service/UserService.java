package main.service;

import main.dao.BuyerDAO;
import main.dao.FarmerDAO;
import main.model.Buyer;
import main.model.Farmer;
import main.util.ValidationException;

import java.util.List;

/**
 * Concepts Demonstrated: Business Logic Separation, Validation, Exception Handling.
 * Handles Farmer and Buyer operations.
 */
public class UserService {

    private final FarmerDAO farmerDAO;
    private final BuyerDAO buyerDAO;

    public UserService(FarmerDAO farmerDAO, BuyerDAO buyerDAO) {
        this.farmerDAO = farmerDAO;
        this.buyerDAO = buyerDAO;
    }

    /**
     * Registers a new Farmer with validations.
     */
    public Farmer registerFarmer(String id, String name, String phone, String location) throws ValidationException {
        if (id == null || id.trim().isEmpty()) {
            throw new ValidationException("Farmer ID cannot be empty.");
        }
        if (name == null || name.trim().isEmpty()) {
            throw new ValidationException("Farmer Name cannot be empty.");
        }
        if (phone == null || phone.trim().length() < 10) {
            throw new ValidationException("Invalid phone number. Must be at least 10 digits.");
        }
        if (location == null || location.trim().isEmpty()) {
            throw new ValidationException("Location cannot be empty.");
        }

        Farmer existing = farmerDAO.findById(id.trim());
        if (existing != null) {
            throw new ValidationException("Farmer with ID '" + id + "' is already registered.");
        }

        Farmer farmer = new Farmer(id.trim(), name.trim(), phone.trim(), location.trim(), 0.0);
        farmerDAO.save(farmer);
        return farmer;
    }

    /**
     * Registers a new Buyer with validations.
     */
    public Buyer registerBuyer(String id, String name, String phone) throws ValidationException {
        if (id == null || id.trim().isEmpty()) {
            throw new ValidationException("Buyer ID cannot be empty.");
        }
        if (name == null || name.trim().isEmpty()) {
            throw new ValidationException("Buyer Name cannot be empty.");
        }
        if (phone == null || phone.trim().length() < 10) {
            throw new ValidationException("Invalid phone number. Must be at least 10 digits.");
        }

        Buyer existing = buyerDAO.findById(id.trim());
        if (existing != null) {
            throw new ValidationException("Buyer with ID '" + id + "' is already registered.");
        }

        Buyer buyer = new Buyer(id.trim(), name.trim(), phone.trim());
        buyerDAO.save(buyer);
        return buyer;
    }

    public List<Farmer> getAllFarmers() {
        return farmerDAO.findAll();
    }

    public List<Buyer> getAllBuyers() {
        return buyerDAO.findAll();
    }

    public Farmer getFarmerById(String id) {
        return farmerDAO.findById(id);
    }

    public Buyer getBuyerById(String id) {
        return buyerDAO.findById(id);
    }
}
