package main.model;

/**
 * Concept Demonstrated: Inheritance & Encapsulation
 * Abstract base class representing any participant (User) in FreshLink.
 * Farmer and Buyer inherit from this class.
 */
public abstract class User {
    // Encapsulated fields (private with getters/setters)
    private String id;
    private String name;
    private String phone;

    public User(String id, String name, String phone) {
        this.id = id;
        this.name = name;
        this.phone = phone;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    // Abstract method to demonstrate Polymorphism
    public abstract String getRole();

    @Override
    public String toString() {
        return "ID: " + id + ", Name: " + name + ", Phone: " + phone;
    }
}
