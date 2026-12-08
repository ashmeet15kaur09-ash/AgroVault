package main.util;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Properties;

/**
 * Concept Demonstrated: JDBC Connection Management & File I/O for Configuration
 * Reads database parameters from an external config/db.properties file.
 * Supplies active JDBC connections for transactional SQL operations.
 */
public class DatabaseConnection {

    private static String url;
    private static String user;
    private static String password;
    private static boolean driverLoaded = false;
    private static boolean dbAvailable = false;

    static {
        loadConfiguration();
    }

    private static void loadConfiguration() {
        Properties props = new Properties();
        File configFile = new File("config/db.properties");
        if (!configFile.exists()) {
            configFile = new File("../config/db.properties");
        }
        if (!configFile.exists()) {
            configFile = new File("AgroVault/config/db.properties");
        }
        if (!configFile.exists()) {
            configFile = new File("FreshLink/config/db.properties");
        }

        // Attempt reading properties file
        if (configFile.exists()) {
            try (FileInputStream fis = new FileInputStream(configFile)) {
                props.load(fis);
                url = props.getProperty("db.url", "jdbc:mysql://localhost:3306/agrovault?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC");
                user = props.getProperty("db.user", "root");
                password = props.getProperty("db.password", "12345");
            } catch (IOException e) {
                System.err.println("[WARN] Could not read config/db.properties. Using default settings.");
                setDefaultCredentials();
            }
        } else {
            setDefaultCredentials();
        }

        // Load MySQL JDBC Driver
        try {
            Class.forName("com.mysql.cj.jdbc.Driver");
            driverLoaded = true;
        } catch (ClassNotFoundException e) {
            System.err.println("[WARN] MySQL JDBC Driver not found on classpath.");
            driverLoaded = false;
        }
    }

    private static void setDefaultCredentials() {
        url = "jdbc:mysql://localhost:3306/agrovault?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC";
        user = "root";
        password = "12345";
    }

    /**
     * Obtains a new JDBC Connection from DriverManager.
     * @return Connection object
     * @throws SQLException if connection fails
     */
    public static Connection getConnection() throws SQLException {
        if (!driverLoaded) {
            throw new SQLException("MySQL JDBC Driver (com.mysql.cj.jdbc.Driver) is not loaded.");
        }
        try {
            return DriverManager.getConnection(url, user, password);
        } catch (SQLException e) {
            // If primary password failed and was not empty, attempt fallback with empty password
            if (password != null && !password.isEmpty()) {
                try {
                    return DriverManager.getConnection(url, user, "");
                } catch (SQLException ignored) {
                }
            }
            throw e;
        }
    }

    /**
     * Tests if the database is currently reachable.
     */
    public static boolean testConnection() {
        try (Connection conn = getConnection()) {
            dbAvailable = (conn != null && !conn.isClosed());
            return dbAvailable;
        } catch (Exception e) {
            dbAvailable = false;
            return false;
        }
    }

    public static boolean isDbAvailable() {
        return dbAvailable;
    }

    public static String getUrl() {
        return url;
    }

    public static String getUser() {
        return user;
    }
}
