import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Grid, Html, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

const ROOM_POSITIONS = {
  R001: [-4.6, 0, 0],
  R002: [0, 0, 0],
  R003: [4.6, 0, 0],
};

function getRoomPosition(roomId, index = 0) {
  if (ROOM_POSITIONS[roomId]) return ROOM_POSITIONS[roomId];
  return [(index - 1) * 4.6, 0, 0];
}

function getCrateColor(daysToExpiry, riskLevel, isHighlighted) {
  if (isHighlighted) return '#a855f7';
  if (riskLevel === 'CRITICAL' || daysToExpiry <= 2) return '#ef4444';
  if (riskLevel === 'WARNING' || daysToExpiry <= 4) return '#f59e0b';
  return '#10b981';
}

function easeInOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Multi-tier industrial steel pallet rack inside each cold room.
 */
function PalletRack3D({ unsafe }) {
  const uprights = [
    [-1.25, 1.25, -1.15],
    [1.25, 1.25, -1.15],
    [-1.25, 1.25, 1.15],
    [1.25, 1.25, 1.15],
  ];
  const shelfHeights = [0.28, 1.32];
  const beamColor = unsafe ? '#f87171' : '#f97316';

  return (
    <group>
      {/* 4 Vertical Steel Corner Uprights */}
      {uprights.map((pos, i) => (
        <mesh key={i} position={pos}>
          <boxGeometry args={[0.08, 2.25, 0.08]} />
          <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.3} />
        </mesh>
      ))}

      {/* Side Cross Braces */}
      {[-1.25, 1.25].map((x, idx) => (
        <mesh key={`brace-${idx}`} position={[x, 1.25, 0]} rotation={[Math.PI / 4, 0, 0]}>
          <boxGeometry args={[0.03, 2.2, 0.03]} />
          <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}

      {/* 2 Horizontal Rack Tiers (Orange Industrial Beams + Slatted Deck) */}
      {shelfHeights.map((y, tierIdx) => (
        <group key={`tier-${tierIdx}`} position={[0, y, 0]}>
          {/* Front & Back Cross Beams */}
          <mesh position={[0, 0, 1.15]}>
            <boxGeometry args={[2.56, 0.08, 0.06]} />
            <meshStandardMaterial color={beamColor} metalness={0.4} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, -1.15]}>
            <boxGeometry args={[2.56, 0.08, 0.06]} />
            <meshStandardMaterial color={beamColor} metalness={0.4} roughness={0.4} />
          </mesh>
          {/* Left & Right Side Beams */}
          <mesh position={[-1.25, 0, 0]}>
            <boxGeometry args={[0.06, 0.08, 2.3]} />
            <meshStandardMaterial color={beamColor} metalness={0.4} roughness={0.4} />
          </mesh>
          <mesh position={[1.25, 0, 0]}>
            <boxGeometry args={[0.06, 0.08, 2.3]} />
            <meshStandardMaterial color={beamColor} metalness={0.4} roughness={0.4} />
          </mesh>

          {/* Wire-mesh Shelf Deck */}
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[2.42, 0.03, 2.22]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function CoolingTurbine({ unsafe }) {
  const rotorRef = useRef();
  useFrame((_, delta) => {
    if (rotorRef.current) {
      rotorRef.current.rotation.y += delta * (unsafe ? 9.0 : 3.2);
    }
  });

  return (
    <group position={[0, 2.95, 0]}>
      <mesh>
        <cylinderGeometry args={[0.7, 0.78, 0.14, 24]} />
        <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
      </mesh>
      <group ref={rotorRef} position={[0, 0.09, 0]}>
        <mesh>
          <boxGeometry args={[1.15, 0.04, 0.14]} />
          <meshStandardMaterial
            color={unsafe ? '#f87171' : '#38bdf8'}
            emissive={unsafe ? '#ef4444' : '#0284c7'}
            emissiveIntensity={0.6}
          />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[1.15, 0.04, 0.14]} />
          <meshStandardMaterial
            color={unsafe ? '#f87171' : '#38bdf8'}
            emissive={unsafe ? '#ef4444' : '#0284c7'}
            emissiveIntensity={0.6}
          />
        </mesh>
      </group>
    </group>
  );
}

function ColdRoom3D({ room, position, isSelected, onSelect }) {
  const pulseRef = useRef();
  const [hovered, setHovered] = useState(false);
  const unsafe = room.unsafe;

  const wireGeom = useMemo(() => new THREE.BoxGeometry(3.26, 2.62, 3.26), []);

  useFrame(({ clock }) => {
    if (pulseRef.current) {
      const s = unsafe ? 0.19 + Math.abs(Math.sin(clock.elapsedTime * 5)) * 0.18 : 0.11;
      pulseRef.current.opacity = s;
    }
  });

  const frameColor = isSelected ? '#ffffff' : hovered ? '#bae6fd' : unsafe ? '#f87171' : '#38bdf8';

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(room.roomId);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Base Insulated Platform */}
      <RoundedBox args={[3.5, 0.2, 3.5]} radius={0.05} position={[0, 0.1, 0]}>
        <meshStandardMaterial
          color={unsafe ? '#450a0a' : '#0f172a'}
          metalness={0.4}
          roughness={0.5}
        />
      </RoundedBox>

      {/* Internal Multi-Tier Pallet Rack */}
      <PalletRack3D unsafe={unsafe} />

      {/* Glass Cold Chamber */}
      <mesh position={[0, 1.5, 0]}>
        <boxGeometry args={[3.25, 2.6, 3.25]} />
        <meshPhysicalMaterial
          ref={pulseRef}
          color={unsafe ? '#ef4444' : '#38bdf8'}
          transparent
          opacity={0.11}
          roughness={0.15}
          metalness={0.1}
          depthWrite={false}
        />
      </mesh>

      {/* Structural Wireframe Outline */}
      <lineSegments position={[0, 1.5, 0]}>
        <edgesGeometry args={[wireGeom]} />
        <lineBasicMaterial color={frameColor} />
      </lineSegments>

      {/* Roof Cooling Turbine */}
      <CoolingTurbine unsafe={unsafe} />

      {/* Floating 3D Telemetry Tag */}
      <Html position={[0, 3.45, 0]} center distanceFactor={14}>
        <button
          onClick={() => onSelect(room.roomId)}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border shadow-lg whitespace-nowrap transition ${
            unsafe
              ? 'bg-red-600/95 border-red-300 text-white animate-pulse'
              : isSelected
              ? 'bg-sky-600/95 border-white text-white'
              : 'bg-slate-900/90 border-slate-700 text-slate-100 hover:border-sky-400'
          }`}
        >
          {room.roomId} • {Number(room.currentTemp).toFixed(1)}°C
        </button>
      </Html>
    </group>
  );
}

function ProduceCrate3D({
  batch,
  targetPosition,
  riskPrediction,
  isSelected,
  isHovered,
  isHighlighted,
  onSelectBatch,
  onHoverBatch,
}) {
  const groupRef = useRef();
  const currentPos = useRef(new THREE.Vector3(...targetPosition));

  const scale = 0.56 + Math.min(batch.quantityKg, 250) / 620;
  const edgeGeom = useMemo(
    () => new THREE.BoxGeometry(scale + 0.015, 0.53, scale + 0.015),
    [scale]
  );

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const target = new THREE.Vector3(...targetPosition);
    const dist = currentPos.current.distanceTo(target);
    currentPos.current.lerp(target, Math.min(1, delta * 4.5));
    const arcY = dist > 0.25 ? Math.sin(Math.min(1, dist / 4.6) * Math.PI) * 1.4 : 0;
    groupRef.current.position.set(
      currentPos.current.x,
      currentPos.current.y + arcY,
      currentPos.current.z
    );

    const targetHoverScale = isHovered || isSelected ? 1.09 : 1.0;
    groupRef.current.scale.lerp(
      new THREE.Vector3(targetHoverScale, targetHoverScale, targetHoverScale),
      Math.min(1, delta * 12)
    );
  });

  const color = getCrateColor(
    batch.daysToExpiry,
    riskPrediction?.risk_level,
    isHighlighted
  );
  const showTooltip = isHovered || isSelected;

  return (
    <group
      ref={groupRef}
      position={targetPosition}
      onClick={(e) => {
        e.stopPropagation();
        onSelectBatch(batch);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHoverBatch(batch.batchId);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onHoverBatch(null);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Miniature Wooden Pallet Base */}
      <mesh position={[0, -0.28, 0]}>
        <boxGeometry args={[scale + 0.12, 0.06, scale + 0.12]} />
        <meshStandardMaterial color="#b45309" roughness={0.85} />
      </mesh>

      {/* Produce Crate Body */}
      <RoundedBox args={[scale, 0.5, scale]} radius={0.04}>
        <meshStandardMaterial
          color={color}
          roughness={0.35}
          metalness={0.15}
          emissive={showTooltip || isHighlighted ? color : '#000000'}
          emissiveIntensity={showTooltip || isHighlighted ? 0.45 : 0}
        />
      </RoundedBox>

      <lineSegments>
        <edgesGeometry args={[edgeGeom]} />
        <lineBasicMaterial color={showTooltip ? '#ffffff' : '#0f172a'} />
      </lineSegments>

      {/* Hover / Selected Floating Tooltip */}
      {showTooltip && (
        <Html position={[0, 0.85, 0]} center distanceFactor={12}>
          <div className="bg-slate-950/95 backdrop-blur border border-slate-500 text-slate-100 px-3 py-2 rounded-xl text-xs shadow-2xl whitespace-nowrap pointer-events-none space-y-0.5">
            <div className="font-bold flex items-center gap-2">
              <span>{batch.batchId}</span>
              <span className="text-emerald-400">{batch.cropName}</span>
            </div>
            <div className="text-slate-300">
              {batch.farmerName} • Room {batch.roomId}
            </div>
            <div className="text-slate-200 font-mono">
              {batch.quantityKg} kg • ₹{batch.pricePerKg}/kg • {batch.daysToExpiry}d left
            </div>
            {riskPrediction && (
              <div
                className={`font-semibold ${
                  riskPrediction.risk_level === 'CRITICAL'
                    ? 'text-red-400'
                    : riskPrediction.risk_level === 'WARNING'
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }`}
              >
                AI Risk: {riskPrediction.risk_level} ({riskPrediction.spoilage_risk_score}%)
                {riskPrediction.recommended_discount_pct > 0
                  ? ` • Suggest -${riskPrediction.recommended_discount_pct}%`
                  : ''}
              </div>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * Loading dock apron & lane markings in front of the cold rooms.
 */
function LoadingBayRoad() {
  return (
    <group position={[0, 0.015, 4.9]}>
      {/* Asphalt / Concrete Lane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[26, 2.7]} />
        <meshStandardMaterial color="#0f172a" roughness={0.9} />
      </mesh>
      {/* Yellow Dock Stripes */}
      {[-1.3, 1.3].map((zOff, i) => (
        <mesh key={i} position={[0, 0.005, zOff]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[26, 0.06]} />
          <meshStandardMaterial color="#eab308" />
        </mesh>
      ))}
      {/* Loading Zone Pad */}
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.4, 2.3]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <Html position={[0, 0.05, 1.6]} center distanceFactor={18}>
        <span className="text-[11px] font-mono uppercase tracking-widest text-amber-400/80 bg-slate-950/75 px-2 py-0.5 rounded border border-amber-500/30 pointer-events-none whitespace-nowrap">
          FEFO Dispatch Loading Bay
        </span>
      </Html>
    </group>
  );
}

/**
 * 3D Refrigerated Delivery Truck + Flying Crate Loading Animation.
 */
function DeliveryTruck3D({ dispatchEvent, roomIndexMap, onDispatchComplete }) {
  const truckRef = useRef();
  const doorRef = useRef();
  const crateRefs = useRef([]);
  const wheelRefs = useRef([]);
  const elapsedRef = useRef(0);
  const completedRef = useRef(false);
  const [phaseLabel, setPhaseLabel] = useState('');

  useEffect(() => {
    elapsedRef.current = 0;
    completedRef.current = false;
    setPhaseLabel('Arriving at Loading Bay...');
  }, [dispatchEvent]);

  useFrame((_, delta) => {
    if (!dispatchEvent || !truckRef.current) return;

    elapsedRef.current += delta;
    const t = elapsedRef.current;

    let truckX = 0;
    let wheelSpeed = 0;
    let nextLabel = '';

    if (t < 1.5) {
      // Phase 1: Arrive from left (-14 -> 0)
      const p = easeInOutCubic(t / 1.5);
      truckX = -14 + 14 * p;
      wheelSpeed = (1 - p) * 10 + 2;
      nextLabel = `Truck Arriving for ${dispatchEvent.orderId}`;
    } else if (t < 4.0) {
      // Phase 2: Docked & Loading Allocated Crates
      truckX = 0;
      wheelSpeed = 0;
      nextLabel = `Loading ${dispatchEvent.totalKg} kg ${dispatchEvent.cropName}...`;
    } else if (t < 6.2) {
      // Phase 3: Depart to right (0 -> +16)
      const p = easeInOutCubic((t - 4.0) / 2.2);
      truckX = 16 * p;
      wheelSpeed = p * 14 + 2;
      nextLabel = `Dispatched! ₹${Number(dispatchEvent.totalAmount).toLocaleString()}`;
    } else {
      if (!completedRef.current) {
        completedRef.current = true;
        onDispatchComplete();
      }
      return;
    }

    if (nextLabel !== phaseLabel) {
      setPhaseLabel(nextLabel);
    }

    truckRef.current.position.set(truckX, 0, 4.9);

    // Spin wheels while rolling
    wheelRefs.current.forEach((w) => {
      if (w) w.rotation.z -= delta * wheelSpeed;
    });

    // Open rear tailgate during loading phase
    if (doorRef.current) {
      const isLoading = t >= 1.4 && t <= 4.1;
      const targetRot = isLoading ? -Math.PI / 2.1 : 0;
      doorRef.current.rotation.x += (targetRot - doorRef.current.rotation.x) * Math.min(1, delta * 8);
    }

    // Animate each allocated batch crate flying from its cold room into the truck trailer
    const allocations = dispatchEvent.allocations || [];
    allocations.forEach((alloc, idx) => {
      const crateMesh = crateRefs.current[idx];
      if (!crateMesh) return;

      const roomBase = roomIndexMap[alloc.fromRoomId] || [0, 0, 0];
      const startX = roomBase[0];
      const startY = 1.05;
      const startZ = roomBase[2];

      // Target slot inside the truck cargo trailer
      const slotOffsetX = -0.8 + (idx % 3) * 0.55;
      const endX = truckX + slotOffsetX;
      const endY = 1.02 + Math.floor(idx / 3) * 0.4;
      const endZ = 4.9;

      const loadStart = 1.55 + idx * 0.38;
      const loadDuration = 0.95;

      if (t < loadStart) {
        crateMesh.visible = false;
      } else if (t < loadStart + loadDuration) {
        crateMesh.visible = true;
        const p = easeInOutCubic((t - loadStart) / loadDuration);
        crateMesh.position.set(
          startX + (endX - startX) * p,
          startY + (endY - startY) * p + Math.sin(p * Math.PI) * 1.85,
          startZ + (endZ - startZ) * p
        );
      } else {
        // Locked inside moving truck bed
        crateMesh.visible = true;
        crateMesh.position.set(endX, endY, endZ);
      }
    });
  });

  if (!dispatchEvent) return null;

  const wheelPositions = [
    [-1.4, 0.3, 0.88],
    [-1.4, 0.3, -0.88],
    [0.45, 0.3, 0.88],
    [0.45, 0.3, -0.88],
    [1.85, 0.3, 0.88],
    [1.85, 0.3, -0.88],
  ];

  return (
    <group>
      {/* Flying Dispatch Crates */}
      {(dispatchEvent.allocations || []).map((alloc, idx) => (
        <mesh
          key={`${dispatchEvent.id}-${alloc.batchId}-${idx}`}
          ref={(el) => (crateRefs.current[idx] = el)}
          visible={false}
        >
          <boxGeometry args={[0.42, 0.38, 0.42]} />
          <meshStandardMaterial color="#a855f7" emissive="#9333ea" emissiveIntensity={0.45} />
        </mesh>
      ))}

      {/* Refrigerated Delivery Truck */}
      <group ref={truckRef} position={[-14, 0, 4.9]}>
        {/* Chassis */}
        <mesh position={[0.1, 0.42, 0]}>
          <boxGeometry args={[4.4, 0.22, 1.6]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
        </mesh>

        {/* Refrigerated Cargo Box */}
        <RoundedBox args={[2.9, 1.55, 1.75]} radius={0.06} position={[-0.55, 1.3, 0]}>
          <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.1} />
        </RoundedBox>
        {/* AgroVault Emerald Side Stripe */}
        <mesh position={[-0.55, 1.28, 0]}>
          <boxGeometry args={[2.92, 0.24, 1.77]} />
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.25} />
        </mesh>

        {/* Tailgate Ramp (Left/Rear of trailer) */}
        <group ref={doorRef} position={[-2.0, 0.55, 0]}>
          <mesh position={[0, 0.65, 0]}>
            <boxGeometry args={[0.08, 1.3, 1.65]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.4} />
          </mesh>
        </group>

        {/* Truck Cab */}
        <RoundedBox args={[1.25, 1.25, 1.68]} radius={0.08} position={[1.55, 1.15, 0]}>
          <meshStandardMaterial color="#0284c7" roughness={0.3} metalness={0.3} />
        </RoundedBox>
        {/* Windshield */}
        <mesh position={[2.16, 1.32, 0]}>
          <boxGeometry args={[0.08, 0.55, 1.4]} />
          <meshStandardMaterial color="#bae6fd" metalness={0.8} roughness={0.1} />
        </mesh>
        {/* Headlights */}
        {[-0.55, 0.55].map((zOff, i) => (
          <mesh key={i} position={[2.19, 0.72, zOff]}>
            <boxGeometry args={[0.05, 0.16, 0.24]} />
            <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.6} />
          </mesh>
        ))}

        {/* Wheels */}
        {wheelPositions.map((pos, i) => (
          <mesh
            key={i}
            ref={(el) => (wheelRefs.current[i] = el)}
            position={pos}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.3, 0.3, 0.24, 16]} />
            <meshStandardMaterial color="#090d16" roughness={0.85} />
          </mesh>
        ))}

        {/* Floating Dispatch Status Tag */}
        <Html position={[0, 2.55, 0]} center distanceFactor={14}>
          <div className="bg-emerald-600/95 border border-emerald-300 text-white px-3 py-1 rounded-lg text-xs font-semibold shadow-xl whitespace-nowrap pointer-events-none">
            {phaseLabel}
          </div>
        </Html>
      </group>
    </group>
  );
}

export default function WarehouseScene3D({
  rooms,
  batches,
  aiPredictions,
  selectedRoomId,
  selectedBatchId,
  highlightedBatchIds,
  autoRotate,
  dispatchEvent,
  onDispatchComplete,
  onSelectRoom,
  onSelectBatch,
}) {
  const [hoveredBatchId, setHoveredBatchId] = useState(null);

  const aiMap = useMemo(() => {
    const map = {};
    (aiPredictions || []).forEach((p) => {
      map[p.batch_id] = p;
    });
    return map;
  }, [aiPredictions]);

  const roomIndexMap = useMemo(() => {
    const map = {};
    rooms.forEach((r, idx) => {
      map[r.roomId] = getRoomPosition(r.roomId, idx);
    });
    return map;
  }, [rooms]);

  // Arrange crates neatly onto the 2-tier pallet racks inside each cold room
  const activeCrates = useMemo(() => {
    const slotCount = {};
    return batches
      .filter((b) => b.status !== 'DEPLETED' && b.quantityKg > 0)
      .map((b) => {
        const base = roomIndexMap[b.roomId] || [0, 0, 0];
        const slot = slotCount[b.roomId] || 0;
        slotCount[b.roomId] = slot + 1;

        const col = slot % 2;
        const row = Math.floor(slot / 2) % 2;
        const tier = Math.floor(slot / 4); // Tier 0: bottom shelf, Tier 1: top shelf

        const x = base[0] + (col === 0 ? -0.62 : 0.62);
        const y = tier === 0 ? 0.62 : 1.66;
        const z = base[2] + (row === 0 ? -0.58 : 0.58);
        return { batch: b, targetPosition: [x, y, z] };
      });
  }, [batches, roomIndexMap]);

  return (
    <Canvas
      camera={{ position: [0, 7.2, 13.8], fov: 46 }}
      onPointerMissed={() => {
        onSelectRoom(null);
        onSelectBatch(null);
      }}
      className="w-full h-full bg-slate-950"
    >
      <color attach="background" args={['#060b16']} />
      <fog attach="fog" args={['#060b16', 22, 42]} />

      <ambientLight intensity={0.8} />
      <directionalLight position={[8, 14, 10]} intensity={1.35} />
      <pointLight position={[-6, 6, -4]} intensity={0.5} color="#38bdf8" />

      <Grid
        args={[28, 28]}
        cellSize={1}
        cellThickness={0.6}
        cellColor="#1e293b"
        sectionSize={4}
        sectionThickness={1}
        sectionColor="#334155"
        fadeDistance={26}
        position={[0, 0.01, 0]}
      />

      <LoadingBayRoad />

      {rooms.map((room, idx) => (
        <ColdRoom3D
          key={room.roomId}
          room={room}
          position={getRoomPosition(room.roomId, idx)}
          isSelected={selectedRoomId === room.roomId}
          onSelect={onSelectRoom}
        />
      ))}

      {activeCrates.map(({ batch, targetPosition }) => (
        <ProduceCrate3D
          key={batch.batchId}
          batch={batch}
          targetPosition={targetPosition}
          riskPrediction={aiMap[batch.batchId]}
          isSelected={selectedBatchId === batch.batchId}
          isHovered={hoveredBatchId === batch.batchId}
          isHighlighted={highlightedBatchIds.has(batch.batchId)}
          onSelectBatch={onSelectBatch}
          onHoverBatch={setHoveredBatchId}
        />
      ))}

      <DeliveryTruck3D
        dispatchEvent={dispatchEvent}
        roomIndexMap={roomIndexMap}
        onDispatchComplete={onDispatchComplete}
      />

      <OrbitControls
        enableDamping
        dampingFactor={0.07}
        autoRotate={autoRotate && !dispatchEvent}
        autoRotateSpeed={0.55}
        minDistance={6}
        maxDistance={24}
        maxPolarAngle={Math.PI / 2 - 0.06}
      />
    </Canvas>
  );
}
