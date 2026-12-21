package com.agrovault.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import main.dao.OrderAllocationDAO;
import main.dao.OrderDAO;
import main.dao.ProduceBatchDAO;
import main.dao.StorageRoomDAO;
import main.model.Buyer;
import main.model.Farmer;
import main.model.Order;
import main.model.OrderAllocation;
import main.model.OrderResult;
import main.model.ProduceBatch;
import main.model.ProduceExpiryComparator;
import main.model.StorageRoom;
import main.reports.ReportService;
import main.sensor.ColdStorageMonitor;
import main.service.InventoryService;
import main.service.OrderService;
import main.service.UserService;
import main.util.DatabaseConnection;
import main.util.InsufficientStockException;
import main.util.ValidationException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.SQLException;
import java.time.Duration;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1")
@CrossOrigin(origins = "*")
public class AgroVaultController {

    private final UserService userService;
    private final InventoryService inventoryService;
    private final OrderService orderService;
    private final ReportService reportService;
    private final ColdStorageMonitor coldStorageMonitor;
    private final StorageRoomDAO roomDAO;
    private final ProduceBatchDAO batchDAO;
    private final OrderDAO orderDAO;
    private final OrderAllocationDAO allocationDAO;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Value("${agrovault.ai-service.url:http://localhost:8000}")
    private String aiServiceUrl;

    public AgroVaultController(UserService userService,
                               InventoryService inventoryService,
                               OrderService orderService,
                               ReportService reportService,
                               ColdStorageMonitor coldStorageMonitor,
                               StorageRoomDAO roomDAO,
                               ProduceBatchDAO batchDAO,
                               OrderDAO orderDAO,
                               OrderAllocationDAO allocationDAO,
                               ObjectMapper objectMapper) {
        this.userService = userService;
        this.inventoryService = inventoryService;
        this.orderService = orderService;
        this.reportService = reportService;
        this.coldStorageMonitor = coldStorageMonitor;
        this.roomDAO = roomDAO;
        this.batchDAO = batchDAO;
        this.orderDAO = orderDAO;
        this.allocationDAO = allocationDAO;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(2))
                .build();
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("status", "ok");
        res.put("app", "AgroVault REST API");
        res.put("databaseMode", DatabaseConnection.isDbAvailable() ? "mysql" : "in-memory");
        return res;
    }

    @GetMapping("/rooms")
    public List<Map<String, Object>> getRooms() {
        List<ProduceBatch> activeBatches = inventoryService.getAllBatches().stream()
                .filter(b -> !"DEPLETED".equalsIgnoreCase(b.getStatus()) && b.getQuantityKg() > 0)
                .toList();

        return inventoryService.getAllStorageRooms().stream().map(room -> {
            List<ProduceBatch> inRoom = activeBatches.stream()
                    .filter(b -> room.getRoomId().equalsIgnoreCase(b.getRoomId()))
                    .toList();
            double usedKg = inRoom.stream().mapToDouble(ProduceBatch::getQuantityKg).sum();

            Map<String, Object> map = new LinkedHashMap<>();
            map.put("roomId", room.getRoomId());
            map.put("roomName", room.getRoomName());
            map.put("currentTemp", room.getCurrentTemp());
            map.put("safeTempLimit", room.getSafeTempLimit());
            map.put("capacityKg", room.getCapacityKg());
            map.put("usedKg", usedKg);
            map.put("batchCount", inRoom.size());
            map.put("unsafe", room.isTemperatureUnsafe());
            return map;
        }).collect(Collectors.toList());
    }

    @PostMapping("/rooms/{roomId}/overheat")
    public ResponseEntity<Map<String, Object>> triggerOverheat(@PathVariable String roomId) {
        StorageRoom room = roomDAO.findById(roomId);
        if (room == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Room ID '" + roomId + "' not found."));
        }
        Map<String, String> beforeRooms = new HashMap<>();
        for (ProduceBatch b : inventoryService.getAllBatches()) {
            if (!"DEPLETED".equalsIgnoreCase(b.getStatus()) && b.getQuantityKg() > 0) {
                beforeRooms.put(b.getBatchId(), b.getRoomId());
            }
        }

        String report = coldStorageMonitor.triggerRoomOverheat(roomId);

        List<Map<String, Object>> evacuations = new ArrayList<>();
        for (ProduceBatch b : inventoryService.getAllBatches()) {
            String prevRoom = beforeRooms.get(b.getBatchId());
            if (prevRoom != null && !prevRoom.equalsIgnoreCase(b.getRoomId())) {
                Map<String, Object> ev = new LinkedHashMap<>();
                ev.put("batchId", b.getBatchId());
                ev.put("cropName", b.getCropName());
                ev.put("quantityKg", b.getQuantityKg());
                ev.put("fromRoomId", prevRoom);
                ev.put("toRoomId", b.getRoomId());
                evacuations.add(ev);
            }
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("roomId", roomId);
        response.put("report", report);
        response.put("evacuations", evacuations);
        response.put("rooms", getRooms());
        response.put("batches", getBatches());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/rooms/{roomId}/cool")
    public ResponseEntity<Map<String, Object>> coolRoom(@PathVariable String roomId) {
        StorageRoom room = roomDAO.findById(roomId);
        if (room == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Room ID '" + roomId + "' not found."));
        }
        double safeTarget = Math.round((room.getSafeTempLimit() - 2.0) * 10.0) / 10.0;
        room.setCurrentTemp(safeTarget);
        roomDAO.updateTemperature(roomId, safeTarget);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("roomId", roomId);
        response.put("currentTemp", safeTarget);
        response.put("rooms", getRooms());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/batches")
    public List<Map<String, Object>> getBatches() {
        LocalDate today = LocalDate.now();
        return inventoryService.getAllBatches().stream()
                .sorted(new ProduceExpiryComparator())
                .map(b -> {
                    long daysLeft = ChronoUnit.DAYS.between(today, b.getExpiryDate());
                    Farmer farmer = userService.getFarmerById(b.getFarmerId());

                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("batchId", b.getBatchId());
                    map.put("farmerId", b.getFarmerId());
                    map.put("farmerName", farmer != null ? farmer.getName() : b.getFarmerId());
                    map.put("cropName", b.getCropName());
                    map.put("quantityKg", b.getQuantityKg());
                    map.put("initialQuantityKg", b.getInitialQuantityKg());
                    map.put("expiryDate", b.getExpiryDate().toString());
                    map.put("daysToExpiry", Math.max(0, daysLeft));
                    map.put("roomId", b.getRoomId());
                    map.put("pricePerKg", b.getPricePerKg());
                    map.put("status", b.getStatus());
                    return map;
                }).collect(Collectors.toList());
    }

    @PostMapping("/batches")
    public ResponseEntity<?> addBatch(@RequestBody CreateBatchRequest req) {
        try {
            String batchId = (req.batchId() != null && !req.batchId().isBlank())
                    ? req.batchId().trim()
                    : "BAT" + (System.currentTimeMillis() % 10000);
            LocalDate expiry = LocalDate.now().plusDays(Math.max(1, req.daysToExpiry()));
            ProduceBatch saved = inventoryService.addProduceBatch(
                    batchId, req.farmerId(), req.cropName(),
                    req.quantityKg(), expiry, req.roomId(), req.pricePerKg()
            );
            return ResponseEntity.status(HttpStatus.CREATED).body(saved);
        } catch (ValidationException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/farmers")
    public List<Farmer> getFarmers() {
        return userService.getAllFarmers();
    }

    @GetMapping("/buyers")
    public List<Buyer> getBuyers() {
        return userService.getAllBuyers();
    }

    @GetMapping("/orders")
    public Map<String, Object> getOrders() {
        List<Order> orders = orderDAO.findAll();
        List<OrderAllocation> allocations = allocationDAO.findAll();
        return Map.of("orders", orders, "allocations", allocations, "payments", orderService.getAllPayments());
    }

    @PostMapping("/orders/quote")
    public ResponseEntity<?> quoteOrder(@RequestBody QuoteOrderRequest req) {
        if (req.cropName() == null || req.cropName().isBlank() || req.quantityKg() <= 0) {
            return ResponseEntity.badRequest().body(Map.of("error", "Crop name and positive quantity are required."));
        }
        PriorityQueue<ProduceBatch> fefoQueue = inventoryService.getBatchesFEFO(req.cropName());
        double availableKg = fefoQueue.stream().mapToDouble(ProduceBatch::getQuantityKg).sum();

        Map<String, Object> aiRisk = getAiSpoilageRisk();
        boolean aiOnline = Boolean.TRUE.equals(aiRisk.get("aiServiceOnline"));
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> predictions = (List<Map<String, Object>>) aiRisk.get("predictions");
        Map<String, Map<String, Object>> predMap = new HashMap<>();
        if (predictions != null) {
            for (Map<String, Object> p : predictions) {
                predMap.put(String.valueOf(p.get("batch_id")), p);
            }
        }

        double remaining = req.quantityKg();
        double originalTotal = 0.0;
        double discountedTotal = 0.0;
        List<Map<String, Object>> breakdown = new ArrayList<>();
        LocalDate today = LocalDate.now();

        while (remaining > 0 && !fefoQueue.isEmpty()) {
            ProduceBatch b = fefoQueue.poll();
            double takeQty = Math.min(b.getQuantityKg(), remaining);
            remaining -= takeQty;

            Map<String, Object> pred = predMap.get(b.getBatchId());
            double basePrice = b.getPricePerKg();
            double discPrice = pred != null
                    ? ((Number) pred.get("recommended_price_per_kg")).doubleValue()
                    : orderService.computeEffectiveUnitPrice(b, true, null);
            int discountPct = pred != null
                    ? ((Number) pred.get("recommended_discount_pct")).intValue()
                    : (int) Math.round((1.0 - discPrice / basePrice) * 100.0);

            double lineOriginal = Math.round(takeQty * basePrice * 100.0) / 100.0;
            double lineDiscounted = Math.round(takeQty * discPrice * 100.0) / 100.0;
            originalTotal += lineOriginal;
            discountedTotal += lineDiscounted;

            Farmer farmer = userService.getFarmerById(b.getFarmerId());
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("batchId", b.getBatchId());
            row.put("farmerId", b.getFarmerId());
            row.put("farmerName", farmer != null ? farmer.getName() : b.getFarmerId());
            row.put("roomId", b.getRoomId());
            row.put("allocatedQuantityKg", takeQty);
            row.put("daysToExpiry", Math.max(0, ChronoUnit.DAYS.between(today, b.getExpiryDate())));
            row.put("basePricePerKg", basePrice);
            row.put("discountedPricePerKg", discPrice);
            row.put("discountPct", discountPct);
            row.put("lineOriginal", lineOriginal);
            row.put("lineTotal", lineDiscounted);
            breakdown.add(row);
        }

        double roundedOriginal = Math.round(originalTotal * 100.0) / 100.0;
        double roundedDiscounted = Math.round(discountedTotal * 100.0) / 100.0;
        double savings = Math.round((roundedOriginal - roundedDiscounted) * 100.0) / 100.0;

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("sufficient", availableKg >= req.quantityKg());
        res.put("availableKg", availableKg);
        res.put("requestedKg", req.quantityKg());
        res.put("originalTotal", roundedOriginal);
        res.put("discountedTotal", roundedDiscounted);
        res.put("totalSavings", savings);
        res.put("aiServiceOnline", aiOnline);
        res.put("breakdown", breakdown);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/orders")
    public ResponseEntity<?> placeOrder(@RequestBody PlaceOrderRequest req) {
        try {
            String orderId = (req.orderId() != null && !req.orderId().isBlank())
                    ? req.orderId().trim()
                    : "ORD-" + (System.currentTimeMillis() % 100000);
            boolean useDynamic = req.applyDynamicDiscount() == null || req.applyDynamicDiscount();

            Map<String, Object> aiRisk = getAiSpoilageRisk();
            boolean aiOnline = Boolean.TRUE.equals(aiRisk.get("aiServiceOnline"));
            Map<String, Double> dynamicPriceMap = new HashMap<>();
            if (useDynamic) {
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> predictions = (List<Map<String, Object>>) aiRisk.get("predictions");
                if (predictions != null) {
                    for (Map<String, Object> p : predictions) {
                        dynamicPriceMap.put(
                                String.valueOf(p.get("batch_id")),
                                ((Number) p.get("recommended_price_per_kg")).doubleValue()
                        );
                    }
                }
            }

            // Compute original base amount before deduction for exact savings display
            Map<String, Double> batchBasePrices = new HashMap<>();
            for (ProduceBatch b : inventoryService.getAllBatches()) {
                batchBasePrices.put(b.getBatchId(), b.getPricePerKg());
            }

            OrderResult result = orderService.placeBulkOrder(
                    orderId, req.buyerId(), req.cropName(), req.quantityKg(), useDynamic, dynamicPriceMap
            );

            double originalAmount = result.getAllocations().stream()
                    .mapToDouble(a -> a.getAllocatedQuantityKg() * batchBasePrices.getOrDefault(a.getBatchId(), 0.0))
                    .sum();
            originalAmount = Math.round(originalAmount * 100.0) / 100.0;
            double savings = Math.max(0.0, Math.round((originalAmount - result.getOrder().getTotalAmount()) * 100.0) / 100.0);

            Map<String, Object> response = new LinkedHashMap<>();
            response.put("order", result.getOrder());
            response.put("allocations", result.getAllocations());
            response.put("payments", result.getPayments());
            response.put("originalAmount", originalAmount);
            response.put("discountSavings", savings);
            response.put("appliedDynamicDiscount", useDynamic);
            response.put("aiServiceOnline", aiOnline);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (InsufficientStockException | ValidationException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (SQLException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Database transaction rolled back: " + e.getMessage()));
        }
    }

    @GetMapping("/analytics")
    public Map<String, Object> getAnalytics() {
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("totalAvailableKg", reportService.getTotalProduceAvailableKg());
        res.put("totalOrdersCompleted", reportService.getTotalOrdersCompleted());
        res.put("totalProduceSoldKg", reportService.getTotalProduceSoldKg());
        res.put("estimatedWastagePreventedKg", reportService.getEstimatedWastagePreventedKg());
        res.put("farmerEarnings", reportService.getFarmerEarningsMap());
        res.put("mostDemandedCrops", reportService.getMostDemandedCrops().stream()
                .map(e -> Map.of("cropName", e.getKey(), "quantityKg", e.getValue()))
                .toList());
        return res;
    }

    @GetMapping("/ai-risk")
    public Map<String, Object> getAiSpoilageRisk() {
        Map<String, StorageRoom> roomMap = roomDAO.findAll().stream()
                .collect(Collectors.toMap(StorageRoom::getRoomId, r -> r, (a, b) -> a));
        LocalDate today = LocalDate.now();

        List<Map<String, Object>> payloadBatches = inventoryService.getAllBatches().stream()
                .filter(b -> !"DEPLETED".equalsIgnoreCase(b.getStatus()) && b.getQuantityKg() > 0)
                .map(b -> {
                    StorageRoom r = roomMap.get(b.getRoomId());
                    double curTemp = r != null ? r.getCurrentTemp() : 4.0;
                    double safeLimit = r != null ? r.getSafeTempLimit() : 6.0;
                    long daysLeft = Math.max(0, ChronoUnit.DAYS.between(today, b.getExpiryDate()));

                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("batch_id", b.getBatchId());
                    item.put("crop_name", b.getCropName());
                    item.put("current_temp", curTemp);
                    item.put("safe_limit", safeLimit);
                    item.put("days_to_expiry", daysLeft);
                    item.put("price_per_kg", b.getPricePerKg());
                    return item;
                }).toList();

        try {
            String body = objectMapper.writeValueAsString(Map.of("batches", payloadBatches));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(aiServiceUrl + "/predict-batch-risks"))
                    .timeout(Duration.ofSeconds(3))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                JsonNode root = objectMapper.readTree(response.body());
                return Map.of(
                        "aiServiceOnline", true,
                        "source", "Python FastAPI (" + aiServiceUrl + ")",
                        "predictions", objectMapper.convertValue(root.get("predictions"), List.class)
                );
            }
        } catch (Exception ignored) {
            // Fall through to deterministic fallback if Python AI microservice is not started
        }

        List<Map<String, Object>> fallback = payloadBatches.stream().map(item -> {
            double curTemp = ((Number) item.get("current_temp")).doubleValue();
            double safeLimit = ((Number) item.get("safe_limit")).doubleValue();
            int daysLeft = ((Number) item.get("days_to_expiry")).intValue();
            double price = ((Number) item.get("price_per_kg")).doubleValue();
            double excess = Math.max(0.0, curTemp - safeLimit);
            double adjusted = Math.max(0.0, Math.round((daysLeft - excess * 0.75) * 10.0) / 10.0);
            int discount = adjusted <= 1.0 ? 50 : (adjusted <= 2.0 ? 35 : (adjusted <= 4.0 ? 15 : 0));
            String level = (excess > 0 || adjusted <= 2.0) ? "CRITICAL" : (adjusted <= 4.0 ? "WARNING" : "SAFE");

            Map<String, Object> pred = new LinkedHashMap<>();
            pred.put("batch_id", item.get("batch_id"));
            pred.put("crop_name", item.get("crop_name"));
            pred.put("adjusted_shelf_life_days", adjusted);
            pred.put("spoilage_risk_score", level.equals("CRITICAL") ? 82 : (level.equals("WARNING") ? 48 : 15));
            pred.put("risk_level", level);
            pred.put("recommended_discount_pct", discount);
            pred.put("recommended_price_per_kg", Math.round(price * (1.0 - discount / 100.0) * 100.0) / 100.0);
            pred.put("advisory", "Java fallback predictor active (start Python ai-service for live ML scoring).");
            return pred;
        }).toList();

        return Map.of(
                "aiServiceOnline", false,
                "source", "Java Fallback",
                "predictions", fallback
        );
    }

    @PostMapping("/demo/reset")
    public Map<String, Object> resetDemo() {
        LocalDate today = LocalDate.now();
        roomDAO.save(new StorageRoom("R001", "Cold Room Alpha (Chilled)", 4.0, 6.0, 1000.0));
        roomDAO.save(new StorageRoom("R002", "Cold Room Beta (Deep Chill)", 3.5, 5.5, 1000.0));
        roomDAO.save(new StorageRoom("R003", "Cold Room Gamma (Reserve)", 4.2, 6.0, 1500.0));

        batchDAO.save(new ProduceBatch("BAT001", "F001", "Tomatoes", 100.0, 100.0, today.plusDays(2), "R001", 30.0, "AVAILABLE"));
        batchDAO.save(new ProduceBatch("BAT002", "F002", "Tomatoes", 150.0, 150.0, today.plusDays(4), "R001", 30.0, "AVAILABLE"));
        batchDAO.save(new ProduceBatch("BAT003", "F003", "Tomatoes", 200.0, 200.0, today.plusDays(7), "R002", 30.0, "AVAILABLE"));
        batchDAO.save(new ProduceBatch("BAT004", "F001", "Potatoes", 300.0, 300.0, today.plusDays(30), "R003", 20.0, "AVAILABLE"));

        return Map.of(
                "message", "Demo dataset restored",
                "rooms", getRooms(),
                "batches", getBatches()
        );
    }

    public record PlaceOrderRequest(String orderId, String buyerId, String cropName, double quantityKg, Boolean applyDynamicDiscount) {}
    public record QuoteOrderRequest(String cropName, double quantityKg) {}
    public record CreateBatchRequest(String batchId, String farmerId, String cropName, double quantityKg, int daysToExpiry, String roomId, double pricePerKg) {}
}
