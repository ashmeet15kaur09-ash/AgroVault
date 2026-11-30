-- =====================================================================
-- AgroVault – Smart Agricultural Produce Management System
-- Database Schema & Sample Demonstration Data
-- Database: MySQL
-- =====================================================================

CREATE DATABASE IF NOT EXISTS agrovault;
USE agrovault;

-- Drop tables in reverse order of foreign key dependencies
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS order_allocations;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS produce_batches;
DROP TABLE IF EXISTS storage_rooms;
DROP TABLE IF EXISTS buyers;
DROP TABLE IF EXISTS farmers;

-- 1. Farmers Table
CREATE TABLE farmers (
    farmer_id VARCHAR(20) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    location VARCHAR(100) NOT NULL,
    total_earnings DOUBLE DEFAULT 0.0
);

-- 2. Buyers Table
CREATE TABLE buyers (
    buyer_id VARCHAR(20) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL
);

-- 3. Cold Storage Rooms Table
CREATE TABLE storage_rooms (
    room_id VARCHAR(20) PRIMARY KEY,
    room_name VARCHAR(100) NOT NULL,
    current_temp DOUBLE NOT NULL,
    safe_temp_limit DOUBLE NOT NULL,
    capacity_kg DOUBLE NOT NULL
);

-- 4. Produce Batches Table (Tracks expiry for FEFO)
CREATE TABLE produce_batches (
    batch_id VARCHAR(20) PRIMARY KEY,
    farmer_id VARCHAR(20) NOT NULL,
    crop_name VARCHAR(100) NOT NULL,
    quantity_kg DOUBLE NOT NULL,
    initial_quantity_kg DOUBLE NOT NULL,
    expiry_date DATE NOT NULL,
    room_id VARCHAR(20) NOT NULL,
    price_per_kg DOUBLE NOT NULL,
    status VARCHAR(20) DEFAULT 'AVAILABLE',
    FOREIGN KEY (farmer_id) REFERENCES farmers(farmer_id) ON DELETE CASCADE,
    FOREIGN KEY (room_id) REFERENCES storage_rooms(room_id) ON DELETE CASCADE
);

-- 5. Orders Table
CREATE TABLE orders (
    order_id VARCHAR(20) PRIMARY KEY,
    buyer_id VARCHAR(20) NOT NULL,
    crop_name VARCHAR(100) NOT NULL,
    requested_quantity_kg DOUBLE NOT NULL,
    total_amount DOUBLE NOT NULL,
    order_date DATETIME NOT NULL,
    status VARCHAR(20) NOT NULL,
    FOREIGN KEY (buyer_id) REFERENCES buyers(buyer_id) ON DELETE CASCADE
);

-- 6. Order Allocations Table (Traceability: which batch & farmer supplied how much)
CREATE TABLE order_allocations (
    allocation_id VARCHAR(20) PRIMARY KEY,
    order_id VARCHAR(20) NOT NULL,
    batch_id VARCHAR(20) NOT NULL,
    farmer_id VARCHAR(20) NOT NULL,
    allocated_quantity_kg DOUBLE NOT NULL,
    amount DOUBLE NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (batch_id) REFERENCES produce_batches(batch_id) ON DELETE CASCADE,
    FOREIGN KEY (farmer_id) REFERENCES farmers(farmer_id) ON DELETE CASCADE
);

-- 7. Payments Table (Farmer earnings calculation and records)
CREATE TABLE payments (
    payment_id VARCHAR(20) PRIMARY KEY,
    order_id VARCHAR(20) NOT NULL,
    farmer_id VARCHAR(20) NOT NULL,
    amount_paid DOUBLE NOT NULL,
    payment_date DATETIME NOT NULL,
    status VARCHAR(20) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (farmer_id) REFERENCES farmers(farmer_id) ON DELETE CASCADE
);

-- =====================================================================
-- Sample Demonstration Data (Section 8 Demonstration Scenario)
-- =====================================================================

-- Storage Rooms
INSERT INTO storage_rooms (room_id, room_name, current_temp, safe_temp_limit, capacity_kg) VALUES
('R001', 'Cold Room Alpha (Chilled)', 4.0, 6.0, 1000.0),
('R002', 'Cold Room Beta (Deep Chill)', 3.5, 5.5, 1000.0),
('R003', 'Cold Room Gamma (Reserve)', 4.2, 6.0, 1500.0);

-- Farmers (Demonstration Scenario Farmers)
INSERT INTO farmers (farmer_id, name, phone, location, total_earnings) VALUES
('F001', 'Ramesh Kumar', '9876543210', 'Punjab', 0.0),
('F002', 'Suresh Patel', '9876543211', 'Gujarat', 0.0),
('F003', 'Anita Devi', '9876543212', 'Haryana', 0.0);

-- Buyers
INSERT INTO buyers (buyer_id, name, phone) VALUES
('B001', 'FreshMart Wholesale Hub', '9123456780'),
('B002', 'GreenGrocer Organics', '9123456781');

-- Produce Batches:
-- Farmer 1: 100 kg tomatoes – expiry in 2 days.
-- Farmer 2: 150 kg tomatoes – expiry in 4 days.
-- Farmer 3: 200 kg tomatoes – expiry in 7 days.
INSERT INTO produce_batches (batch_id, farmer_id, crop_name, quantity_kg, initial_quantity_kg, expiry_date, room_id, price_per_kg, status) VALUES
('BAT001', 'F001', 'Tomatoes', 100.0, 100.0, DATE_ADD(CURDATE(), INTERVAL 2 DAY), 'R001', 30.0, 'AVAILABLE'),
('BAT002', 'F002', 'Tomatoes', 150.0, 150.0, DATE_ADD(CURDATE(), INTERVAL 4 DAY), 'R001', 30.0, 'AVAILABLE'),
('BAT003', 'F003', 'Tomatoes', 200.0, 200.0, DATE_ADD(CURDATE(), INTERVAL 7 DAY), 'R002', 30.0, 'AVAILABLE'),
('BAT004', 'F001', 'Potatoes', 300.0, 300.0, DATE_ADD(CURDATE(), INTERVAL 30 DAY), 'R003', 20.0, 'AVAILABLE');
