package main.model;

/**
 * Concept Demonstrated: Inheritance (extends User) & Polymorphism
 * Represents a registered agricultural producer.
 */
public class Farmer extends User {
    private String location;
    private double totalEarnings;

    public Farmer(String id, String name, String phone, String location) {
        super(id, name, phone);
        this.location = location;
        this.totalEarnings = 0.0;
    }

    public Farmer(String id, String name, String phone, String location, double totalEarnings) {
        super(id, name, phone);
        this.location = location;
        this.totalEarnings = totalEarnings;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public double getTotalEarnings() {
        return totalEarnings;
    }

    public void setTotalEarnings(double totalEarnings) {
        this.totalEarnings = totalEarnings;
    }

    public void addEarnings(double amount) {
        this.totalEarnings += amount;
    }

    @Override
    public String getRole() {
        return "Farmer";
    }

    @Override
    public String toString() {
        return String.format("[Farmer] ID: %-6s | Name: %-16s | Phone: %-12s | Location: %-12s | Total Earnings: ₹%.2f",
                getId(), getName(), getPhone(), location, totalEarnings);
    }
}
