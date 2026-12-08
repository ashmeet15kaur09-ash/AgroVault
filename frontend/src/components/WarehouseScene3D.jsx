import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Grid, Html, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

const ROOM_POSITIONS = {
  R001: [-4.6, 0, 0],
  R002: [0, 0, 0],
  R003: [4.6, 0, 0],
};

function getRoomPosition(roomId, index) {
  if (ROOM_POSITIONS[roomId]) return ROOM_POSITIONS[roomId];
  return [(index - 1) * 4.6, 0, 0];
}

function getCrateColor(daysToExpiry, riskLevel, isHighlighted) {
  if (isHighlighted) return '#a855f7';
  if (riskLevel === 'CRITICAL' || daysToExpiry <= 2) return '#ef4444';
  if (riskLevel === 'WARNING' || daysToExpiry <= 4) return '#f59e0b';
  return '#10b981';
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
  const unsafe = room.unsafe;

  useFrame(({ clock }) => {
    if (pulseRef.current) {
      const s = unsafe ? 0.2 + Math.abs(Math.sin(clock.elapsedTime * 5)) * 0.18 : 0.13;
      pulseRef.current.opacity = s;
    }
  });

  const frameColor = isSelected ? '#ffffff' : unsafe ? '#f87171' : '#38bdf8';

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(room.roomId);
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

      {/* Glass Cold Chamber */}
      <mesh position={[0, 1.5, 0]}>
        <boxGeometry args={[3.25, 2.6, 3.25]} />
        <meshPhysicalMaterial
          ref={pulseRef}
          color={unsafe ? '#ef4444' : '#38bdf8'}
          transparent
          opacity={0.14}
          roughness={0.15}
          metalness={0.1}
          depthWrite={false}
        />
      </mesh>

      {/* Structural Wireframe Outline */}
      <lineSegments position={[0, 1.5, 0]}>
        <edgesGeometry args={[new THREE.BoxGeometry(3.26, 2.62, 3.26)]} />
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
  isHighlighted,
  onSelectBatch,
}) {
  const groupRef = useRef();
  const currentPos = useRef(new THREE.Vector3(...targetPosition));

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const target = new THREE.Vector3(...targetPosition);
    const dist = currentPos.current.distanceTo(target);
    currentPos.current.lerp(target, Math.min(1, delta * 4.5));
    // Add a smooth evacuation arc when moving between rooms
    const arcY = dist > 0.25 ? Math.sin(Math.min(1, dist / 4.6) * Math.PI) * 1.4 : 0;
    groupRef.current.position.set(
      currentPos.current.x,
      currentPos.current.y + arcY,
      currentPos.current.z
    );
  });

  const scale = 0.55 + Math.min(batch.quantityKg, 250) / 550;
  const color = getCrateColor(
    batch.daysToExpiry,
    riskPrediction?.risk_level,
    isHighlighted
  );

  return (
    <group
      ref={groupRef}
      position={targetPosition}
      onClick={(e) => {
        e.stopPropagation();
        onSelectBatch(batch);
      }}
    >
      <RoundedBox args={[scale, 0.56, scale]} radius={0.04}>
        <meshStandardMaterial
          color={color}
          roughness={0.35}
          metalness={0.15}
          emissive={isSelected || isHighlighted ? color : '#000000'}
          emissiveIntensity={isSelected || isHighlighted ? 0.45 : 0}
        />
      </RoundedBox>
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(scale + 0.01, 0.57, scale + 0.01)]} />
        <lineBasicMaterial color={isSelected ? '#ffffff' : '#0f172a'} />
      </lineSegments>

      {isSelected && (
        <Html position={[0, 0.75, 0]} center distanceFactor={13}>
          <div className="bg-slate-950/95 border border-slate-600 text-slate-100 px-2.5 py-1.5 rounded-lg text-xs shadow-xl whitespace-nowrap pointer-events-none">
            <div className="font-bold">
              {batch.batchId} • {batch.cropName}
            </div>
            <div className="text-slate-300">
              {batch.quantityKg} kg • {batch.daysToExpiry}d left • ₹{batch.pricePerKg}/kg
            </div>
          </div>
        </Html>
      )}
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
  onSelectRoom,
  onSelectBatch,
}) {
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
        const layer = Math.floor(slot / 4);

        const x = base[0] + (col === 0 ? -0.78 : 0.78);
        const y = 0.5 + layer * 0.65;
        const z = base[2] + (row === 0 ? -0.68 : 0.68);
        return { batch: b, targetPosition: [x, y, z] };
      });
  }, [batches, roomIndexMap]);

  return (
    <Canvas
      camera={{ position: [0, 6.2, 11.8], fov: 48 }}
      onPointerMissed={() => {
        onSelectRoom(null);
        onSelectBatch(null);
      }}
      className="w-full h-full bg-slate-950"
    >
      <color attach="background" args={['#060b16']} />
      <fog attach="fog" args={['#060b16', 18, 36]} />

      <ambientLight intensity={0.75} />
      <directionalLight position={[8, 14, 10]} intensity={1.3} />
      <pointLight position={[-6, 6, -4]} intensity={0.5} color="#38bdf8" />

      <Grid
        args={[26, 26]}
        cellSize={1}
        cellThickness={0.6}
        cellColor="#1e293b"
        sectionSize={4}
        sectionThickness={1}
        sectionColor="#334155"
        fadeDistance={24}
        position={[0, 0.01, 0]}
      />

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
          isHighlighted={highlightedBatchIds.has(batch.batchId)}
          onSelectBatch={onSelectBatch}
        />
      ))}

      <OrbitControls
        enableDamping
        dampingFactor={0.07}
        autoRotate={autoRotate}
        autoRotateSpeed={0.6}
        minDistance={6}
        maxDistance={22}
        maxPolarAngle={Math.PI / 2 - 0.06}
      />
    </Canvas>
  );
}
