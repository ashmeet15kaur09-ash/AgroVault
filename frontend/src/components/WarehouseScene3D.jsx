import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid, Html, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

const ROOM_POSITIONS = {
  R001: [-4.6, 0, 0],
  R002: [0, 0, 0],
  R003: [4.6, 0, 0],
};

const CAMERA_PRESETS = {
  overview: { pos: [0, 7.6, 14.5], target: [0, 1.1, 1.0] },
  R001: { pos: [-4.6, 3.2, 6.2], target: [-4.6, 1.3, 0] },
  R002: { pos: [0, 3.2, 6.2], target: [0, 1.3, 0] },
  R003: { pos: [4.6, 3.2, 6.2], target: [4.6, 1.3, 0] },
  bay: { pos: [0, 4.2, 10.6], target: [0, 1.0, 4.9] },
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
 * Smooth camera preset glider that yields immediately when the user drags OrbitControls.
 */
function CameraRig({ cameraPreset, controlsRef }) {
  const { camera } = useThree();
  const isTransitioning = useRef(false);
  const desiredPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.pos));
  const desiredTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.target));

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset?.key] || CAMERA_PRESETS.overview;
    desiredPos.current.set(...preset.pos);
    desiredTarget.current.set(...preset.target);
    isTransitioning.current = true;
  }, [cameraPreset]);

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const stopTransition = () => {
      isTransitioning.current = false;
    };
    ctrl.addEventListener('start', stopTransition);
    return () => ctrl.removeEventListener('start', stopTransition);
  }, [controlsRef]);

  useFrame((_, delta) => {
    if (!isTransitioning.current || !controlsRef.current) return;
    const factor = Math.min(1, delta * 4.2);
    camera.position.lerp(desiredPos.current, factor);
    controlsRef.current.target.lerp(desiredTarget.current, factor);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPos.current) < 0.06 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.06
    ) {
      isTransitioning.current = false;
    }
  });

  return null;
}

/**
 * 3D Cooling Mist (safe) & Rising Overheat Smoke/Heat Particles (unsafe).
 */
function RoomParticles3D({ unsafe }) {
  const count = 16;
  const meshRefs = useRef([]);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: ((i * 37) % 24) / 10 - 1.2,
        z: ((i * 53) % 24) / 10 - 1.2,
        phase: (i * 0.41) % 1,
        speed: 0.32 + (i % 5) * 0.08,
        radius: 0.045 + (i % 3) * 0.018,
      })),
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    seeds.forEach((s, i) => {
      const m = meshRefs.current[i];
      if (!m) return;
      const cycle = (s.phase + t * (unsafe ? s.speed * 1.9 : s.speed * 0.7)) % 1;
      const y = unsafe ? 0.3 + cycle * 3.1 : 2.6 - cycle * 2.1;
      const drift = Math.sin(t * 2 + i) * 0.14;
      m.position.set(s.x + drift, y, s.z + Math.cos(t * 1.6 + i) * 0.12);
      const scalePulse = unsafe ? 0.8 + cycle * 0.9 : 1.0 - cycle * 0.35;
      m.scale.setScalar(scalePulse);
    });
  });

  return (
    <group>
      {seeds.map((s, i) => (
        <mesh key={i} ref={(el) => (meshRefs.current[i] = el)}>
          <sphereGeometry args={[s.radius, 8, 8]} />
          <meshStandardMaterial
            color={unsafe ? '#fb7185' : '#7dd3fc'}
            emissive={unsafe ? '#ef4444' : '#38bdf8'}
            emissiveIntensity={unsafe ? 1.1 : 0.45}
            transparent
            opacity={unsafe ? 0.65 : 0.35}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Solar-Powered Warehouse Roof Canopy spanning behind & above the 3 cold rooms.
 */
function SolarCanopy3D({ solarMetrics, unsafeCount }) {
  const pulseRef = useRef();
  useFrame(({ clock }) => {
    if (pulseRef.current) {
      pulseRef.current.emissiveIntensity = 0.4 + Math.sin(clock.elapsedTime * 2.4) * 0.25;
    }
  });

  const pillars = [-6.4, -2.2, 2.2, 6.4];
  const panels = [-5.0, -3.0, -1.0, 1.0, 3.0, 5.0];

  return (
    <group position={[0, 0, -2.3]}>
      {/* Vertical Steel Support Pillars */}
      {pillars.map((x, i) => (
        <mesh key={i} position={[x, 2.0, 0]}>
          <boxGeometry args={[0.16, 4.0, 0.16]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
        </mesh>
      ))}

      {/* Main Overhead Roof Beam */}
      <mesh position={[0, 4.0, 0.35]}>
        <boxGeometry args={[13.6, 0.18, 2.6]} />
        <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.4} />
      </mesh>

      {/* 6 Angled Photovoltaic Solar Panels */}
      {panels.map((x, idx) => (
        <group key={idx} position={[x, 4.28, 0.35]} rotation={[0.26, 0, 0]}>
          {/* Aluminum Panel Frame */}
          <mesh>
            <boxGeometry args={[1.76, 0.06, 2.15]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
          </mesh>
          {/* Deep Blue Solar Cell Surface */}
          <mesh position={[0, 0.035, 0]}>
            <boxGeometry args={[1.66, 0.02, 2.05]} />
            <meshStandardMaterial
              color="#0f295c"
              metalness={0.7}
              roughness={0.18}
              emissive="#1d4ed8"
              emissiveIntensity={0.2}
            />
          </mesh>
        </group>
      ))}

      {/* Glowing Energy Conduit Bus */}
      <mesh position={[0, 3.88, 1.15]}>
        <boxGeometry args={[12.8, 0.07, 0.07]} />
        <meshStandardMaterial
          ref={pulseRef}
          color={unsafeCount > 0 ? '#f59e0b' : '#22c55e'}
          emissive={unsafeCount > 0 ? '#f59e0b' : '#10b981'}
          emissiveIntensity={0.6}
        />
      </mesh>

      {/* Floating Solar Telemetry Pill */}
      <Html position={[0, 5.05, 0.35]} center distanceFactor={16}>
        <div className="bg-slate-950/90 border border-emerald-500/40 text-slate-100 px-3 py-1 rounded-full text-xs font-medium shadow-lg whitespace-nowrap pointer-events-none flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>
            Solar Roof: {solarMetrics.outputKw} kW • Battery {solarMetrics.batteryPct}%
          </span>
        </div>
      </Html>
    </group>
  );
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
      {uprights.map((pos, i) => (
        <mesh key={i} position={pos}>
          <boxGeometry args={[0.08, 2.25, 0.08]} />
          <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.3} />
        </mesh>
      ))}
      {[-1.25, 1.25].map((x, idx) => (
        <mesh key={`brace-${idx}`} position={[x, 1.25, 0]} rotation={[Math.PI / 4, 0, 0]}>
          <boxGeometry args={[0.03, 2.2, 0.03]} />
          <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      {shelfHeights.map((y, tierIdx) => (
        <group key={`tier-${tierIdx}`} position={[0, y, 0]}>
          <mesh position={[0, 0, 1.15]}>
            <boxGeometry args={[2.56, 0.08, 0.06]} />
            <meshStandardMaterial color={beamColor} metalness={0.4} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, -1.15]}>
            <boxGeometry args={[2.56, 0.08, 0.06]} />
            <meshStandardMaterial color={beamColor} metalness={0.4} roughness={0.4} />
          </mesh>
          <mesh position={[-1.25, 0, 0]}>
            <boxGeometry args={[0.06, 0.08, 2.3]} />
            <meshStandardMaterial color={beamColor} metalness={0.4} roughness={0.4} />
          </mesh>
          <mesh position={[1.25, 0, 0]}>
            <boxGeometry args={[0.06, 0.08, 2.3]} />
            <meshStandardMaterial color={beamColor} metalness={0.4} roughness={0.4} />
          </mesh>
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
  const beaconRef = useRef();

  useFrame(({ clock }, delta) => {
    if (rotorRef.current) {
      rotorRef.current.rotation.y += delta * (unsafe ? 9.5 : 3.2);
    }
    if (beaconRef.current) {
      beaconRef.current.emissiveIntensity = unsafe
        ? 0.4 + Math.abs(Math.sin(clock.elapsedTime * 8)) * 2.2
        : 0.2;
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
      {/* Roof Warning Strobe Beacon */}
      <mesh position={[1.25, 0.02, 1.25]}>
        <cylinderGeometry args={[0.1, 0.12, 0.22, 12]} />
        <meshStandardMaterial
          ref={beaconRef}
          color={unsafe ? '#ef4444' : '#0ea5e9'}
          emissive={unsafe ? '#ef4444' : '#0ea5e9'}
          emissiveIntensity={0.2}
        />
      </mesh>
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
      <RoundedBox args={[3.5, 0.2, 3.5]} radius={0.05} position={[0, 0.1, 0]}>
        <meshStandardMaterial
          color={unsafe ? '#450a0a' : '#0f172a'}
          metalness={0.4}
          roughness={0.5}
        />
      </RoundedBox>

      <PalletRack3D unsafe={unsafe} />
      <RoomParticles3D unsafe={unsafe} />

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

      <lineSegments position={[0, 1.5, 0]}>
        <edgesGeometry args={[wireGeom]} />
        <lineBasicMaterial color={frameColor} />
      </lineSegments>

      <CoolingTurbine unsafe={unsafe} />

      <Html position={[0, 3.5, 0]} center distanceFactor={14}>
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
  isRoleDimmed,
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
    currentPos.current.lerp(target, Math.min(1, delta * 5.0));
    groupRef.current.position.copy(currentPos.current);

    const targetHoverScale = isHovered || isSelected ? 1.1 : 1.0;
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
      <mesh position={[0, -0.28, 0]}>
        <boxGeometry args={[scale + 0.12, 0.06, scale + 0.12]} />
        <meshStandardMaterial color="#b45309" roughness={0.85} />
      </mesh>

      <RoundedBox args={[scale, 0.5, scale]} radius={0.04}>
        <meshStandardMaterial
          color={color}
          roughness={0.35}
          metalness={0.15}
          transparent={isRoleDimmed}
          opacity={isRoleDimmed ? 0.35 : 1.0}
          emissive={showTooltip || isHighlighted ? color : '#000000'}
          emissiveIntensity={showTooltip || isHighlighted ? 0.45 : 0}
        />
      </RoundedBox>

      <lineSegments>
        <edgesGeometry args={[edgeGeom]} />
        <lineBasicMaterial color={showTooltip ? '#ffffff' : '#0f172a'} />
      </lineSegments>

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
                  ? ` • Checkout -${riskPrediction.recommended_discount_pct}% (₹${riskPrediction.recommended_price_per_kg}/kg)`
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
 * 3D Autonomous Forklift (AGV) that evacuates endangered pallets when a cold room overheats.
 */
function AutonomousForklift3D({ evacuationEvent, roomIndexMap, onEvacuationComplete }) {
  const agvRef = useRef();
  const forkRef = useRef();
  const beaconRef = useRef();
  const elapsedRef = useRef(0);
  const completedRef = useRef(false);
  const [statusLabel, setStatusLabel] = useState('AGV Standby');

  const homePos = useMemo(() => [-7.8, 0, 2.55], []);

  useEffect(() => {
    elapsedRef.current = 0;
    completedRef.current = false;
    if (evacuationEvent) {
      setStatusLabel(`AGV Dispatching -> ${evacuationEvent.fromRoomId}`);
    } else {
      setStatusLabel('AGV Standby');
    }
  }, [evacuationEvent]);

  useFrame(({ clock }, delta) => {
    if (!agvRef.current || !forkRef.current) return;

    if (beaconRef.current) {
      beaconRef.current.emissiveIntensity = evacuationEvent
        ? 0.8 + Math.abs(Math.sin(clock.elapsedTime * 7)) * 1.4
        : 0.25;
    }

    if (!evacuationEvent) {
      agvRef.current.position.lerp(new THREE.Vector3(...homePos), Math.min(1, delta * 4));
      agvRef.current.rotation.y += (0 - agvRef.current.rotation.y) * Math.min(1, delta * 4);
      forkRef.current.position.y += (0.22 - forkRef.current.position.y) * Math.min(1, delta * 5);
      return;
    }

    elapsedRef.current += delta;
    const t = elapsedRef.current;

    const fromPos = roomIndexMap[evacuationEvent.fromRoomId] || [-4.6, 0, 0];
    const toPos = roomIndexMap[evacuationEvent.toRoomId] || [0, 0, 0];
    const corridorZ = 2.55;

    let posX = homePos[0];
    let posZ = corridorZ;
    let rotY = 0;
    let forkY = 0.22;
    let nextLabel = statusLabel;

    if (t < 1.2) {
      // Drive from home dock to front of source room
      const p = easeInOutCubic(t / 1.2);
      posX = homePos[0] + (fromPos[0] - homePos[0]) * p;
      rotY = fromPos[0] >= homePos[0] ? 0 : Math.PI;
      nextLabel = `AGV -> ${evacuationEvent.fromRoomId} (Rescue)`;
    } else if (t < 2.1) {
      // Turn into room, pick up pallet, lift forks
      const p = easeInOutCubic((t - 1.2) / 0.9);
      posX = fromPos[0];
      posZ = corridorZ - Math.sin(p * Math.PI) * 1.15;
      rotY = Math.PI / 2;
      forkY = 0.22 + p * 0.48;
      nextLabel = `Lifting ${evacuationEvent.evacuations.length} batch(es)`;
    } else if (t < 3.9) {
      // Transport crates along corridor to safe room
      const p = easeInOutCubic((t - 2.1) / 1.8);
      posX = fromPos[0] + (toPos[0] - fromPos[0]) * p;
      posZ = corridorZ;
      rotY = toPos[0] >= fromPos[0] ? 0 : Math.PI;
      forkY = 0.7;
      nextLabel = `Evacuating -> ${evacuationEvent.toRoomId}`;
    } else if (t < 4.8) {
      // Deposit pallet into safe room
      const p = easeInOutCubic((t - 3.9) / 0.9);
      posX = toPos[0];
      posZ = corridorZ - Math.sin(p * Math.PI) * 1.15;
      rotY = Math.PI / 2;
      forkY = 0.7 - p * 0.48;
      nextLabel = `Secured in ${evacuationEvent.toRoomId}!`;
    } else if (t < 6.0) {
      // Return to home dock
      const p = easeInOutCubic((t - 4.8) / 1.2);
      posX = toPos[0] + (homePos[0] - toPos[0]) * p;
      rotY = Math.PI;
      forkY = 0.22;
      nextLabel = 'Returning to AGV Dock';
    } else {
      if (!completedRef.current) {
        completedRef.current = true;
        onEvacuationComplete();
      }
      return;
    }

    if (nextLabel !== statusLabel) {
      setStatusLabel(nextLabel);
    }

    agvRef.current.position.set(posX, 0, posZ);
    agvRef.current.rotation.y = rotY;
    forkRef.current.position.y = forkY;
  });

  const carrying = Boolean(evacuationEvent && elapsedRef.current >= 1.65 && elapsedRef.current <= 4.35);

  return (
    <group ref={agvRef} position={homePos}>
      {/* AGV Body */}
      <RoundedBox args={[1.15, 0.46, 0.86]} radius={0.05} position={[-0.15, 0.38, 0]}>
        <meshStandardMaterial color="#f59e0b" roughness={0.35} metalness={0.25} />
      </RoundedBox>
      {/* AGV Cab Frame */}
      <mesh position={[-0.3, 0.82, 0]}>
        <boxGeometry args={[0.68, 0.48, 0.76]} />
        <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Safety Strobe Beacon */}
      <mesh position={[-0.3, 1.12, 0]}>
        <cylinderGeometry args={[0.07, 0.08, 0.14, 12]} />
        <meshStandardMaterial
          ref={beaconRef}
          color="#f97316"
          emissive="#f97316"
          emissiveIntensity={0.3}
        />
      </mesh>

      {/* Vertical Lift Mast */}
      <mesh position={[0.45, 0.72, -0.22]}>
        <boxGeometry args={[0.08, 1.25, 0.08]} />
        <meshStandardMaterial color="#475569" metalness={0.7} />
      </mesh>
      <mesh position={[0.45, 0.72, 0.22]}>
        <boxGeometry args={[0.08, 1.25, 0.08]} />
        <meshStandardMaterial color="#475569" metalness={0.7} />
      </mesh>

      {/* Fork Assembly + Carried Produce Crates */}
      <group ref={forkRef} position={[0.5, 0.22, 0]}>
        <mesh position={[0.35, 0, -0.18]}>
          <boxGeometry args={[0.72, 0.05, 0.1]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.8} />
        </mesh>
        <mesh position={[0.35, 0, 0.18]}>
          <boxGeometry args={[0.72, 0.05, 0.1]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.8} />
        </mesh>

        {carrying &&
          (evacuationEvent?.evacuations || []).slice(0, 3).map((ev, idx) => (
            <group key={ev.batchId} position={[0.38, 0.25 + idx * 0.34, 0]}>
              <mesh position={[0, -0.16, 0]}>
                <boxGeometry args={[0.62, 0.05, 0.62]} />
                <meshStandardMaterial color="#b45309" />
              </mesh>
              <RoundedBox args={[0.52, 0.28, 0.52]} radius={0.03}>
                <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.35} />
              </RoundedBox>
            </group>
          ))}
      </group>

      {/* 4 Wheels */}
      {[
        [-0.5, 0.15, 0.44],
        [-0.5, 0.15, -0.44],
        [0.25, 0.15, 0.44],
        [0.25, 0.15, -0.44],
      ].map((p, i) => (
        <mesh key={i} position={p} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.15, 0.15, 0.14, 14]} />
          <meshStandardMaterial color="#090d16" roughness={0.9} />
        </mesh>
      ))}

      {evacuationEvent && (
        <Html position={[0, 1.55, 0]} center distanceFactor={14}>
          <div className="bg-amber-600/95 border border-amber-300 text-white px-2.5 py-1 rounded-lg text-xs font-semibold shadow-lg whitespace-nowrap pointer-events-none">
            {statusLabel}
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
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[26, 2.7]} />
        <meshStandardMaterial color="#0f172a" roughness={0.9} />
      </mesh>
      {[-1.3, 1.3].map((zOff, i) => (
        <mesh key={i} position={[0, 0.005, zOff]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[26, 0.06]} />
          <meshStandardMaterial color="#eab308" />
        </mesh>
      ))}
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.4, 2.3]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <Html position={[0, 0.05, 1.6]} center distanceFactor={18}>
        <span className="text-xs font-mono uppercase tracking-widest text-amber-400/80 bg-slate-950/75 px-2 py-0.5 rounded border border-amber-500/30 pointer-events-none whitespace-nowrap">
          FEFO Dispatch Loading Bay
        </span>
      </Html>
    </group>
  );
}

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
      const p = easeInOutCubic(t / 1.5);
      truckX = -14 + 14 * p;
      wheelSpeed = (1 - p) * 10 + 2;
      nextLabel = `Truck Arriving for ${dispatchEvent.orderId}`;
    } else if (t < 4.0) {
      truckX = 0;
      wheelSpeed = 0;
      nextLabel = `Loading ${dispatchEvent.totalKg} kg ${dispatchEvent.cropName}...`;
    } else if (t < 6.2) {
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

    wheelRefs.current.forEach((w) => {
      if (w) w.rotation.z -= delta * wheelSpeed;
    });

    if (doorRef.current) {
      const isLoading = t >= 1.4 && t <= 4.1;
      const targetRot = isLoading ? -Math.PI / 2.1 : 0;
      doorRef.current.rotation.x += (targetRot - doorRef.current.rotation.x) * Math.min(1, delta * 8);
    }

    const allocations = dispatchEvent.allocations || [];
    allocations.forEach((alloc, idx) => {
      const crateMesh = crateRefs.current[idx];
      if (!crateMesh) return;

      const roomBase = roomIndexMap[alloc.fromRoomId] || [0, 0, 0];
      const startX = roomBase[0];
      const startY = 1.05;
      const startZ = roomBase[2];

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

      <group ref={truckRef} position={[-14, 0, 4.9]}>
        <mesh position={[0.1, 0.42, 0]}>
          <boxGeometry args={[4.4, 0.22, 1.6]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
        </mesh>

        <RoundedBox args={[2.9, 1.55, 1.75]} radius={0.06} position={[-0.55, 1.3, 0]}>
          <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.1} />
        </RoundedBox>
        <mesh position={[-0.55, 1.28, 0]}>
          <boxGeometry args={[2.92, 0.24, 1.77]} />
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.25} />
        </mesh>

        <group ref={doorRef} position={[-2.0, 0.55, 0]}>
          <mesh position={[0, 0.65, 0]}>
            <boxGeometry args={[0.08, 1.3, 1.65]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.4} />
          </mesh>
        </group>

        <RoundedBox args={[1.25, 1.25, 1.68]} radius={0.08} position={[1.55, 1.15, 0]}>
          <meshStandardMaterial color="#0284c7" roughness={0.3} metalness={0.3} />
        </RoundedBox>
        <mesh position={[2.16, 1.32, 0]}>
          <boxGeometry args={[0.08, 0.55, 1.4]} />
          <meshStandardMaterial color="#bae6fd" metalness={0.8} roughness={0.1} />
        </mesh>
        {[-0.55, 0.55].map((zOff, i) => (
          <mesh key={i} position={[2.19, 0.72, zOff]}>
            <boxGeometry args={[0.05, 0.16, 0.24]} />
            <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.6} />
          </mesh>
        ))}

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
  activeRole,
  activeFarmerId,
  autoRotate,
  cameraPreset,
  solarMetrics,
  dispatchEvent,
  evacuationEvent,
  onDispatchComplete,
  onEvacuationComplete,
  onSelectRoom,
  onSelectBatch,
}) {
  const [hoveredBatchId, setHoveredBatchId] = useState(null);
  const controlsRef = useRef();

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

  const evacuatingSet = useMemo(() => {
    const set = new Set();
    if (evacuationEvent?.evacuations) {
      evacuationEvent.evacuations.forEach((e) => set.add(e.batchId));
    }
    return set;
  }, [evacuationEvent]);

  const unsafeCount = useMemo(() => rooms.filter((r) => r.unsafe).length, [rooms]);

  const activeCrates = useMemo(() => {
    const slotCount = {};
    return batches
      .filter((b) => b.status !== 'DEPLETED' && b.quantityKg > 0 && !evacuatingSet.has(b.batchId))
      .map((b) => {
        const base = roomIndexMap[b.roomId] || [0, 0, 0];
        const slot = slotCount[b.roomId] || 0;
        slotCount[b.roomId] = slot + 1;

        const col = slot % 2;
        const row = Math.floor(slot / 2) % 2;
        const tier = Math.floor(slot / 4);

        const x = base[0] + (col === 0 ? -0.62 : 0.62);
        const y = tier === 0 ? 0.62 : 1.66;
        const z = base[2] + (row === 0 ? -0.58 : 0.58);
        return { batch: b, targetPosition: [x, y, z] };
      });
  }, [batches, roomIndexMap, evacuatingSet]);

  return (
    <Canvas
      camera={{ position: CAMERA_PRESETS.overview.pos, fov: 46 }}
      onPointerMissed={() => {
        onSelectRoom(null);
        onSelectBatch(null);
      }}
      className="w-full h-full bg-slate-950"
    >
      <color attach="background" args={['#060b16']} />
      <fog attach="fog" args={['#060b16', 24, 46]} />

      <ambientLight intensity={0.85} />
      <directionalLight position={[8, 16, 10]} intensity={1.35} />
      <pointLight position={[-6, 6, -4]} intensity={0.5} color="#38bdf8" />

      <CameraRig cameraPreset={cameraPreset} controlsRef={controlsRef} />

      <Grid
        args={[28, 28]}
        cellSize={1}
        cellThickness={0.6}
        cellColor="#1e293b"
        sectionSize={4}
        sectionThickness={1}
        sectionColor="#334155"
        fadeDistance={28}
        position={[0, 0.01, 0]}
      />

      <SolarCanopy3D solarMetrics={solarMetrics} unsafeCount={unsafeCount} />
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

      {activeCrates.map(({ batch, targetPosition }) => {
        const isRoleDimmed =
          activeRole === 'farmer' &&
          activeFarmerId &&
          batch.farmerId?.toUpperCase() !== activeFarmerId.toUpperCase();

        return (
          <ProduceCrate3D
            key={batch.batchId}
            batch={batch}
            targetPosition={targetPosition}
            riskPrediction={aiMap[batch.batchId]}
            isSelected={selectedBatchId === batch.batchId}
            isHovered={hoveredBatchId === batch.batchId}
            isHighlighted={highlightedBatchIds.has(batch.batchId)}
            isRoleDimmed={isRoleDimmed}
            onSelectBatch={onSelectBatch}
            onHoverBatch={setHoveredBatchId}
          />
        );
      })}

      <AutonomousForklift3D
        evacuationEvent={evacuationEvent}
        roomIndexMap={roomIndexMap}
        onEvacuationComplete={onEvacuationComplete}
      />

      <DeliveryTruck3D
        dispatchEvent={dispatchEvent}
        roomIndexMap={roomIndexMap}
        onDispatchComplete={onDispatchComplete}
      />

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.07}
        autoRotate={autoRotate && !dispatchEvent && !evacuationEvent}
        autoRotateSpeed={0.55}
        minDistance={5}
        maxDistance={24}
        maxPolarAngle={Math.PI / 2 - 0.06}
      />
    </Canvas>
  );
}
