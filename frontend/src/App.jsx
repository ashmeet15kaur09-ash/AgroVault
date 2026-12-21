import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Box,
  Camera,
  Cpu,
  Flame,
  PackagePlus,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Snowflake,
  Sun,
  Tag,
  Tractor,
  TrendingUp,
  Truck,
  UserCheck,
} from 'lucide-react';
import WarehouseScene3D from './components/WarehouseScene3D';
import AnalyticsChartsTab from './components/AnalyticsChartsTab';
import { agrovaultApi } from './api/agrovaultApi';

export default function App() {
  const [health, setHealth] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [batches, setBatches] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [aiRisk, setAiRisk] = useState({ aiServiceOnline: false, predictions: [] });
  const [tempHistory, setTempHistory] = useState([]);

  // Role Switcher: admin | farmer | buyer
  const [activeRole, setActiveRole] = useState('admin');
  const [activeFarmerId, setActiveFarmerId] = useState('F001');
  const [activeBuyerId, setActiveBuyerId] = useState('B001');

  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [highlightedBatchIds, setHighlightedBatchIds] = useState(new Set());
  const [dispatchEvent, setDispatchEvent] = useState(null);
  const [evacuationEvent, setEvacuationEvent] = useState(null);
  const [cameraPreset, setCameraPreset] = useState({ key: 'overview', seq: 0 });
  const [autoRotate, setAutoRotate] = useState(true);
  const [activeTab, setActiveTab] = useState('rooms'); // rooms | orders | charts | ai
  const [logs, setLogs] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(true);

  // Order + AI Checkout Quote state
  const [orderForm, setOrderForm] = useState({
    buyerId: 'B001',
    cropName: 'Tomatoes',
    quantityKg: 300,
    applyDynamicDiscount: true,
  });
  const [orderQuote, setOrderQuote] = useState(null);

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

  const appendTempSnapshot = useCallback((roomList) => {
    if (!roomList || roomList.length === 0) return;
    const nowLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const entry = { time: nowLabel };
    roomList.forEach((r) => {
      entry[r.roomId] = Number(Number(r.currentTemp).toFixed(1));
    });
    setTempHistory((prev) => [...prev.slice(-14), entry]);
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
      appendTempSnapshot(r);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err.message || 'Backend API unreachable on port 8080');
    } finally {
      setLoading(false);
    }
  }, [appendTempSnapshot]);

  useEffect(() => {
    refreshAll();
    const timer = setInterval(refreshAll, 5000);
    return () => clearInterval(timer);
  }, [refreshAll]);

  // Live Checkout Quote preview whenever crop, quantity, or inventory changes
  useEffect(() => {
    const qty = Number(orderForm.quantityKg);
    if (!orderForm.cropName.trim() || !qty || qty <= 0) {
      setOrderQuote(null);
      return;
    }
    let cancelled = false;
    agrovaultApi
      .getOrderQuote({ cropName: orderForm.cropName, quantityKg: qty })
      .then((q) => {
        if (!cancelled) setOrderQuote(q);
      })
      .catch(() => {
        if (!cancelled) setOrderQuote(null);
      });
    return () => {
      cancelled = true;
    };
  }, [orderForm.cropName, orderForm.quantityKg, batches]);

  // Sync forms when switching into Farmer / Buyer role
  const handleSwitchRole = (role) => {
    setActiveRole(role);
    if (role === 'buyer') {
      setOrderForm((prev) => ({ ...prev, buyerId: activeBuyerId }));
      setActiveTab('orders');
    } else if (role === 'farmer') {
      setBatchForm((prev) => ({ ...prev, farmerId: activeFarmerId }));
      setActiveTab('orders');
    } else {
      setActiveTab('rooms');
    }
  };

  const aiMap = useMemo(() => {
    const map = {};
    (aiRisk.predictions || []).forEach((p) => {
      map[p.batch_id] = p;
    });
    return map;
  }, [aiRisk]);

  const solarMetrics = useMemo(() => {
    const unsafeCount = rooms.filter((r) => r.unsafe).length;
    return {
      outputKw: (42.6 - unsafeCount * 3.8).toFixed(1),
      batteryPct: Math.max(76, 94 - unsafeCount * 6),
    };
  }, [rooms]);

  const visibleBatches = useMemo(() => {
    return batches.filter((b) => {
      if (b.status === 'DEPLETED' || b.quantityKg <= 0) return false;
      if (selectedRoomId && b.roomId !== selectedRoomId) return false;
      if (activeRole === 'farmer' && b.farmerId?.toUpperCase() !== activeFarmerId.toUpperCase()) {
        return false;
      }
      return true;
    });
  }, [batches, selectedRoomId, activeRole, activeFarmerId]);

  const triggerCameraPreset = (key) => {
    setCameraPreset((prev) => ({ key, seq: prev.seq + 1 }));
  };

  const handleRoomSelect = (roomId) => {
    setSelectedRoomId((prev) => {
      const next = prev === roomId ? null : roomId;
      triggerCameraPreset(next || 'overview');
      return next;
    });
  };

  const handleOverheat = async (roomId) => {
    try {
      setErrorMsg('');
      const res = await agrovaultApi.triggerOverheat(roomId);
      setRooms(res.rooms);
      setBatches(res.batches);
      appendTempSnapshot(res.rooms);

      if (res.evacuations && res.evacuations.length > 0) {
        const targetRoomId = res.evacuations[0].toRoomId;
        setEvacuationEvent({
          id: Date.now(),
          fromRoomId: roomId,
          toRoomId: targetRoomId,
          evacuations: res.evacuations,
        });
        pushLog(
          `THERMAL ALERT in ${roomId}! Autonomous Forklift evacuating ${res.evacuations.length} batch(es) to ${targetRoomId}.`
        );
      } else {
        pushLog(`THERMAL ALERT in ${roomId}! Cooling strobe active (0 active batches inside).`);
      }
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

  const executeOrderAndDispatch = async (buyerId, cropName, quantityKg, applyDynamicDiscount = true) => {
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
        applyDynamicDiscount,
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

      const savingsNote =
        res.discountSavings > 0 ? ` (AI saved ₹${res.discountSavings.toLocaleString('en-IN')}!)` : '';
      const summary = allocsWithRoom
        .map((a) => `${a.batchId}: ${a.allocatedQuantityKg}kg (₹${a.amount})`)
        .join(' • ');
      pushLog(
        `Order ${res.order.orderId} dispatched — ₹${res.order.totalAmount}${savingsNote} → ${summary}`
      );
      refreshAll();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    await executeOrderAndDispatch(
      orderForm.buyerId,
      orderForm.cropName,
      orderForm.quantityKg,
      orderForm.applyDynamicDiscount
    );
  };

  const handleAddBatch = async (e) => {
    e.preventDefault();
    try {
      setErrorMsg('');
      const farmerIdToUse = activeRole === 'farmer' ? activeFarmerId : batchForm.farmerId;
      const created = await agrovaultApi.addBatch({
        farmerId: farmerIdToUse,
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
      setEvacuationEvent(null);
      triggerCameraPreset('overview');
      pushLog('Demo cold rooms & FEFO produce dataset restored.');
      refreshAll();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const activeFarmer = farmers.find((f) => f.id === activeFarmerId);
  const activeBuyer = buyers.find((b) => b.id === activeBuyerId);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navbar with Role Switcher */}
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
              React Three Fiber + Spring Boot FEFO + Python AI Dynamic Pricing
            </p>
          </div>
        </div>

        {/* Role Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-0.5 text-xs">
            <button
              onClick={() => handleSwitchRole('admin')}
              className={`px-2.5 py-1.5 rounded-md flex items-center gap-1.5 transition ${
                activeRole === 'admin'
                  ? 'bg-sky-600 text-white font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin
            </button>
            <button
              onClick={() => handleSwitchRole('farmer')}
              className={`px-2.5 py-1.5 rounded-md flex items-center gap-1.5 transition ${
                activeRole === 'farmer'
                  ? 'bg-amber-600 text-white font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Tractor className="w-3.5 h-3.5" />
              Farmer
            </button>
            <button
              onClick={() => handleSwitchRole('buyer')}
              className={`px-2.5 py-1.5 rounded-md flex items-center gap-1.5 transition ${
                activeRole === 'buyer'
                  ? 'bg-emerald-600 text-white font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Buyer
            </button>
          </div>

          {activeRole === 'farmer' && farmers.length > 0 && (
            <select
              value={activeFarmerId}
              onChange={(e) => {
                setActiveFarmerId(e.target.value);
                setBatchForm((prev) => ({ ...prev, farmerId: e.target.value }));
              }}
              className="text-xs bg-slate-950 border border-amber-500/40 rounded-lg px-2.5 py-1.5 text-amber-200"
            >
              {farmers.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.id} — {f.name}
                </option>
              ))}
            </select>
          )}

          {activeRole === 'buyer' && buyers.length > 0 && (
            <select
              value={activeBuyerId}
              onChange={(e) => {
                setActiveBuyerId(e.target.value);
                setOrderForm((prev) => ({ ...prev, buyerId: e.target.value }));
              }}
              className="text-xs bg-slate-950 border border-emerald-500/40 rounded-lg px-2.5 py-1.5 text-emerald-200"
            >
              {buyers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id} — {b.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Status Pills & Reset */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${
              health
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-red-500/15 border-red-500/40 text-red-300'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Java: {health ? health.databaseMode : 'offline'}
          </span>
          <span
            className={`px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${
              aiRisk.aiServiceOnline
                ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            AI: {aiRisk.aiServiceOnline ? 'online' : 'fallback'}
          </span>
          <span className="px-2.5 py-1 rounded-full border bg-amber-500/10 border-amber-500/30 text-amber-300 flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5" />
            {solarMetrics.outputKw} kW
          </span>
          <button
            onClick={handleResetDemo}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 transition flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reset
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
        <section className="lg:col-span-8 relative h-[480px] lg:h-auto min-h-[480px] border-b lg:border-b-0 lg:border-r border-slate-800">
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
              activeRole={activeRole}
              activeFarmerId={activeFarmerId}
              autoRotate={autoRotate}
              cameraPreset={cameraPreset}
              solarMetrics={solarMetrics}
              dispatchEvent={dispatchEvent}
              evacuationEvent={evacuationEvent}
              onDispatchComplete={() => setDispatchEvent(null)}
              onEvacuationComplete={() => setEvacuationEvent(null)}
              onSelectRoom={handleRoomSelect}
              onSelectBatch={(b) => setSelectedBatch(b)}
            />
          )}

          {/* Top-left 3D Camera Presets & Quick Dispatch */}
          <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
              <div className="inline-flex items-center gap-1 bg-slate-900/85 backdrop-blur border border-slate-700 rounded-lg p-1 text-xs">
                <Camera className="w-3.5 h-3.5 text-slate-400 ml-1" />
                {['overview', 'R001', 'R002', 'R003', 'bay'].map((preset) => (
                  <button
                    key={preset}
                    onClick={() => {
                      triggerCameraPreset(preset);
                      if (preset.startsWith('R')) setSelectedRoomId(preset);
                      else setSelectedRoomId(null);
                    }}
                    className={`px-2 py-1 rounded transition capitalize ${
                      cameraPreset.key === preset
                        ? 'bg-sky-600 text-white font-semibold'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {preset === 'bay' ? 'Loading Bay' : preset}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setAutoRotate((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900/85 backdrop-blur border border-slate-700 text-xs hover:border-sky-400 transition"
              >
                Orbit: {autoRotate ? 'ON' : 'OFF'}
              </button>
            </div>

            {activeRole !== 'farmer' && (
              <button
                onClick={() =>
                  executeOrderAndDispatch(
                    activeRole === 'buyer' ? activeBuyerId : 'B001',
                    'Tomatoes',
                    300,
                    true
                  )
                }
                disabled={Boolean(dispatchEvent)}
                className="pointer-events-auto px-3 py-1.5 rounded-lg bg-emerald-600/95 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg transition"
              >
                <Truck className="w-3.5 h-3.5" />
                {dispatchEvent ? 'Dispatching Truck...' : 'Quick Dispatch (300 kg Tomatoes)'}
              </button>
            )}
          </div>

          {/* Bottom-left Legend */}
          <div className="absolute bottom-3 left-3 bg-slate-900/85 backdrop-blur border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs space-y-1 pointer-events-none">
            <div className="font-semibold text-slate-200">
              3D Digital Twin • Hover crates for AI Risk & Discount
            </div>
            <div className="flex flex-wrap gap-3 text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" /> Critical (&le;2d / Overheat)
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
          {/* Role Banner + KPI Strip */}
          {analytics && (
            <div className="p-4 border-b border-slate-800 space-y-2.5">
              {activeRole === 'farmer' && activeFarmer && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-amber-300">
                      Farmer Portal: {activeFarmer.name}
                    </div>
                    <div className="text-slate-400">{activeFarmer.location} • Highlighting your 3D crates</div>
                  </div>
                  <div className="font-mono font-bold text-emerald-400 text-sm">
                    ₹
                    {Math.max(
                      activeFarmer.totalEarnings || 0,
                      analytics.farmerEarnings?.[activeFarmer.id.toUpperCase()] || 0
                    ).toLocaleString('en-IN')}
                  </div>
                </div>
              )}

              {activeRole === 'buyer' && activeBuyer && (
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-emerald-300">
                      Buyer Portal: {activeBuyer.name}
                    </div>
                    <div className="text-slate-400">AI dynamic FEFO clearance discounts enabled</div>
                  </div>
                  <Tag className="w-4 h-4 text-emerald-400" />
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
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
            </div>
          )}

          {/* Tab Switcher */}
          <div className="grid grid-cols-4 border-b border-slate-800 text-xs font-medium">
            <button
              onClick={() => setActiveTab('rooms')}
              className={`py-2.5 border-b-2 transition ${
                activeTab === 'rooms'
                  ? 'border-sky-400 text-sky-300 bg-slate-900/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Rooms
            </button>
            <button
              onClick={() => setActiveTab('orders')}
              className={`py-2.5 border-b-2 transition ${
                activeTab === 'orders'
                  ? 'border-emerald-400 text-emerald-300 bg-slate-900/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {activeRole === 'buyer' ? 'Deals' : activeRole === 'farmer' ? 'My Stock' : 'Orders'}
            </button>
            <button
              onClick={() => setActiveTab('charts')}
              className={`py-2.5 border-b-2 transition flex items-center justify-center gap-1 ${
                activeTab === 'charts'
                  ? 'border-amber-400 text-amber-300 bg-slate-900/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Charts
            </button>
            <button
              onClick={() => setActiveTab('ai')}
              className={`py-2.5 border-b-2 transition ${
                activeTab === 'ai'
                  ? 'border-purple-400 text-purple-300 bg-slate-900/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              AI Risk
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
                        <button onClick={() => handleRoomSelect(room.roomId)} className="text-left">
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

                      {activeRole === 'admin' && (
                        <div className="mt-2.5 flex gap-2">
                          <button
                            onClick={() => handleOverheat(room.roomId)}
                            className="flex-1 py-1.5 px-2 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 hover:bg-red-500/25 text-xs flex items-center justify-center gap-1"
                          >
                            <Flame className="w-3.5 h-3.5" />
                            Overheat + AGV
                          </button>
                          <button
                            onClick={() => handleCoolRoom(room.roomId)}
                            className="flex-1 py-1.5 px-2 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-300 hover:bg-sky-500/25 text-xs flex items-center justify-center gap-1"
                          >
                            <Snowflake className="w-3.5 h-3.5" />
                            Cool Room
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {activeRole === 'farmer' ? `${activeFarmerId} Batches` : 'Active Batches'}{' '}
                    {selectedRoomId ? `in ${selectedRoomId}` : '(FEFO Priority)'}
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
                            {b.daysToExpiry}d left{' '}
                            {ai?.recommended_discount_pct > 0
                              ? `• -${ai.recommended_discount_pct}%`
                              : ''}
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
                {/* Buyer & Admin: Place Order with Auto-Applied AI Dynamic Checkout */}
                {activeRole !== 'farmer' && (
                  <form
                    onSubmit={handlePlaceOrder}
                    className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                        <ShoppingCart className="w-4 h-4" />
                        FEFO Dynamic Checkout
                      </div>
                      <span className="text-xs text-slate-400">Auto-Discounts</span>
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

                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={orderForm.applyDynamicDiscount}
                        onChange={(e) =>
                          setOrderForm({ ...orderForm, applyDynamicDiscount: e.target.checked })
                        }
                        className="accent-emerald-500"
                      />
                      Auto-apply AI shelf-life markdown discounts
                    </label>

                    {/* Live Checkout Quote Breakdown */}
                    {orderQuote && (
                      <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">
                            Available: {orderQuote.availableKg} kg
                          </span>
                          <span
                            className={
                              orderQuote.sufficient ? 'text-emerald-400' : 'text-red-400'
                            }
                          >
                            {orderQuote.sufficient ? 'Stock Ready' : 'Insufficient Stock'}
                          </span>
                        </div>
                        {orderQuote.breakdown.map((row) => (
                          <div
                            key={row.batchId}
                            className="flex items-center justify-between text-slate-300"
                          >
                            <span>
                              {row.batchId} ({row.allocatedQuantityKg}kg, {row.daysToExpiry}d)
                            </span>
                            <span className="font-mono">
                              {row.discountPct > 0 && orderForm.applyDynamicDiscount ? (
                                <>
                                  <span className="line-through text-slate-500 mr-1">
                                    ₹{row.lineOriginal}
                                  </span>
                                  <span className="text-emerald-400 font-semibold">
                                    ₹{row.lineTotal} (-{row.discountPct}%)
                                  </span>
                                </>
                              ) : (
                                `₹${row.lineOriginal}`
                              )}
                            </span>
                          </div>
                        ))}
                        <div className="pt-1.5 border-t border-slate-800 flex items-center justify-between font-semibold">
                          <span>Checkout Total:</span>
                          <span className="font-mono text-sm text-emerald-400">
                            ₹
                            {(orderForm.applyDynamicDiscount
                              ? orderQuote.discountedTotal
                              : orderQuote.originalTotal
                            ).toLocaleString('en-IN')}
                            {orderForm.applyDynamicDiscount && orderQuote.totalSavings > 0 && (
                              <span className="ml-1.5 text-xs text-amber-300">
                                (Save ₹{orderQuote.totalSavings})
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition flex items-center justify-center gap-1.5"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      Execute Order & Dispatch Truck
                    </button>
                  </form>
                )}

                {/* Farmer & Admin: Register New Produce Batch */}
                {activeRole !== 'buyer' && (
                  <form
                    onSubmit={handleAddBatch}
                    className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
                      <PackagePlus className="w-4 h-4" />
                      Register Produce Batch
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <label className="space-y-1">
                        <span className="text-slate-400">Farmer</span>
                        <select
                          value={activeRole === 'farmer' ? activeFarmerId : batchForm.farmerId}
                          disabled={activeRole === 'farmer'}
                          onChange={(e) => setBatchForm({ ...batchForm, farmerId: e.target.value })}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 disabled:opacity-60"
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
                          onChange={(e) =>
                            setBatchForm({ ...batchForm, quantityKg: e.target.value })
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400">Days to Expiry</span>
                        <input
                          type="number"
                          min="1"
                          value={batchForm.daysToExpiry}
                          onChange={(e) =>
                            setBatchForm({ ...batchForm, daysToExpiry: e.target.value })
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400">Price (₹/kg)</span>
                        <input
                          type="number"
                          min="1"
                          value={batchForm.pricePerKg}
                          onChange={(e) =>
                            setBatchForm({ ...batchForm, pricePerKg: e.target.value })
                          }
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
                )}

                {/* Buyer Deals / Farmer Active Stock List */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {activeRole === 'buyer' ? 'Live Discounted FEFO Deals' : 'Your Active Batches'}
                  </h3>
                  {visibleBatches.map((b) => {
                    const ai = aiMap[b.batchId];
                    const disc = ai?.recommended_discount_pct || 0;
                    const effPrice = ai?.recommended_price_per_kg || b.pricePerKg;
                    return (
                      <div
                        key={b.batchId}
                        className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-semibold flex items-center gap-1.5">
                            <span>
                              {b.cropName} ({b.batchId})
                            </span>
                            {disc > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold">
                                -{disc}% OFF
                              </span>
                            )}
                          </div>
                          <div className="text-slate-400">
                            Room {b.roomId} • {b.daysToExpiry}d left
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="font-semibold">{b.quantityKg} kg</div>
                          <div className="text-emerald-400">₹{effPrice}/kg</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {activeTab === 'charts' && (
              <AnalyticsChartsTab
                tempHistory={tempHistory}
                batches={batches}
                farmers={farmers}
                analytics={analytics}
              />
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
                        Effective life: <strong>{p.adjusted_shelf_life_days}d</strong> • Checkout
                        price: <strong>₹{p.recommended_price_per_kg}/kg</strong>
                        {p.recommended_discount_pct > 0 && ` (-${p.recommended_discount_pct}%)`}
                      </div>
                      <div className="text-slate-400">{p.advisory}</div>
                    </div>
                  ))}
                </div>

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
                  Use Camera presets, Overheat + AGV, or Dynamic Checkout to see live events.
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
