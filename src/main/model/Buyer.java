package main.model;

/**
 * Concept Demonstrated: Inheritance (extends User) & Polymorphism
 * Represents a registered bulk buyer or wholesale distributor.
 */
public class Buyer extends User {

    public Buyer(String id, String name, String phone) {
        super(id, name, phone);
    }

    @Override
    public String getRole() {
        return "Buyer";
    }

    @Override
    public String toString() {
        return String.format("[Buyer]  ID: %-6s | Name: %-20s | Phone: %-12s",
                getId(), getName(), getPhone());
    }
}
