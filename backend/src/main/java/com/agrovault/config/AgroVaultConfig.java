package com.agrovault.config;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import main.dao.BuyerDAO;
import main.dao.FarmerDAO;
import main.dao.OrderAllocationDAO;
import main.dao.OrderDAO;
import main.dao.PaymentDAO;
import main.dao.ProduceBatchDAO;
import main.dao.StorageRoomDAO;
import main.reports.ReportService;
import main.sensor.ColdStorageMonitor;
import main.service.InventoryService;
import main.service.OrderService;
import main.service.UserService;
import main.util.DatabaseConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class AgroVaultConfig {

    private ColdStorageMonitor monitorBean;

    @Bean
    public FarmerDAO farmerDAO() {
        return new FarmerDAO();
    }

    @Bean
    public BuyerDAO buyerDAO() {
        return new BuyerDAO();
    }

    @Bean
    public StorageRoomDAO storageRoomDAO() {
        return new StorageRoomDAO();
    }

    @Bean
    public ProduceBatchDAO produceBatchDAO() {
        return new ProduceBatchDAO();
    }

    @Bean
    public OrderDAO orderDAO() {
        return new OrderDAO();
    }

    @Bean
    public OrderAllocationDAO orderAllocationDAO() {
        return new OrderAllocationDAO();
    }

    @Bean
    public PaymentDAO paymentDAO() {
        return new PaymentDAO();
    }

    @Bean
    public UserService userService(FarmerDAO farmerDAO, BuyerDAO buyerDAO) {
        return new UserService(farmerDAO, buyerDAO);
    }

    @Bean
    public InventoryService inventoryService(ProduceBatchDAO batchDAO, FarmerDAO farmerDAO, StorageRoomDAO roomDAO) {
        return new InventoryService(batchDAO, farmerDAO, roomDAO);
    }

    @Bean
    public OrderService orderService(OrderDAO orderDAO, OrderAllocationDAO allocationDAO,
                                     ProduceBatchDAO batchDAO, FarmerDAO farmerDAO,
                                     PaymentDAO paymentDAO, BuyerDAO buyerDAO) {
        return new OrderService(orderDAO, allocationDAO, batchDAO, farmerDAO, paymentDAO, buyerDAO);
    }

    @Bean
    public ReportService reportService(ProduceBatchDAO batchDAO, OrderDAO orderDAO,
                                       OrderAllocationDAO allocationDAO, FarmerDAO farmerDAO,
                                       PaymentDAO paymentDAO) {
        return new ReportService(batchDAO, orderDAO, allocationDAO, farmerDAO, paymentDAO);
    }

    @Bean
    public ColdStorageMonitor coldStorageMonitor(StorageRoomDAO roomDAO, ProduceBatchDAO batchDAO) {
        this.monitorBean = new ColdStorageMonitor(roomDAO, batchDAO);
        return this.monitorBean;
    }

    @PostConstruct
    public void initRuntime() {
        DatabaseConnection.testConnection();
        if (monitorBean != null) {
            monitorBean.startMonitoring();
        }
    }

    @PreDestroy
    public void shutdownRuntime() {
        if (monitorBean != null) {
            monitorBean.stopMonitoring();
        }
    }
}
