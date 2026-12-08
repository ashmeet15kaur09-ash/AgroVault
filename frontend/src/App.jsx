import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Box,
  Cpu,
  Flame,
  PackagePlus,
  RefreshCw,
  ShoppingCart,
  Snowflake,
  TrendingUp,
  Truck,
} from 'lucide-react';
import WarehouseScene3D from './components/WarehouseScene3D';
import { agrovaultApi } from './api/agrovaultApi';

export default function App() {
  const [health, setHealth] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [batches, setBatches] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [aiRisk, setAiRisk] = useState({ aiServiceOnline: false, predictions: [] });

  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [highlightedBatchIds, setHighlightedBatchIds] = useState(new Set());
  const [dispatchEvent, setDispatchEvent] = useState(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [activeTab, setActiveTab] = useState('rooms'); // rooms | orders | ai
  const [logs, setLogs] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(true);

  // Order form state
  const [orderForm, setOrderForm] = useState({
    buyerId: 'B001',
    cropName: 'Tomatoes',
    quantityKg: 300,
  });

  // New batch form state
  const [batchForm, setBatchForm] = useState({
    farmerId: 'F001',
    cropName: 'Tomatoes',
    quantityKg: 120,
    daysToExpiry: 3,
    roomId: 'R001',
    pricePerKg: 32,
  });

  const pushLog = useCallback((msg) => {
    setLogs((prev) => [{ id: Date.now() + Math.random(), msg }, ...prev.slice(0, 7)]);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [h, r, b, f, buy, an, ai] = await Promise.all([
        agrovaultApi.getHealth(),
        agrovaultApi.getRooms(),
        agrovaultApi.getBatches(),
        agrovaultApi.getFarmers(),
        agrovaultApi.getBuyers(),
        agrovaultApi.getAnalytics(),
        agrovaultApi.getAiRisk(),
      ]);
      setHealth(h);
      setRooms(r);
      setBatches(b);
      setFarmers(f);
      setBuyers(buy);
      setAnalytics(an);
      setAiRisk(ai);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err.message || 'Backend API unreachable on port 8080');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
    const timer = setInterval(refreshAll, 5000);
    return () => clearInterval(timer);
  }, [refreshAll]);

  const aiMap = useMemo(() => {
    const map = {};
    (aiRisk.predictions || []).forEach((p) => {
      map[p.batch_id] = p;
    });
    return map;
  }, [aiRisk]);

  const visibleBatches = useMemo(() => {
    return batches.filter(
      (b) => b.status !== 'DEPLETED' && b.quantityKg > 0 && (!selectedRoomId || b.roomId === selectedRoomId)
    );
  }, [batches, selectedRoomId]);

  const handleOverheat = async (roomId) => {
    try {
      setErrorMsg('');
      const res = await agrovaultApi.triggerOverheat(roomId);
      setRooms(res.rooms);
      setBatches(res.batches);
      pushLog(`THERMAL ALERT in ${roomId}! Stock automatically evacuated to safe chamber.`);
      refreshAll();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleCoolRoom = async (roomId) => {
    try {
      setErrorMsg('');
      await agrovaultApi.coolRoom(roomId);
      pushLog(`Room ${roomId} cooling system restored to normal operating range.`);
      refreshAll();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const executeOrderAndDispatch = async (buyerId, cropName, quantityKg) => {
    try {
      setErrorMsg('');
      const batchRoomMap = {};
      batches.forEach((b) => {
        batchRoomMap[b.batchId] = b.roomId;
      });

      const res = await agrovaultApi.placeOrder({
        buyerId,
        cropName,
        quantityKg: Number(quantityKg),
      });

      const allocsWithRoom = (res.allocations || []).map((a) => ({
        ...a,
        fromRoomId: batchRoomMap[a.batchId] || 'R001',
      }));
      const allocIds = new Set(allocsWithRoom.map((a) => a.batchId));

      setHighlightedBatchIds(allocIds);
      setTimeout(() => setHighlightedBatchIds(new Set()), 2200);

      setDispatchEvent({
        id: Date.now(),
        orderId: res.order.orderId,
        cropName: res.order.cropName,
        totalKg: res.order.requestedQuantityKg,
        totalAmount: res.order.totalAmount,
        allocations: allocsWithRoom,
      });

      const summary = allocsWithRoom
        .map((a) => `${a.batchId}: ${a.allocatedQuantityKg}kg (₹${a.amount})`)
        .join(' • ');
      pushLog(`Order ${res.order.orderId} dispatched by 3D truck (₹${res.order.totalAmount}) → ${summary}`);
      refreshAll();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    await executeOrderAndDispatch(orderForm.buyerId, orderForm.cropName, orderForm.quantityKg);
  };

  const handleAddBatch = async (e) => {
    e.preventDefault();
    try {
      setErrorMsg('');
      const created = await agrovaultApi.addBatch({
        farmerId: batchForm.farmerId,
        cropName: batchForm.cropName,
        quantityKg: Number(batchForm.quantityKg),
        daysToExpiry: Number(batchForm.daysToExpiry),
        roomId: batchForm.roomId,
        pricePerKg: Number(batchForm.pricePerKg),
      });
      pushLog(`Added batch ${created.batchId} (${created.quantityKg} kg ${created.cropName}) to ${created.roomId}.`);
      refreshAll();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleResetDemo = async () => {
    try {
      setErrorMsg('');
      await agrovaultApi.resetDemo();
      setSelectedRoomId(null);
      setSelectedBatch(null);
      setDispatchEvent(null);
      pushLog('Demo cold rooms & FEFO produce dataset restored.');
      refreshAll();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="border-b border-slate-800 bg-slate-900/75 backdrop-blur px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400">
            <Box className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight">
              AgroVault <span className="text-emerald-400">3D Digital Twin</span>
            </h1>
            <p className="text-xs text-slate-400">
              React Three Fiber + Spring Boot FEFO Engine + Python FastAPI AI
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${
              health
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-red-500/15 border-red-500/40 text-red-300'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Java API: {health ? health.databaseMode : 'offline'}
          </span>
          <span
            className={`px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${
              aiRisk.aiServiceOnline
                ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            Python AI: {aiRisk.aiServiceOnline ? 'online' : 'fallback'}
          </span>
          <button
            onClick={handleResetDemo}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 transition flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reset Demo
          </button>
        </div>
      </header>

      {errorMsg && (
        <div className="bg-red-950/70 border-b border-red-700/60 px-6 py-2 text-xs text-red-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Split Workspace */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* 3D Canvas Viewport */}
        <section className="lg:col-span-8 relative h-[460px] lg:h-auto min-h-[460px] border-b lg:border-b-0 lg:border-r border-slate-800">
          {loading ? (
            <div className="w-full h-full flex items-center justify-center text-sm text-slate-400">
              Connecting to AgroVault 3D Telemetry...
            </div>
          ) : (
            <WarehouseScene3D
              rooms={rooms}
              batches={batches}
              aiPredictions={aiRisk.predictions}
              selectedRoomId={selectedRoomId}
              selectedBatchId={selectedBatch?.batchId}
              highlightedBatchIds={highlightedBatchIds}
              autoRotate={autoRotate}
              dispatchEvent={dispatchEvent}
              onDispatchComplete={() => setDispatchEvent(null)}
              onSelectRoom={(id) => setSelectedRoomId((prev) => (prev === id ? null : id))}
              onSelectBatch={(b) => setSelectedBatch(b)}
            />
          )}

          {/* Top-left 3D Controls Overlay */}
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
            <button
              onClick={() => setAutoRotate((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-slate-900/85 backdrop-blur border border-slate-700 text-xs hover:border-sky-400 transition"
            >
              Auto-Orbit: {autoRotate ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => executeOrderAndDispatch('B001', 'Tomatoes', 300)}
              disabled={Boolean(dispatchEvent)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg transition"
            >
              <Truck className="w-3.5 h-3.5" />
              {dispatchEvent ? 'Dispatching Truck...' : 'Quick Dispatch (300 kg Tomatoes)'}
            </button>
            {selectedRoomId && (
              <button
                onClick={() => setSelectedRoomId(null)}
                className="px-3 py-1.5 rounded-lg bg-sky-600/90 text-white text-xs font-medium"
              >
                Filter: {selectedRoomId} (Clear)
              </button>
            )}
          </div>

          {/* Bottom-left Legend */}
          <div className="absolute bottom-3 left-3 bg-slate-900/85 backdrop-blur border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs space-y-1 pointer-events-none">
            <div className="font-semibold text-slate-200">3D Crate Legend (FEFO + AI Risk)</div>
            <div className="flex flex-wrap gap-3 text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" /> Critical (&le; 2d / Overheat)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" /> Warning (3–4d)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Safe (5+ days)
              </span>
            </div>
          </div>
        </section>

        {/* Right HUD Control Panel */}
        <aside className="lg:col-span-4 bg-slate-900/50 flex flex-col max-h-[calc(100vh-65px)] overflow-y-auto">
          {/* KPI Strip */}
          {analytics && (
            <div className="grid grid-cols-3 gap-2 p-4 border-b border-slate-800">
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                <div className="text-xs text-slate-400">Stored</div>
                <div className="text-sm font-bold text-sky-400">
                  {analytics.totalAvailableKg.toFixed(0)} kg
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                <div className="text-xs text-slate-400">Sold (FEFO)</div>
                <div className="text-sm font-bold text-emerald-400">
                  {analytics.totalProduceSoldKg.toFixed(0)} kg
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                <div className="text-xs text-slate-400">Waste Saved</div>
                <div className="text-sm font-bold text-amber-400">
                  {analytics.estimatedWastagePreventedKg.toFixed(0)} kg
                </div>
              </div>
            </div>
          )}

          {/* Tab Switcher */}
          <div className="grid grid-cols-3 border-b border-slate-800 text-xs font-medium">
            <button
              onClick={() => setActiveTab('rooms')}
              className={`py-2.5 border-b-2 transition ${
                activeTab === 'rooms'
                  ? 'border-sky-400 text-sky-300 bg-slate-900/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Cold Rooms
            </button>
            <button
              onClick={() => setActiveTab('orders')}
              className={`py-2.5 border-b-2 transition ${
                activeTab === 'orders'
                  ? 'border-emerald-400 text-emerald-300 bg-slate-900/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              FEFO & Orders
            </button>
            <button
              onClick={() => setActiveTab('ai')}
              className={`py-2.5 border-b-2 transition ${
                activeTab === 'ai'
                  ? 'border-purple-400 text-purple-300 bg-slate-900/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              AI & Payouts
            </button>
          </div>

          <div className="p-4 space-y-4 flex-1">
            {activeTab === 'rooms' && (
              <>
                <div className="space-y-2.5">
                  {rooms.map((room) => (
                    <div
                      key={room.roomId}
                      className={`p-3 rounded-xl border transition ${
                        room.unsafe
                          ? 'bg-red-950/30 border-red-500/60'
                          : selectedRoomId === room.roomId
                          ? 'bg-slate-800/80 border-sky-400'
                          : 'bg-slate-900 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          onClick={() =>
                            setSelectedRoomId((prev) => (prev === room.roomId ? null : room.roomId))
                          }
                          className="text-left"
                        >
                          <div className="text-sm font-semibold">
                            {room.roomId} — {room.roomName}
                          </div>
                          <div className="text-xs text-slate-400">
                            {room.batchCount} active batch(es) • {room.usedKg} / {room.capacityKg} kg
                          </div>
                        </button>
                        <span
                          className={`text-xs font-mono font-bold px-2 py-1 rounded ${
                            room.unsafe
                              ? 'bg-red-500/20 text-red-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {Number(room.currentTemp).toFixed(1)}°C
                        </span>
                      </div>

                      <div className="mt-2.5 flex gap-2">
                        <button
                          onClick={() => handleOverheat(room.roomId)}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 hover:bg-red-500/25 text-xs flex items-center justify-center gap-1"
                        >
                          <Flame className="w-3.5 h-3.5" />
                          Trigger Overheat
                        </button>
                        <button
                          onClick={() => handleCoolRoom(room.roomId)}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-300 hover:bg-sky-500/25 text-xs flex items-center justify-center gap-1"
                        >
                          <Snowflake className="w-3.5 h-3.5" />
                          Cool Room
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Active FEFO Batches */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Active Batches {selectedRoomId ? `in ${selectedRoomId}` : '(FEFO Priority)'}
                  </h3>
                  {visibleBatches.map((b) => {
                    const ai = aiMap[b.batchId];
                    return (
                      <div
                        key={b.batchId}
                        onClick={() => setSelectedBatch(b)}
                        className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600 cursor-pointer flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-semibold">
                            {b.cropName} <span className="text-slate-400">({b.batchId})</span>
                          </div>
                          <div className="text-slate-400">
                            {b.farmerName} • Room {b.roomId}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-semibold">{b.quantityKg} kg</div>
                          <div className="text-slate-400">
                            {b.daysToExpiry}d left {ai ? `• ${ai.risk_level}` : ''}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {activeTab === 'orders' && (
              <>
                {/* Place Bulk Order Form */}
                <form
                  onSubmit={handlePlaceOrder}
                  className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-3"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                    <ShoppingCart className="w-4 h-4" />
                    Place Bulk Order (FEFO Allocation)
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-slate-400">Buyer</span>
                      <select
                        value={orderForm.buyerId}
                        onChange={(e) => setOrderForm({ ...orderForm, buyerId: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5"
                      >
                        {buyers.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.id} — {b.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Crop</span>
                      <input
                        type="text"
                        value={orderForm.cropName}
                        onChange={(e) => setOrderForm({ ...orderForm, cropName: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1 text-xs">
                    <span className="text-slate-400">Quantity (kg)</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={orderForm.quantityKg}
                      onChange={(e) => setOrderForm({ ...orderForm, quantityKg: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5"
                    />
                  </label>
                  <button
                    type="submit"
                    className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                  >
                    Execute FEFO Order
                  </button>
                </form>

                {/* Add Produce Batch Form */}
                <form
                  onSubmit={handleAddBatch}
                  className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-3"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
                    <PackagePlus className="w-4 h-4" />
                    Register New Produce Batch
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-slate-400">Farmer</span>
                      <select
                        value={batchForm.farmerId}
                        onChange={(e) => setBatchForm({ ...batchForm, farmerId: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5"
                      >
                        {farmers.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.id} — {f.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Cold Room</span>
                      <select
                        value={batchForm.roomId}
                        onChange={(e) => setBatchForm({ ...batchForm, roomId: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5"
                      >
                        {rooms.map((r) => (
                          <option key={r.roomId} value={r.roomId}>
                            {r.roomId}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Crop Name</span>
                      <input
                        type="text"
                        value={batchForm.cropName}
                        onChange={(e) => setBatchForm({ ...batchForm, cropName: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Qty (kg)</span>
                      <input
                        type="number"
                        min="1"
                        value={batchForm.quantityKg}
                        onChange={(e) => setBatchForm({ ...batchForm, quantityKg: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Days to Expiry</span>
                      <input
                        type="number"
                        min="1"
                        value={batchForm.daysToExpiry}
                        onChange={(e) => setBatchForm({ ...batchForm, daysToExpiry: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Price (₹/kg)</span>
                      <input
                        type="number"
                        min="1"
                        value={batchForm.pricePerKg}
                        onChange={(e) => setBatchForm({ ...batchForm, pricePerKg: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5"
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition"
                  >
                    Add Batch to 3D Storage
                  </button>
                </form>
              </>
            )}

            {activeTab === 'ai' && (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5" />
                      AI Spoilage & Dynamic Pricing
                    </h3>
                    <span className="text-xs text-slate-400">{aiRisk.source}</span>
                  </div>

                  {(aiRisk.predictions || []).map((p) => (
                    <div
                      key={p.batch_id}
                      className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">
                          {p.batch_id} • {p.crop_name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-semibold ${
                            p.risk_level === 'CRITICAL'
                              ? 'bg-red-500/20 text-red-300'
                              : p.risk_level === 'WARNING'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {p.risk_level} ({p.spoilage_risk_score}%)
                        </span>
                      </div>
                      <div className="text-slate-300">
                        Effective life: <strong>{p.adjusted_shelf_life_days}d</strong> • Suggested
                        price: <strong>₹{p.recommended_price_per_kg}/kg</strong>
                        {p.recommended_discount_pct > 0 && ` (-${p.recommended_discount_pct}%)`}
                      </div>
                      <div className="text-slate-400">{p.advisory}</div>
                    </div>
                  ))}
                </div>

                {/* Farmer Payouts */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5" />
                    Farmer Earnings
                  </h3>
                  {farmers.map((f) => {
                    const earned = Math.max(
                      f.totalEarnings || 0,
                      analytics?.farmerEarnings?.[f.id.toUpperCase()] || 0
                    );
                    return (
                      <div
                        key={f.id}
                        className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-semibold">{f.name}</div>
                          <div className="text-slate-400">
                            {f.id} • {f.location}
                          </div>
                        </div>
                        <div className="font-mono font-bold text-emerald-400">
                          ₹{earned.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Live Activity Log */}
            <div className="pt-2 border-t border-slate-800 space-y-1.5">
              <div className="text-xs font-semibold text-slate-400">Event Feed</div>
              {logs.length === 0 ? (
                <div className="text-xs text-slate-500">
                  Interact with 3D rooms, FEFO orders, or thermal sensors to view events.
                </div>
              ) : (
                logs.map((l) => (
                  <div
                    key={l.id}
                    className="text-xs text-slate-300 border-l-2 border-emerald-500 pl-2 py-0.5"
                  >
                    {l.msg}
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
