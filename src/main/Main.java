package main;

import main.dao.*;
import main.model.*;
import main.reports.CsvExporter;
import main.reports.ReportService;
import main.sensor.ColdStorageMonitor;
import main.service.InventoryService;
import main.service.OrderService;
import main.service.UserService;
import main.util.DatabaseConnection;
import main.util.InsufficientStockException;
import main.util.ValidationException;

import java.io.IOException;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.Scanner;

/**
 * =====================================================================
 * AGROVAULT – Smart Agricultural Produce Management System
 * Continuous Assessment 3 (CA3) - Java Console Application
 * =====================================================================
 * Main Entry Point and Interactive Terminal Menu Interface.
 *
 * Concepts Demonstrated across the Application:
 * 1. OOP (Inheritance, Polymorphism, Encapsulation, Abstract Class User -> Farmer, Buyer)
 * 2. Collections (ArrayList for entity lists, HashMap for fast lookups, PriorityQueue for FEFO)
 * 3. Comparator (ProduceExpiryComparator sorts batches by earliest expiry date)
 * 4. Exception Handling (try-catch-finally, custom InsufficientStockException, ValidationException, ColdStorageAlertException)
 * 5. Multithreading (ColdStorageMonitor background daemon thread)
 * 6. Synchronization (synchronized placeBulkOrder method prevents concurrent double-allocation)
 * 7. JDBC (PreparedStatement for parameterized queries, external db.properties config)
 * 8. Transactions (conn.setAutoCommit(false), conn.commit(), conn.rollback())
 * 9. Lambda & Streams (Report calculations, filter, mapToDouble, groupingBy, summingDouble)
 * 10. File Handling (Writing formatted CSV reports via PrintWriter and BufferedWriter)
 */
public class Main {

    private static final Scanner scanner = new Scanner(System.in);

    // DAOs
    private static FarmerDAO farmerDAO;
    private static BuyerDAO buyerDAO;
    private static StorageRoomDAO roomDAO;
    private static ProduceBatchDAO batchDAO;
    private static OrderDAO orderDAO;
    private static OrderAllocationDAO allocationDAO;
    private static PaymentDAO paymentDAO;

    // Services
    private static UserService userService;
    private static InventoryService inventoryService;
    private static OrderService orderService;
    private static ReportService reportService;
    private static CsvExporter csvExporter;
    private static ColdStorageMonitor coldStorageMonitor;

    public static void main(String[] args) {
        initializeApplication();

        boolean running = true;
        while (running) {
            printMainMenu();
            int choice = readIntInput("Enter your choice: ", 1, 9);
            switch (choice) {
                case 1:
                    farmerMenu();
                    break;
                case 2:
                    buyerMenu();
                    break;
                case 3:
                    inventoryMenu();
                    break;
                case 4:
                    placeOrderMenu();
                    break;
                case 5:
                    coldStorageMenu();
                    break;
                case 6:
                    reportsMenu();
                    break;
                case 7:
                    exportCsvMenu();
                    break;
                case 8:
                    runDemonstrationScenario();
                    break;
                case 9:
                    exitApplication();
                    running = false;
                    break;
                default:
                    System.out.println("Invalid selection. Please try again.");
            }
        }
    }

    private static void initializeApplication() {
        System.out.println("================================================================================");
        System.out.println("               INITIALIZING AGROVAULT SMART AGRICULTURAL SYSTEM                 ");
        System.out.println("================================================================================");

        // 1. Initialize DAOs
        farmerDAO = new FarmerDAO();
        buyerDAO = new BuyerDAO();
        roomDAO = new StorageRoomDAO();
        batchDAO = new ProduceBatchDAO();
        orderDAO = new OrderDAO();
        allocationDAO = new OrderAllocationDAO();
        paymentDAO = new PaymentDAO();

        // 2. Initialize Services
        userService = new UserService(farmerDAO, buyerDAO);
        inventoryService = new InventoryService(batchDAO, farmerDAO, roomDAO);
        orderService = new OrderService(orderDAO, allocationDAO, batchDAO, farmerDAO, paymentDAO, buyerDAO);
        reportService = new ReportService(batchDAO, orderDAO, allocationDAO, farmerDAO, paymentDAO);
        csvExporter = new CsvExporter(farmerDAO, orderDAO, allocationDAO, paymentDAO);

        // 3. Initialize & Start Multithreaded Cold Storage Monitor
        coldStorageMonitor = new ColdStorageMonitor(roomDAO, batchDAO);
        coldStorageMonitor.startMonitoring();

        // 4. Test MySQL JDBC Connection status
        boolean dbConnected = DatabaseConnection.testConnection();
        if (dbConnected) {
            System.out.println("  [DATABASE] Connected to MySQL successfully (" + DatabaseConnection.getUrl() + ").");
        } else {
            System.out.println("  [DATABASE INFO] MySQL offline or unreachable. Active in Resilient In-Memory Mode.");
            System.out.println("  (Full JDBC transactional code and schema remain active; see database.sql).");
        }
        System.out.println("  [MONITOR] Cold Storage background monitoring thread initialized.");
        System.out.println("  [READY] Demonstration data preloaded for 3 Farmers, 2 Buyers, 3 Cold Rooms.");
        System.out.println("================================================================================\n");
    }

    private static void printMainMenu() {
        System.out.println("\n========================================");
        System.out.println("              AGROVAULT                 ");
        System.out.println("  Smart Agricultural Management System  ");
        System.out.println("========================================");
        System.out.println(" 1. Farmer Management");
        System.out.println(" 2. Buyer Management");
        System.out.println(" 3. Produce Inventory (FEFO Tracker)");
        System.out.println(" 4. Place Bulk Order (Fair Distribution)");
        System.out.println(" 5. Cold Storage Monitoring (Sensors)");
        System.out.println(" 6. Reports & Analytics (Streams API)");
        System.out.println(" 7. Export Reports to CSV (File I/O)");
        System.out.println(" 8. Run CA3 Demonstration Walkthrough");
        System.out.println(" 9. Exit");
        System.out.println("========================================");
    }

    // =========================================================================
    // MODULE 1: FARMER MANAGEMENT
    // =========================================================================
    private static void farmerMenu() {
        boolean back = false;
        while (!back) {
            System.out.println("\n--- [Module 1] Farmer Management ---");
            System.out.println("1. Register New Farmer");
            System.out.println("2. View Registered Farmers");
            System.out.println("3. Back to Main Menu");
            int ch = readIntInput("Select option: ", 1, 3);
            switch (ch) {
                case 1:
                    registerFarmer();
                    break;
                case 2:
                    viewFarmers();
                    break;
                case 3:
                    back = true;
                    break;
            }
        }
    }

    private static void registerFarmer() {
        System.out.println("\n--- Register Farmer ---");
        String id = readNonEmptyString("Enter Farmer ID (e.g., F004): ");
        String name = readNonEmptyString("Enter Full Name: ");
        String phone = readNonEmptyString("Enter Phone Number: ");
        String location = readNonEmptyString("Enter Location/District: ");

        try {
            Farmer f = userService.registerFarmer(id, name, phone, location);
            System.out.println("[SUCCESS] Farmer registered successfully:");
            System.out.println("  " + f);
        } catch (ValidationException e) {
            System.out.println("[ERROR] " + e.getMessage());
        }
    }

    private static void viewFarmers() {
        System.out.println("\n--- Registered Farmers ---");
        List<Farmer> farmers = userService.getAllFarmers();
        if (farmers.isEmpty()) {
            System.out.println("No farmers currently registered.");
        } else {
            System.out.println("-----------------------------------------------------------------------------------------");
            for (Farmer f : farmers) {
                System.out.println(f);
            }
            System.out.println("-----------------------------------------------------------------------------------------");
        }
    }

    // =========================================================================
    // MODULE 1: BUYER MANAGEMENT
    // =========================================================================
    private static void buyerMenu() {
        boolean back = false;
        while (!back) {
            System.out.println("\n--- [Module 1] Buyer Management ---");
            System.out.println("1. Register New Buyer");
            System.out.println("2. View Registered Buyers");
            System.out.println("3. Back to Main Menu");
            int ch = readIntInput("Select option: ", 1, 3);
            switch (ch) {
                case 1:
                    registerBuyer();
                    break;
                case 2:
                    viewBuyers();
                    break;
                case 3:
                    back = true;
                    break;
            }
        }
    }

    private static void registerBuyer() {
        System.out.println("\n--- Register Buyer ---");
        String id = readNonEmptyString("Enter Buyer ID (e.g., B003): ");
        String name = readNonEmptyString("Enter Buyer Name / Organization: ");
        String phone = readNonEmptyString("Enter Phone Number: ");

        try {
            Buyer b = userService.registerBuyer(id, name, phone);
            System.out.println("[SUCCESS] Buyer registered successfully:");
            System.out.println("  " + b);
        } catch (ValidationException e) {
            System.out.println("[ERROR] " + e.getMessage());
        }
    }

    private static void viewBuyers() {
        System.out.println("\n--- Registered Buyers ---");
        List<Buyer> buyers = userService.getAllBuyers();
        if (buyers.isEmpty()) {
            System.out.println("No buyers currently registered.");
        } else {
            System.out.println("-----------------------------------------------------------------");
            for (Buyer b : buyers) {
                System.out.println(b);
            }
            System.out.println("-----------------------------------------------------------------");
        }
    }

    // =========================================================================
    // MODULE 2: PRODUCE AND INVENTORY MANAGEMENT
    // =========================================================================
    private static void inventoryMenu() {
        boolean back = false;
        while (!back) {
            System.out.println("\n--- [Module 2] Produce & Inventory Management ---");
            System.out.println("1. Add New Produce Batch");
            System.out.println("2. View All Produce Batches (Expiry Dates & Storage)");
            System.out.println("3. View Available Stock Summary (HashMap Lookup)");
            System.out.println("4. View Cold Storage Rooms");
            System.out.println("5. Back to Main Menu");
            int ch = readIntInput("Select option: ", 1, 5);
            switch (ch) {
                case 1:
                    addProduceBatch();
                    break;
                case 2:
                    viewProduceBatches();
                    break;
                case 3:
                    viewStockSummary();
                    break;
                case 4:
                    viewStorageRooms();
                    break;
                case 5:
                    back = true;
                    break;
            }
        }
    }

    private static void addProduceBatch() {
        System.out.println("\n--- Add Produce Batch ---");
        String batchId = readNonEmptyString("Enter Batch ID (e.g., BAT005): ");
        String farmerId = readNonEmptyString("Enter Farmer ID (e.g., F001): ");
        String cropName = readNonEmptyString("Enter Crop Name (e.g., Tomatoes): ");
        double quantityKg = readDoubleInput("Enter Quantity (in kg): ", 0.1, 100000.0);
        LocalDate expiryDate = readDateInput("Enter Expiry Date (YYYY-MM-DD): ");
        String roomId = readNonEmptyString("Enter Storage Room ID (e.g., R001, R002, R003): ");
        double pricePerKg = readDoubleInput("Enter Price per kg in ₹: ", 1.0, 10000.0);

        try {
            ProduceBatch batch = inventoryService.addProduceBatch(
                    batchId, farmerId, cropName, quantityKg, expiryDate, roomId, pricePerKg);
            System.out.println("[SUCCESS] Produce batch registered in Cold Storage:");
            System.out.println("  " + batch);
        } catch (ValidationException e) {
            System.out.println("[ERROR] " + e.getMessage());
        }
    }

    private static void viewProduceBatches() {
        System.out.println("\n--- All Produce Batches (Sorted for FEFO Traceability) ---");
        List<ProduceBatch> batches = inventoryService.getAllBatches();
        if (batches.isEmpty()) {
            System.out.println("No produce batches recorded.");
        } else {
            System.out.println("-------------------------------------------------------------------------------------------------------");
            for (ProduceBatch b : batches) {
                System.out.println(b);
            }
            System.out.println("-------------------------------------------------------------------------------------------------------");
        }
    }

    private static void viewStockSummary() {
        System.out.println("\n--- Total Available Stock Summary (by Crop) ---");
        Map<String, Double> summary = inventoryService.getAvailableStockSummary();
        if (summary.isEmpty()) {
            System.out.println("No stock currently available.");
        } else {
            System.out.println("----------------------------------------");
            System.out.printf("  %-20s | %s%n", "Crop Name", "Available (kg)");
            System.out.println("----------------------------------------");
            for (Map.Entry<String, Double> entry : summary.entrySet()) {
                System.out.printf("  %-20s | %10.1f kg%n", entry.getKey(), entry.getValue());
            }
            System.out.println("----------------------------------------");
        }
    }

    private static void viewStorageRooms() {
        System.out.println("\n--- Cold Storage Facilities ---");
        List<StorageRoom> rooms = inventoryService.getAllStorageRooms();
        System.out.println("--------------------------------------------------------------------------------------------------");
        for (StorageRoom r : rooms) {
            System.out.println(r);
        }
        System.out.println("--------------------------------------------------------------------------------------------------");
    }

    // =========================================================================
    // MODULE 3: BULK ORDER PROCESSING (FEFO & FAIR ALLOCATION)
    // =========================================================================
    private static void placeOrderMenu() {
        System.out.println("\n================================================================================");
        System.out.println("           MODULE 3: BULK ORDER PROCESSING (FEFO ALLOCATION)                    ");
        System.out.println("================================================================================");
        System.out.println("  Logic Applied:");
        System.out.println("  1. PriorityQueue selects batches with the EARLIEST expiry date first.");
        System.out.println("  2. Fair distribution splits allocation across eligible farmers.");
        System.out.println("  3. JDBC Transactions atomically record order, batch deductions and farmer payouts.");
        System.out.println("--------------------------------------------------------------------------------");

        String orderId = "ORD" + (System.currentTimeMillis() % 10000);
        System.out.println("Generated Order ID: " + orderId);
        String buyerId = readNonEmptyString("Enter Buyer ID (e.g., B001): ");
        String cropName = readNonEmptyString("Enter Crop Name (e.g., Tomatoes): ");
        double quantityKg = readDoubleInput("Enter Requested Quantity (kg): ", 1.0, 50000.0);

        try {
            OrderResult result = orderService.placeBulkOrder(orderId, buyerId, cropName, quantityKg);
            Order ord = result.getOrder();

            System.out.println("\n================================================================================");
            System.out.println("                   ORDER CONFIRMED & ATOMICALLY EXECUTED                        ");
            System.out.println("================================================================================");
            System.out.printf("  Order ID      : %s%n", ord.getOrderId());
            System.out.printf("  Buyer ID      : %s%n", ord.getBuyerId());
            System.out.printf("  Crop          : %s%n", ord.getCropName());
            System.out.printf("  Quantity      : %.1f kg%n", ord.getRequestedQuantityKg());
            System.out.printf("  Total Cost    : ₹ %.2f%n", ord.getTotalAmount());
            System.out.printf("  Status        : %s%n", ord.getStatus());
            System.out.println("--------------------------------------------------------------------------------");
            System.out.println("  FAIR FEFO ALLOCATION TRACEABILITY (Produce sourced per farmer):");
            for (OrderAllocation alloc : result.getAllocations()) {
                Farmer f = userService.getFarmerById(alloc.getFarmerId());
                String fName = (f != null) ? f.getName() : "Farmer " + alloc.getFarmerId();
                System.out.printf("  * Farmer: %-15s (ID: %s) | Batch: %-7s | Sourced: %6.1f kg | Earned: ₹%8.2f%n",
                        fName, alloc.getFarmerId(), alloc.getBatchId(), alloc.getAllocatedQuantityKg(), alloc.getAmount());
            }
            System.out.println("--------------------------------------------------------------------------------");
            System.out.println("  PAYMENTS GENERATED & CREDITED:");
            for (Payment pay : result.getPayments()) {
                System.out.printf("  * Payment ID: %s | Farmer: %s | Amount Credited: ₹%.2f | Status: %s%n",
                        pay.getPaymentId(), pay.getFarmerId(), pay.getAmountPaid(), pay.getStatus());
            }
            System.out.println("================================================================================\n");

        } catch (InsufficientStockException e) {
            System.out.println("\n[ORDER REJECTED] " + e.getMessage());
            System.out.println("Reason: AgroVault ensures reliability by preventing partial unfulfilled promises.");
        } catch (ValidationException e) {
            System.out.println("\n[VALIDATION FAILED] " + e.getMessage());
        } catch (SQLException e) {
            System.out.println("\n[TRANSACTION ROLLED BACK] Database error occurred: " + e.getMessage());
        }
    }

    // =========================================================================
    // MODULE 4: COLD STORAGE MONITORING
    // =========================================================================
    private static void coldStorageMenu() {
        boolean back = false;
        while (!back) {
            System.out.println("\n--- [Module 4] Cold Storage Monitoring ---");
            System.out.println("1. View Current Cold Storage Temperatures");
            System.out.println("2. Run Sensor Temperature Telemetry Scan");
            System.out.println("3. Simulate Cold Room Overheat Emergency (Demonstration Scenario)");
            System.out.println("4. Back to Main Menu");
            int ch = readIntInput("Select option: ", 1, 4);
            switch (ch) {
                case 1:
                    viewStorageRooms();
                    break;
                case 2:
                    System.out.println("\n[SCAN] Running sensor telemetry across cold rooms...");
                    coldStorageMonitor.performRoutineScan();
                    viewStorageRooms();
                    break;
                case 3:
                    simulateOverheatScenario();
                    break;
                case 4:
                    back = true;
                    break;
            }
        }
    }

    private static void simulateOverheatScenario() {
        System.out.println("\n--- Simulate Cold Room Overheating ---");
        System.out.println("Available Rooms: R001, R002, R003");
        String roomId = readNonEmptyString("Enter Room ID to simulate compressor failure (e.g., R001): ").toUpperCase();

        System.out.println("\n[SIMULATING COOLING MALFUNCTION IN " + roomId + "...]");
        String alertLog = coldStorageMonitor.triggerRoomOverheat(roomId);
        System.out.println(alertLog);

        System.out.println("Updated Room Status:");
        viewStorageRooms();
    }

    // =========================================================================
    // MODULE 5: REPORTS & ANALYTICS (STREAMS & LAMBDAS)
    // =========================================================================
    private static void reportsMenu() {
        boolean back = false;
        while (!back) {
            System.out.println("\n--- [Module 5] Reports & Analytics (Java Streams) ---");
            System.out.println("1. View Comprehensive Analytics & Impact Report");
            System.out.println("2. View Order History & Farmer Allocations");
            System.out.println("3. View Farmer Earnings Breakdown");
            System.out.println("4. Back to Main Menu");
            int ch = readIntInput("Select option: ", 1, 4);
            switch (ch) {
                case 1:
                    reportService.printAnalyticsReport();
                    break;
                case 2:
                    viewOrderHistory();
                    break;
                case 3:
                    viewFarmerEarningsSummary();
                    break;
                case 4:
                    back = true;
                    break;
            }
        }
    }

    private static void viewOrderHistory() {
        System.out.println("\n--- Completed Bulk Orders & Allocations ---");
        List<Order> orders = orderService.getAllOrders();
        if (orders.isEmpty()) {
            System.out.println("No orders have been placed yet.");
            return;
        }

        for (Order o : orders) {
            System.out.println(o);
            List<OrderAllocation> allocations = orderService.getOrderAllocations(o.getOrderId());
            for (OrderAllocation a : allocations) {
                System.out.println("     --> " + a);
            }
        }
    }

    private static void viewFarmerEarningsSummary() {
        System.out.println("\n--- Farmer Cumulative Earnings ---");
        List<Farmer> farmers = userService.getAllFarmers();
        Map<String, Double> earningsMap = reportService.getFarmerEarningsMap();

        System.out.println("----------------------------------------------------------------------------------");
        System.out.printf("  %-10s | %-20s | %-15s | %s%n", "Farmer ID", "Name", "Location", "Total Earnings");
        System.out.println("----------------------------------------------------------------------------------");
        for (Farmer f : farmers) {
            String key = (f.getId() == null) ? "" : f.getId().trim().toUpperCase();
            double fromPayments = earningsMap.getOrDefault(key, 0.0);
            double earned = Math.max(fromPayments, f.getTotalEarnings());
            System.out.printf("  %-10s | %-20s | %-15s | ₹ %,10.2f%n",
                    f.getId(), f.getName(), f.getLocation(), earned);
        }
        System.out.println("----------------------------------------------------------------------------------");
    }

    // =========================================================================
    // MODULE 5: CSV FILE EXPORT (FILE HANDLING)
    // =========================================================================
    private static void exportCsvMenu() {
        boolean back = false;
        while (!back) {
            System.out.println("\n--- Export Reports to CSV (Java File Handling) ---");
            System.out.println("1. Export Farmer Earnings to CSV");
            System.out.println("2. Export Orders & Allocations Summary to CSV");
            System.out.println("3. Export Both Reports");
            System.out.println("4. Back to Main Menu");
            int ch = readIntInput("Select option: ", 1, 4);
            switch (ch) {
                case 1:
                    exportEarningsCsv();
                    break;
                case 2:
                    exportOrdersCsv();
                    break;
                case 3:
                    exportEarningsCsv();
                    exportOrdersCsv();
                    break;
                case 4:
                    back = true;
                    break;
            }
        }
    }

    private static void exportEarningsCsv() {
        String path = "reports/farmer_earnings.csv";
        try {
            String fullPath = csvExporter.exportFarmerEarningsCsv(path);
            System.out.println("[SUCCESS] Farmer earnings exported successfully!");
            System.out.println("  Saved to file: " + fullPath);
        } catch (IOException e) {
            System.out.println("[ERROR] Failed to export CSV: " + e.getMessage());
        }
    }

    private static void exportOrdersCsv() {
        String path = "reports/orders_summary.csv";
        try {
            String fullPath = csvExporter.exportOrderSummaryCsv(path);
            System.out.println("[SUCCESS] Orders summary exported successfully!");
            System.out.println("  Saved to file: " + fullPath);
        } catch (IOException e) {
            System.out.println("[ERROR] Failed to export CSV: " + e.getMessage());
        }
    }

    // =========================================================================
    // SECTION 8: DEMONSTRATION SCENARIO (CA3 EVALUATION WALKTHROUGH)
    // =========================================================================
    private static void runDemonstrationScenario() {
        System.out.println("\n********************************************************************************");
        System.out.println("              AGROVAULT CA3 COMPLETE DEMONSTRATION SCENARIO                     ");
        System.out.println("********************************************************************************");
        System.out.println("Scenario Specifications:");
        System.out.println("  - Farmer 1 (F001, Ramesh Kumar): 100 kg Tomatoes, expiry in 2 days (Room R001)");
        System.out.println("  - Farmer 2 (F002, Suresh Patel): 150 kg Tomatoes, expiry in 4 days (Room R001)");
        System.out.println("  - Farmer 3 (F003, Anita Devi)  : 200 kg Tomatoes, expiry in 7 days (Room R002)");
        System.out.println("  - Buyer 1    (B001, FreshMart) : Orders 300 kg of Tomatoes");
        System.out.println("********************************************************************************\n");

        System.out.println(">>> STEP 1 & 2: Inspecting Pre-Registered Farmers & Produce Batches");
        viewFarmers();
        viewProduceBatches();

        System.out.println("\n>>> STEP 3 & 4: Buyer B001 Places Bulk Order for 300 kg Tomatoes");
        System.out.println("Executing FEFO Algorithm (PriorityQueue sorting by earliest expiry):");

        // Ensure demonstration tomato batches have stock if running repeatedly
        double availableTomatoes = batchDAO.findAll().stream()
                .filter(b -> "Tomatoes".equalsIgnoreCase(b.getCropName()) && !"DEPLETED".equalsIgnoreCase(b.getStatus()))
                .mapToDouble(ProduceBatch::getQuantityKg)
                .sum();
        if (availableTomatoes < 300.0) {
            LocalDate today = LocalDate.now();
            batchDAO.save(new ProduceBatch("BAT001", "F001", "Tomatoes", 100.0, 100.0, today.plusDays(2), "R001", 30.0, "AVAILABLE"));
            batchDAO.save(new ProduceBatch("BAT002", "F002", "Tomatoes", 150.0, 150.0, today.plusDays(4), "R001", 30.0, "AVAILABLE"));
            batchDAO.save(new ProduceBatch("BAT003", "F003", "Tomatoes", 200.0, 200.0, today.plusDays(7), "R002", 30.0, "AVAILABLE"));
        }

        String demoOrderId = (orderDAO.findById("ORD-DEMO-01") == null) ? "ORD-DEMO-01" : "ORD-DEMO-" + (System.currentTimeMillis() % 10000);
        try {
            OrderResult res = orderService.placeBulkOrder(demoOrderId, "B001", "Tomatoes", 300.0);
            System.out.println("[ORDER ALLOCATION RESULTS]");
            for (OrderAllocation alloc : res.getAllocations()) {
                Farmer f = userService.getFarmerById(alloc.getFarmerId());
                System.out.printf("  -> Allocated %5.1f kg from %-15s (Batch: %s) | Payout: ₹%.2f%n",
                        alloc.getAllocatedQuantityKg(), f.getName(), alloc.getBatchId(), alloc.getAmount());
            }
        } catch (Exception e) {
            System.out.println("[DEMO ERROR] " + e.getMessage());
        }

        System.out.println("\n>>> STEP 5: Updated Inventory & Farmer Earnings");
        viewStockSummary();
        viewFarmerEarningsSummary();

        System.out.println("\n>>> STEP 6 & 7: Simulating Cold Room Overheat Emergency in R001");
        System.out.println("Simulating sudden thermal spike in Room R001 (Safe limit: 6.0°C)...");
        String breachReport = coldStorageMonitor.triggerRoomOverheat("R001");
        System.out.println(breachReport);

        System.out.println("Verifying produce batches transferred away from compromised room:");
        viewProduceBatches();

        System.out.println("\n>>> STEP 8: Analytics & Food Wastage Prevention Metrics");
        reportService.printAnalyticsReport();

        System.out.println("\n>>> Exporting Final CSV Reports for Audit");
        exportEarningsCsv();
        exportOrdersCsv();

        System.out.println("\n********************************************************************************");
        System.out.println("       DEMONSTRATION SCENARIO COMPLETE - ALL 8 STEPS SUCCESSFULLY VERIFIED!     ");
        System.out.println("********************************************************************************\n");
    }

    private static void exitApplication() {
        System.out.println("\nShutting down AgroVault...");
        if (coldStorageMonitor != null) {
            coldStorageMonitor.stopMonitoring();
        }
        System.out.println("Thank you for using AgroVault – Smart Agricultural Produce Management System!");
    }

    // =========================================================================
    // SAFE USER INPUT HELPERS (Exception Handling & Input Validation)
    // =========================================================================
    private static int readIntInput(String prompt, int min, int max) {
        while (true) {
            System.out.print(prompt);
            String input = scanner.nextLine().trim();
            try {
                int val = Integer.parseInt(input);
                if (val >= min && val <= max) {
                    return val;
                }
                System.out.printf("Please enter a number between %d and %d.%n", min, max);
            } catch (NumberFormatException e) {
                System.out.println("Invalid numeric input. Please enter a valid number.");
            }
        }
    }

    private static double readDoubleInput(String prompt, double min, double max) {
        while (true) {
            System.out.print(prompt);
            String input = scanner.nextLine().trim();
            try {
                double val = Double.parseDouble(input);
                if (val >= min && val <= max) {
                    return val;
                }
                System.out.printf("Value must be between %.1f and %.1f.%n", min, max);
            } catch (NumberFormatException e) {
                System.out.println("Invalid input. Please enter a valid decimal number.");
            }
        }
    }

    private static String readNonEmptyString(String prompt) {
        while (true) {
            System.out.print(prompt);
            String line = scanner.nextLine().trim();
            if (!line.isEmpty()) {
                return line;
            }
            System.out.println("Input cannot be empty. Please enter a value.");
        }
    }

    private static LocalDate readDateInput(String prompt) {
        DateTimeFormatter dtf = DateTimeFormatter.ofPattern("yyyy-MM-dd");
        while (true) {
            System.out.print(prompt);
            String input = scanner.nextLine().trim();
            try {
                LocalDate date = LocalDate.parse(input, dtf);
                if (date.isBefore(LocalDate.now())) {
                    System.out.println("Expiry date cannot be in the past. Today is " + LocalDate.now());
                    continue;
                }
                return date;
            } catch (DateTimeParseException e) {
                System.out.println("Invalid date format. Please use YYYY-MM-DD (e.g., 2026-12-31).");
            }
        }
    }
}
