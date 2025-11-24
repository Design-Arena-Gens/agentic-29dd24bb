'use client';

import { Suspense, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import { Vector3, Color, Group, MeshStandardMaterial, PlaneGeometry, Mesh, Object3D } from 'three';
import { sampleCameraPath, TOTAL_DURATION } from '@/lib/cameraPath';

const CAMERA_POSITION = new Vector3();
const CAMERA_TARGET = new Vector3();

const sandColor = new Color('#dba45b');

function CameraRig() {
  useFrame(({ camera, clock }) => {
    const elapsed = clock.getElapsedTime();
    const t = Math.min(elapsed, TOTAL_DURATION);
    sampleCameraPath(t, CAMERA_POSITION, CAMERA_TARGET);
    camera.position.copy(CAMERA_POSITION);
    camera.lookAt(CAMERA_TARGET);
  });
  return null;
}

function DesertSurface() {
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(500, 500, 200, 200);
    const positions = plane.getAttribute('position');
    for (let i = 0; i < positions.count; i += 1) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const dist = Math.sqrt(x * x + y * y);
      const dune = Math.sin(y * 0.08) * 1.4 + Math.cos(x * 0.05) * 0.9;
      const ripple = Math.sin((x + y) * 0.4) * 0.3;
      const falloff = Math.exp(-dist * 0.005);
      positions.setZ(i, (dune + ripple) * falloff);
    }
    positions.needsUpdate = true;
    plane.computeVertexNormals();
    return plane;
  }, []);

  const material = useMemo(() => {
    const mat = new MeshStandardMaterial({
      color: sandColor,
      roughness: 0.9,
      metalness: 0.05,
    });
    mat.color.convertSRGBToLinear();
    return mat;
  }, []);

  return (
    <mesh
      geometry={geometry}
      material={material}
      rotation={[-Math.PI / 2, 0, 0]}
      receiveShadow
    />
  );
}

type CarProps = {
  position: [number, number, number];
  tint: string;
  index: number;
};

function ConvoyCar({ position, tint, index }: CarProps) {
  const group = useRef<Group>(null);
  const wheels = useRef<Object3D[]>([]);
  const bodyColor = useMemo(() => new Color(tint).convertSRGBToLinear(), [tint]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const bob = Math.sin(t * 3 + index) * 0.03;
    if (group.current) {
      group.current.position.y = position[1] + bob;
      group.current.position.x = position[0] + Math.sin(t * 0.6 + index * 0.8) * 0.15;
    }
    wheels.current.forEach((wheel, wheelIndex) => {
      if (wheel) {
        wheel.rotation.x = -t * 8;
        wheel.rotation.z = wheelIndex % 2 === 0 ? Math.PI : 0;
      }
    });
  });

  return (
    <group
      ref={group}
      position={position}
      castShadow
      rotation={[0, Math.PI, 0]}
    >
      <mesh position={[0, 0.9, 0]} castShadow>
        <boxGeometry args={[2.3, 0.8, 4.4]} />
        <meshStandardMaterial color={bodyColor} roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={[0, 1.35, -0.2]} castShadow>
        <boxGeometry args={[1.6, 0.7, 2.4]} />
        <meshStandardMaterial color={bodyColor.clone().offsetHSL(0, -0.1, 0.05)} roughness={0.2} metalness={0.35} />
      </mesh>
      <mesh position={[0, 1.55, 0.8]} castShadow>
        <boxGeometry args={[1.1, 0.4, 1.1]} />
        <meshStandardMaterial color={'#202225'} metalness={0.1} roughness={0.9} />
      </mesh>
      {[-1, 1].map((x, row) =>
        [-1.5, 1.5].map((z, idx) => (
          <group
            key={`${row}-${idx}`}
            ref={(el) => {
              if (el) wheels.current[row * 2 + idx] = el;
            }}
            position={[1.1 * x, 0.45, z]}
          >
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.55, 0.55, 0.4, 20]} />
              <meshStandardMaterial color={'#1a1a1a'} roughness={0.8} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
              <cylinderGeometry args={[0.2, 0.2, 0.42, 12]} />
              <meshStandardMaterial color={'#d7d7d7'} roughness={0.3} metalness={0.6} />
            </mesh>
          </group>
        )),
      )}
      <mesh position={[0, 0.4, 0]} castShadow>
        <boxGeometry args={[2.4, 0.25, 4.4]} />
        <meshStandardMaterial color={bodyColor.clone().offsetHSL(0, -0.05, -0.08)} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.2, 2.4]} rotation={[Math.PI / 2.2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.4, 0.35, 0.8, 20]} />
        <meshStandardMaterial color={'#2a2a2a'} roughness={0.7} />
      </mesh>
    </group>
  );
}

function Convoy() {
  const convoyPositions: Array<CarProps> = useMemo(
    () => [
      { position: [0, 0.65, 0], tint: '#f45d30', index: 0 },
      { position: [0.6, 0.65, -9], tint: '#2f6edb', index: 1 },
      { position: [-0.4, 0.65, -18], tint: '#35a579', index: 2 },
    ],
    [],
  );
  return (
    <group>
      {convoyPositions.map((props) => (
        <ConvoyCar key={props.index} {...props} />
      ))}
    </group>
  );
}

function DustTrails() {
  const group = useRef<Group>(null);
  const [particles] = useState(() => {
    const emitters: Array<{ position: [number, number, number]; scale: number }> = [];
    const bases = [
      { x: 0, z: 0 },
      { x: 0.6, z: -9 },
      { x: -0.4, z: -18 },
    ];
    bases.forEach((base) => {
      for (let i = 0; i < 18; i += 1) {
        emitters.push({
          position: [
            base.x + (Math.random() - 0.5) * 3.4,
            0.25 + Math.random() * 0.25,
            base.z - Math.random() * 5 - 1.5,
          ],
          scale: 0.18 + Math.random() * 0.22,
        });
      }
    });
    return emitters;
  });

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (group.current) {
      group.current.children.forEach((sprite, idx) => {
        const local = sprite as Mesh;
        local.position.y = 0.3 + Math.sin(t * 2 + idx * 0.6) * 0.12;
        local.position.x += Math.sin(t * 0.15 + idx) * 0.002;
        if (local.material && !Array.isArray(local.material)) {
          const material = local.material as MeshStandardMaterial;
          material.opacity = 0.14 + Math.sin(t * 0.8 + idx) * 0.05;
        }
      });
    }
  });

  return (
    <group ref={group}>
      {particles.map((particle, idx) => (
        <mesh key={idx} position={particle.position}>
          <sphereGeometry args={[particle.scale, 10, 10]} />
          <meshStandardMaterial
            color={'#f4cfa0'}
            transparent
            opacity={0.18}
            roughness={1}
          />
        </mesh>
      ))}
    </group>
  );
}

function SunLight() {
  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight
        position={[12, 30, 6]}
        intensity={3}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={80}
        shadow-camera-left={-25}
        shadow-camera-right={25}
        shadow-camera-top={25}
        shadow-camera-bottom={-25}
      />
      <directionalLight position={[-12, 15, -10]} intensity={0.5} color={'#fcd7a3'} />
    </>
  );
}

function Scene() {
  return (
    <>
      <color attach="background" args={['#f4d49a']} />
      <fog attach="fog" args={['#f4d49a', 60, 200]} />
      <SunLight />
      <DesertSurface />
      <Convoy />
      <DustTrails />
      <CameraRig />
    </>
  );
}

function Overlay() {
  return (
    <div
      style={{
        position: 'absolute',
        top: '2.5rem',
        left: '2.5rem',
        maxWidth: '28rem',
        color: '#2a210f',
        textTransform: 'uppercase',
        letterSpacing: '0.1em',
        fontWeight: 600,
        fontSize: '0.85rem',
        background: 'rgba(255, 231, 195, 0.25)',
        padding: '0.75rem 1rem',
        borderRadius: '999px',
        boxShadow: '0 8px 30px rgba(107, 77, 44, 0.15)',
        backdropFilter: 'blur(12px)',
      }}
    >
      Sandstorm Rally — 15s Drone Mastershot
    </div>
  );
}

export default function MotionExperience() {
  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <Canvas
        shadows
        camera={{ fov: 50, position: [0, 4, 12], near: 0.1, far: 400 }}
        dpr={[1, 1.8]}
      >
        <Suspense fallback={null}>
          <Scene />
          <Environment preset="sunset" background={false} />
        </Suspense>
      </Canvas>
      <Overlay />
    </div>
  );
}
