# AgroVault – Smart Agricultural Produce Management System
**Continuous Assessment 3 (CA3) – Core Java Terminal Console Application**

AgroVault connects farmers, bulk buyers, and shared cold-storage facilities. It prevents agricultural food wastage by tracking crop expiry dates, prioritizing produce using the **FEFO (First Expiring, First Out)** algorithm, fairly distributing orders across eligible farmers, monitoring storage temperatures using background threads, and automatically evacuating stock during thermal breaches.

---

## 1. Technology Requirements

- **Language:** Core Java (JDK 8 / 11 / 17 / 21+)
- **Database:** MySQL
- **Connectivity:** JDBC with `PreparedStatement` and Transactions (`commit` / `rollback`)
- **Driver:** MySQL Connector/J (`lib/mysql-connector-j-8.3.0.jar`)
- **UI:** Interactive Text Terminal / Console (No GUI, No Web, No Frontend)
- **External Dependencies:** None (Standard Java Libraries only)

---

## 2. Package & Project Structure

```
java project/
├── build.sh                      # Shell script to compile all Java source files
├── run.sh                        # Shell script to launch the console application
├── database.sql                  # MySQL schema definition and sample demo dataset
├── config/
│   └── db.properties             # External database credentials & connection URL
├── lib/
│   └── mysql-connector-j-8.3.0.jar # MySQL JDBC Driver
├── reports/                      # Export directory for CSV reports
│   ├── farmer_earnings.csv
│   └── orders_summary.csv
├── out/                          # Compiled bytecode .class files
└── src/
    └── main/
        ├── Main.java             # Terminal menu UI and main application entry point
        ├── model/                # Domain models (OOP, Encapsulation, Inheritance)
        │   ├── User.java         # Abstract base class
        │   ├── Farmer.java       # Farmer entity extending User
        │   ├── Buyer.java        # Buyer entity extending User
        │   ├── StorageRoom.java  # Cold storage facility model
        │   ├── ProduceBatch.java # Batch model implementing Comparable
        │   ├── ProduceExpiryComparator.java # Comparator for FEFO expiry ordering
        │   ├── Order.java        # Bulk order entity
        │   ├── OrderAllocation.java # Traceability allocation record
        │   ├── Payment.java      # Farmer earnings credit record
        │   └── OrderResult.java  # Order execution summary wrapper
        ├── dao/                  # Data Access Object Layer (JDBC & PreparedStatement)
        │   ├── FarmerDAO.java
        │   ├── BuyerDAO.java
        │   ├── StorageRoomDAO.java
        │   ├── ProduceBatchDAO.java
        │   ├── OrderDAO.java
        │   ├── OrderAllocationDAO.java
        │   └── PaymentDAO.java
        ├── service/              # Core Business Logic Layer
        │   ├── UserService.java  # Farmer & Buyer registration and lookup
        │   ├── InventoryService.java # Stock checking and batch registration
        │   └── OrderService.java # Synchronized FEFO allocation & JDBC Transactions
        ├── util/                 # Utilities and Custom Exceptions
        │   ├── DatabaseConnection.java      # JDBC connection provider (db.properties)
        │   ├── InsufficientStockException.java # Custom exception for stock shortage
        │   ├── ValidationException.java    # Custom exception for input validation
        │   └── ColdStorageAlertException.java # Custom exception for temperature breaches
        ├── sensor/               # Multithreaded Cold Storage Monitoring
        │   ├── TemperatureSensor.java       # Simulated sensor telemetry
        │   └── ColdStorageMonitor.java      # Runnable daemon thread & stock evacuation
        └── reports/              # Analytics & File Handling
            ├── ReportService.java           # Java Streams & Lambda analytics dashboard
            └── CsvExporter.java             # CSV File export via PrintWriter & BufferedWriter
```

---

## 3. Java Syllabus Concepts & Code Implementation Mapping

| # | Syllabus Concept | Where Implemented | Explanation for Evaluation |
|---|---|---|---|
| **1** | **OOP: Inheritance & Polymorphism** | [`src/main/model/User.java`](file:///Users/ashmeetkaur/Documents/Projects/java%20project/src/main/model/User.java), [`Farmer.java`](file:///Users/ashmeetkaur/Documents/Projects/java%20project/src/main/model/Farmer.java), [`Buyer.java`](file:///Users/ashmeetkaur/Documents/Projects/java%20project/src/main/model/Buyer.java) | `User` is an abstract class with `getRole()`. `Farmer` and `Buyer` inherit from `User`, overriding `getRole()` and `toString()`. |
| **2** | **OOP: Encapsulation** | All classes in `src/main/model/` | All attributes are `private` and accessed exclusively via public getters and setters. |
| **3** | **Collections: ArrayList, HashMap & PriorityQueue** | [`src/main/service/InventoryService.java`](file:///Users/ashmeetkaur/Documents/Projects/java%20project/src/main/service/InventoryService.java), [`ProduceBatchDAO.java`](file:///Users/ashmeetkaur/Documents/Projects/java%20project/src/main/dao/ProduceBatchDAO.java) | `ArrayList` holds records; `HashMap` provides O(1) key lookups; `PriorityQueue` sorts batches by expiry date for FEFO. |
| **4** | **Comparator Interface** | [`src/main/model/ProduceExpiryComparator.java`](file:///Users/ashmeetkaur/Documents/Projects/java%20project/src/main/model/ProduceExpiryComparator.java) | Custom comparator sorting batches by earliest expiry date and smallest batch size. |
| **5** | **Exception Handling & Custom Exceptions** | [`src/main/util/`](file:///Users/ashmeetkaur/Documents/Projects/java%20project/src/main/util/) | Custom exceptions: `InsufficientStockException`, `ValidationException`, `ColdStorageAlertException` with try-catch-finally blocks. |
| **6** | **Multithreading** | [`src/main/sensor/ColdStorageMonitor.java`](file:///Users/ashmeetkaur/Documents/Projects/java%20project/src/main/sensor/ColdStorageMonitor.java) | Implements `Runnable` and executes on an independent background daemon thread periodically monitoring room temperatures. |
| **7** | **Synchronization** | [`src/main/service/OrderService.java`](file:///Users/ashmeetkaur/Documents/Projects/java%20project/src/main/service/OrderService.java) | `placeBulkOrder()` is `synchronized` to prevent race conditions and double-allocation of stock by concurrent buyer requests. |
| **8** | **JDBC PreparedStatement** | All classes in `src/main/dao/` | Uses parameterized SQL statements (`?`) to prevent SQL injection and efficiently execute queries. |
| **9** | **JDBC Transactions (commit & rollback)** | [`src/main/service/OrderService.java`](file:///Users/ashmeetkaur/Documents/Projects/java%20project/src/main/service/OrderService.java) | Calls `conn.setAutoCommit(false)`, updates orders, allocations, inventory, and payments atomically, and rolls back on failure. |
| **10** | **Lambda Expressions & Streams API** | [`src/main/reports/ReportService.java`](file:///Users/ashmeetkaur/Documents/Projects/java%20project/src/main/reports/ReportService.java) | Uses `.stream()`, `.filter()`, `.mapToDouble()`, `.sum()`, `.collect(Collectors.groupingBy(...))` to calculate analytics and food waste saved. |
| **11** | **File Handling (I/O)** | [`src/main/reports/CsvExporter.java`](file:///Users/ashmeetkaur/Documents/Projects/java%20project/src/main/reports/CsvExporter.java) | Uses `PrintWriter`, `BufferedWriter`, and `FileWriter` with try-with-resources to export CSV reports. |

---

## 4. Database Setup (MySQL)

1. Open MySQL CLI or MySQL Workbench:
   ```bash
   mysql -u root -p
   ```
2. Execute the included SQL file:
   ```sql
   SOURCE database.sql;
   ```
3. Configure your MySQL credentials in `config/db.properties`:
   ```properties
   db.url=jdbc:mysql://localhost:3306/agrovault?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
   db.user=root
   db.password=your_password_here
   ```
> **Note for Evaluators:** If MySQL is not running on the target test machine, AgroVault automatically activates its resilient in-memory fallback. All 10 Java concepts, multithreading, FEFO algorithms, and CSV exports remain fully testable without crashing!

---

## 5. How to Compile and Run

### Option A: Using the automated scripts (Recommended)
```bash
./build.sh
./run.sh
```

### Option B: Manual Compilation & Execution
```bash
# 1. Compile
javac -cp "lib/mysql-connector-j-8.3.0.jar:src" -d out $(find src -name "*.java")

# 2. Run
java -cp "lib/mysql-connector-j-8.3.0.jar:out" main.Main
```

### Option C: Full-Stack 3D Digital Twin (React Three Fiber + Spring Boot + Python FastAPI)
```bash
./start-fullstack.sh
```
This starts all three layers:
- **3D Web Frontend (`frontend/`):** React + Vite + React Three Fiber (`http://localhost:5173`)
- **Java REST API (`backend/`):** Spring Boot 3.4 wrapping the Core Java services (`http://localhost:8080/api/v1/health`)
- **Python AI Microservice (`ai-service/`):** FastAPI spoilage risk & dynamic pricing predictor (`http://localhost:8000/docs`)

---

## 6. Demonstration Scenario Walkthrough (Section 8)

The application includes an automated demonstration option in the menu (Option **8**):

1. **Initial Inventory:**
   - Farmer 1 (Ramesh Kumar): 100 kg Tomatoes, expires in 2 days (Room R001)
   - Farmer 2 (Suresh Patel): 150 kg Tomatoes, expires in 4 days (Room R001)
   - Farmer 3 (Anita Devi): 200 kg Tomatoes, expires in 7 days (Room R002)
2. **Buyer Order:** Buyer B001 requests 300 kg of Tomatoes.
3. **FEFO Allocation:**
   - 100 kg from Farmer 1 (Earliest expiry: in 2 days) -> Payout: ₹3,000
   - 150 kg from Farmer 2 (Next expiry: in 4 days) -> Payout: ₹4,500
   - 50 kg from Farmer 3 (Remaining requirement) -> Payout: ₹1,500
4. **Cold Room Malfunction Simulation:**
   - Room R001 experiences a compressor failure, spiking temperature to 8.9°C (safe limit: 6.0°C).
   - Sensor raises `ColdStorageAlertException`.
   - System automatically evacuates affected produce batches to safe Room R002.
5. **Analytics & Impact:**
   - Calculates total orders, farmer earnings, and food wastage prevented.
   - Generates CSV reports in `reports/`.
