import { useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { SmoothControls, StageFloor, StudioLights, clamp01, damp, easeInOutCubic } from './comun'

/**
 * Armado de equipo: la torre se abre en despiece y se vuelve a cerrar.
 * Las piezas salen una por una, en el orden inverso al real de ensamble, y regresan
 * en el orden correcto: fuente, procesador, disipador, memoria, disco y tarjeta de video.
 * Al cerrarse, la torre "enciende": ventiladores a toda velocidad y luces RGB.
 *
 * Coordenadas de la torre: x = de la tarjeta madre hacia el vidrio, y = altura, z = de atrás (-) al frente (+).
 */

const CYAN = '#4cc9f0'
const GREEN = '#4ade80'
const MOBO_X = -0.72 // cara de la tarjeta madre
const CYCLE = 18 // s: cerrada → despiece → pausa → armado

type Phase = RefObject<number>

/** Cada pieza: dónde vive, hacia dónde sale en el despiece y su turno de salida. */
type Slot = { home: [number, number, number]; out: [number, number, number]; rank: number; label?: string; tilt?: number }

const SLOTS: Record<string, Slot> = {
  gpu: { home: [-0.16, -0.5, -0.38], out: [3.4, -0.9, 0.2], rank: 0, label: 'Tarjeta de video', tilt: 0.25 },
  ssd: { home: [-0.66, -0.98, -0.55], out: [1.9, -1.9, 0.9], rank: 1, label: 'Almacenamiento M.2', tilt: 0.4 },
  ram: { home: [-0.4, 1.02, 0.64], out: [2.8, 1.9, 1.4], rank: 2, label: 'Memoria RAM', tilt: -0.3 },
  cooler: { home: [-0.12, 1.02, -0.6], out: [3.6, 2.3, -0.9], rank: 3, label: 'Disipador', tilt: 0.35 },
  cpu: { home: [-0.66, 1.02, -0.6], out: [1.8, 2.9, -0.2], rank: 4, label: 'Procesador', tilt: 0.6 },
  psu: { home: [0.02, -1.66, -1.2], out: [2.2, -1.75, -2.1], rank: 5, label: 'Fuente de poder', tilt: -0.2 },
}
const RANKS = Object.keys(SLOTS).length
const STAGGER = 0.11

/** Progreso de una pieza (0 = en su lugar, 1 = afuera) a partir del progreso global. */
function partProgress(global: number, rank: number) {
  const span = 1 - STAGGER * (RANKS - 1)
  return easeInOutCubic(clamp01((global - rank * STAGGER) / span))
}

/**
 * Mueve una pieza por un arco: primero sale hacia el vidrio (x) y luego se acomoda,
 * con un giro que se asienta al llegar. Las etiquetas aparecen solo con la pieza afuera.
 */
function Exploding({ id, phase, children }: { id: keyof typeof SLOTS; phase: Phase; children: ReactNode }) {
  const slot = SLOTS[id]
  const group = useRef<THREE.Group>(null)
  const label = useRef<HTMLSpanElement>(null)
  const curve = useMemo(() => {
    const a = new THREE.Vector3(...slot.home)
    const b = new THREE.Vector3(...slot.out)
    const c = new THREE.Vector3(Math.max(a.x, b.x * 0.55) + 1.3, (a.y + b.y) / 2 + 0.35, a.z)
    return new THREE.QuadraticBezierCurve3(a, c, b)
  }, [slot])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    const p = partProgress(phase.current ?? 0, slot.rank)
    if (group.current) {
      curve.getPoint(p, tmp)
      group.current.position.copy(tmp)
      group.current.rotation.y = Math.sin(p * Math.PI) * 0.5 + p * (slot.tilt ?? 0)
      group.current.rotation.z = Math.sin(p * Math.PI) * 0.12
    }
    if (label.current) {
      const o = clamp01((p - 0.75) / 0.25)
      label.current.style.opacity = String(o)
      label.current.style.transform = `translateY(${(1 - o) * 6}px)`
    }
  })

  return (
    <group ref={group} position={slot.home}>
      {children}
      {slot.label && (
        <Html center position={[0.2, 0.75, 0]} zIndexRange={[12, 0]}>
          <span className="scene-tag scene-tag--soft" ref={label} style={{ opacity: 0 }}>{slot.label}</span>
        </Html>
      )}
    </group>
  )
}

/* ----------------------------------------------------------------- ventiladores */

/** Ventilador con aspas inclinadas, marco y aro RGB. `power` controla velocidad y brillo. */
function Fan({ radius = 0.42, power, hueOffset = 0, frame = true }: { radius?: number; power: RefObject<number>; hueOffset?: number; frame?: boolean }) {
  const rotor = useRef<THREE.Group>(null)
  const ring = useRef<THREE.MeshStandardMaterial>(null)
  const speed = useRef(0)
  const color = useMemo(() => new THREE.Color(), [])

  useFrame((state, dt) => {
    const pw = power.current ?? 0
    speed.current = damp(speed.current, 1.2 + pw * 12, 1.4, dt)
    if (rotor.current) rotor.current.rotation.z -= speed.current * dt
    if (ring.current) {
      color.setHSL((state.clock.elapsedTime * 0.06 + hueOffset) % 1, 0.85, 0.55)
      ring.current.emissive.copy(color)
      ring.current.emissiveIntensity = 0.25 + pw * 2.2
    }
  })

  const blades = 9
  return (
    <group>
      {frame && (
        <RoundedBox args={[radius * 2.35, radius * 2.35, 0.14]} radius={0.05} smoothness={3}>
          <meshStandardMaterial color="#141a24" metalness={0.3} roughness={0.6} transparent opacity={0.9}/>
        </RoundedBox>
      )}
      <mesh position={[0, 0, 0.075]}>
        <torusGeometry args={[radius + 0.02, 0.022, 10, 48]}/>
        <meshStandardMaterial ref={ring} color="#0b0f16" emissive={CYAN} emissiveIntensity={0.4} toneMapped={false}/>
      </mesh>
      <group ref={rotor} position={[0, 0, 0.02]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[radius * 0.32, radius * 0.32, 0.1, 24]}/>
          <meshStandardMaterial color="#1f2733" metalness={0.5} roughness={0.35}/>
        </mesh>
        {Array.from({ length: blades }).map((_, i) => (
          <group key={i} rotation={[0, 0, (i / blades) * Math.PI * 2]}>
            <mesh position={[radius * 0.62, 0, 0]} rotation={[0.55, 0, 0]}>
              <boxGeometry args={[radius * 0.62, radius * 0.26, 0.012]}/>
              <meshStandardMaterial color="#cfe3f5" transparent opacity={0.55} roughness={0.3} metalness={0.1}/>
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/* ----------------------------------------------------------------- piezas */

function Motherboard() {
  // pistas serigrafiadas: un patrón fijo para que no cambie entre recargas
  const traces = useMemo(() => {
    const out: { y: number; z: number; len: number; vertical: boolean }[] = []
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 26; i++) out.push({ y: -1.2 + rnd() * 2.9, z: -1.8 + rnd() * 3.2, len: 0.2 + rnd() * 0.7, vertical: rnd() > 0.5 })
    return out
  }, [])
  const caps = useMemo(() => Array.from({ length: 10 }, (_, i) => ({ y: 1.45 - (i % 5) * 0.13, z: -1.05 + Math.floor(i / 5) * 0.14 })), [])

  return (
    <group position={[MOBO_X - 0.03, 0.25, -0.2]}>
      <RoundedBox args={[0.06, 3.1, 3.4]} radius={0.02} smoothness={2}>
        <meshStandardMaterial color="#0c2a1f" roughness={0.55} metalness={0.2}/>
      </RoundedBox>
      {traces.map((t, i) => (
        <mesh key={i} position={[0.032, t.y, t.z]}>
          <boxGeometry args={[0.004, t.vertical ? t.len : 0.012, t.vertical ? 0.012 : t.len]}/>
          <meshStandardMaterial color="#b8860b" emissive="#7c5a0a" emissiveIntensity={0.25} metalness={0.8} roughness={0.35}/>
        </mesh>
      ))}
      {/* zócalo del procesador */}
      <mesh position={[0.04, 0.77, -0.4]}>
        <boxGeometry args={[0.03, 0.74, 0.74]}/>
        <meshStandardMaterial color="#c7ccd4" metalness={0.75} roughness={0.3}/>
      </mesh>
      {/* disipadores de los VRM en L */}
      <RoundedBox args={[0.2, 0.26, 1.05]} radius={0.03} position={[0.12, 1.32, -0.45]}>
        <meshStandardMaterial color="#3a4352" metalness={0.65} roughness={0.35}/>
      </RoundedBox>
      <RoundedBox args={[0.2, 0.95, 0.26]} radius={0.03} position={[0.12, 0.78, -1.12]}>
        <meshStandardMaterial color="#3a4352" metalness={0.65} roughness={0.35}/>
      </RoundedBox>
      {/* ranuras de memoria */}
      {[0.6, 0.72, 0.84, 0.96].map((z) => (
        <mesh key={z} position={[0.05, 0.77, z]}>
          <boxGeometry args={[0.05, 1.2, 0.05]}/>
          <meshStandardMaterial color={z === 0.72 || z === 0.96 ? '#273142' : '#1a202b'} roughness={0.6}/>
        </mesh>
      ))}
      {/* PCIe x16 reforzado y x1 */}
      <mesh position={[0.05, -0.47, -0.65]}>
        <boxGeometry args={[0.06, 0.07, 1.8]}/>
        <meshStandardMaterial color="#9aa3b2" metalness={0.8} roughness={0.25}/>
      </mesh>
      <mesh position={[0.05, -1.08, -1.1]}>
        <boxGeometry args={[0.05, 0.05, 0.55]}/>
        <meshStandardMaterial color="#1a202b"/>
      </mesh>
      {/* chipset con acento de luz */}
      <RoundedBox args={[0.1, 0.55, 0.65]} radius={0.03} position={[0.07, -0.95, 0.85]}>
        <meshStandardMaterial color="#2b3341" metalness={0.6} roughness={0.35}/>
      </RoundedBox>
      <mesh position={[0.125, -0.95, 0.85]}>
        <boxGeometry args={[0.005, 0.04, 0.5]}/>
        <meshStandardMaterial color="#000" emissive={CYAN} emissiveIntensity={2} toneMapped={false}/>
      </mesh>
      {/* cubierta de puertos traseros */}
      <RoundedBox args={[0.36, 0.85, 0.38]} radius={0.04} position={[0.2, 1.1, -1.5]}>
        <meshStandardMaterial color="#1b222d" metalness={0.5} roughness={0.4}/>
      </RoundedBox>
      {/* conector de 24 pines */}
      <mesh position={[0.08, 0.35, 1.52]}>
        <boxGeometry args={[0.12, 0.6, 0.14]}/>
        <meshStandardMaterial color="#e5e7eb" roughness={0.6}/>
      </mesh>
      {/* capacitores */}
      {caps.map((c, i) => (
        <mesh key={i} position={[0.09, c.y, c.z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.035, 0.035, 0.12, 12]}/>
          <meshStandardMaterial color="#1f2937" metalness={0.6} roughness={0.3}/>
        </mesh>
      ))}
    </group>
  )
}

function Cpu() {
  return (
    <group>
      <mesh>
        <boxGeometry args={[0.03, 0.66, 0.66]}/>
        <meshStandardMaterial color="#14532d" roughness={0.5}/>
      </mesh>
      <RoundedBox args={[0.07, 0.56, 0.56]} radius={0.025} position={[0.045, 0, 0]}>
        <meshStandardMaterial color="#d6dbe3" metalness={0.9} roughness={0.22}/>
      </RoundedBox>
    </group>
  )
}

function Cooler({ power }: { power: RefObject<number> }) {
  const fins = 18
  return (
    <group>
      {/* base de cobre y tubos de calor */}
      <mesh position={[-0.47, 0, 0]}>
        <boxGeometry args={[0.1, 0.5, 0.5]}/>
        <meshStandardMaterial color="#b87333" metalness={0.9} roughness={0.25}/>
      </mesh>
      {[-0.16, 0, 0.16].map((z) => (
        <mesh key={z} position={[-0.05, 0, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.03, 0.9, 10]}/>
          <meshStandardMaterial color="#c4834a" metalness={0.9} roughness={0.2}/>
        </mesh>
      ))}
      {/* torre de aletas */}
      {Array.from({ length: fins }).map((_, i) => (
        <mesh key={i} position={[-0.3 + i * 0.042, 0, 0]}>
          <boxGeometry args={[0.012, 1.08, 0.95]}/>
          <meshStandardMaterial color="#aeb8c6" metalness={0.85} roughness={0.3}/>
        </mesh>
      ))}
      <mesh position={[0.43, 0, 0]}>
        <boxGeometry args={[0.05, 1.1, 0.97]}/>
        <meshStandardMaterial color="#20262f" metalness={0.5} roughness={0.4}/>
      </mesh>
      {/* ventilador montado al frente de la torre */}
      <group position={[0.06, 0, 0.56]} scale={0.98}>
        <Fan power={power} radius={0.4} hueOffset={0.4}/>
      </group>
    </group>
  )
}

function Ram({ power }: { power: RefObject<number> }) {
  const strips = useRef<THREE.MeshStandardMaterial[]>([])
  const color = useMemo(() => new THREE.Color(), [])
  useFrame((state) => {
    const pw = power.current ?? 0
    strips.current.forEach((m, i) => {
      if (!m) return
      color.setHSL((state.clock.elapsedTime * 0.08 + i * 0.12) % 1, 0.9, 0.6)
      m.emissive.copy(color)
      m.emissiveIntensity = 0.3 + pw * 2.6
    })
  })
  return (
    <group>
      {[0.16, 0.4].map((z, i) => (
        <group key={z} position={[0, 0, z - 0.28]}>
          <mesh position={[-0.12, 0, 0]}>
            <boxGeometry args={[0.32, 1.15, 0.025]}/>
            <meshStandardMaterial color="#0f3a26" roughness={0.6}/>
          </mesh>
          {Array.from({ length: 8 }).map((_, k) => (
            <mesh key={k} position={[-0.1, -0.5 + k * 0.143, 0.018]}>
              <boxGeometry args={[0.14, 0.1, 0.01]}/>
              <meshStandardMaterial color="#111" roughness={0.4}/>
            </mesh>
          ))}
          <RoundedBox args={[0.42, 1.18, 0.07]} radius={0.02} position={[0.02, 0, 0]}>
            <meshStandardMaterial color="#1c2330" metalness={0.75} roughness={0.3}/>
          </RoundedBox>
          <mesh position={[0.26, 0, 0]}>
            <boxGeometry args={[0.06, 1.12, 0.06]}/>
            <meshStandardMaterial ref={(m) => { if (m) strips.current[i] = m }} color="#fff" emissive={CYAN} toneMapped={false} transparent opacity={0.9}/>
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Gpu({ power }: { power: RefObject<number> }) {
  const accent = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    if (accent.current) accent.current.emissiveIntensity = 0.3 + (power.current ?? 0) * 2.4
  })
  return (
    <group>
      {/* tarjeta y placa trasera */}
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[1.0, 0.04, 2.6]}/>
        <meshStandardMaterial color="#0f2e22" roughness={0.6}/>
      </mesh>
      <RoundedBox args={[1.02, 0.05, 2.62]} radius={0.02} position={[0, 0.25, 0]}>
        <meshStandardMaterial color="#20262f" metalness={0.7} roughness={0.35}/>
      </RoundedBox>
      {/* cubierta */}
      <RoundedBox args={[1.05, 0.34, 2.66]} radius={0.06} smoothness={3} position={[0, 0.02, 0]}>
        <meshStandardMaterial color="#1a2230" metalness={0.55} roughness={0.32}/>
      </RoundedBox>
      <mesh position={[0.53, 0.05, 0.05]}>
        <boxGeometry args={[0.01, 0.06, 2.3]}/>
        <meshStandardMaterial ref={accent} color="#000" emissive={CYAN} emissiveIntensity={1} toneMapped={false}/>
      </mesh>
      {/* ventiladores de abajo */}
      {[-0.68, 0.55].map((z, i) => (
        <group key={z} position={[0, -0.16, z]} rotation={[Math.PI / 2, 0, 0]} scale={0.95}>
          <Fan power={power} radius={0.4} frame={false} hueOffset={i * 0.2}/>
        </group>
      ))}
      {/* soporte metálico trasero */}
      <mesh position={[-0.15, 0.05, -1.36]}>
        <boxGeometry args={[0.72, 0.5, 0.03]}/>
        <meshStandardMaterial color="#9aa3b2" metalness={0.85} roughness={0.25}/>
      </mesh>
      {/* conector de corriente */}
      <mesh position={[0.4, 0.3, 0.6]}>
        <boxGeometry args={[0.12, 0.08, 0.3]}/>
        <meshStandardMaterial color="#111" roughness={0.6}/>
      </mesh>
    </group>
  )
}

function Ssd() {
  return (
    <group>
      <mesh>
        <boxGeometry args={[0.025, 0.22, 0.8]}/>
        <meshStandardMaterial color="#0f3a26" roughness={0.6}/>
      </mesh>
      {[-0.22, 0.05, 0.25].map((z, i) => (
        <mesh key={i} position={[0.02, 0, z]}>
          <boxGeometry args={[0.02, 0.16, i === 0 ? 0.18 : 0.15]}/>
          <meshStandardMaterial color={i === 0 ? '#2b2f36' : '#111'} roughness={0.4}/>
        </mesh>
      ))}
      <mesh position={[0.035, 0, -0.05]}>
        <boxGeometry args={[0.005, 0.2, 0.5]}/>
        <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35}/>
      </mesh>
    </group>
  )
}

function Psu({ power }: { power: RefObject<number> }) {
  const led = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    if (led.current) led.current.emissiveIntensity = 0.2 + (power.current ?? 0) * 3
  })
  return (
    <group>
      <RoundedBox args={[1.45, 0.82, 1.62]} radius={0.06} smoothness={3}>
        <meshStandardMaterial color="#1b212b" metalness={0.6} roughness={0.4}/>
      </RoundedBox>
      {/* rejilla del ventilador mirando hacia el vidrio */}
      <group position={[0.73, 0, 0.1]} rotation={[0, Math.PI / 2, 0]} scale={0.8}>
        <Fan power={power} radius={0.38} frame={false} hueOffset={0.7}/>
      </group>
      {Array.from({ length: 6 }).map((_, i) => (
        <mesh key={i} position={[0.735, -0.3 + i * 0.12, 0.1]}>
          <boxGeometry args={[0.01, 0.012, 0.8]}/>
          <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.3}/>
        </mesh>
      ))}
      {/* conectores modulares */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0.2 + i * 0.22, 0.42, 0.82]}>
          <boxGeometry args={[0.16, 0.08, 0.04]}/>
          <meshStandardMaterial color="#0b0f15"/>
        </mesh>
      ))}
      <mesh position={[0.45, 0.25, -0.82]}>
        <boxGeometry args={[0.1, 0.05, 0.01]}/>
        <meshStandardMaterial ref={led} color="#000" emissive={GREEN} toneMapped={false}/>
      </mesh>
    </group>
  )
}

/* ----------------------------------------------------------------- gabinete */

function Case({ phase }: { phase: Phase }) {
  const glass = useRef<THREE.Group>(null)
  const glassMat = useRef<THREE.MeshPhysicalMaterial>(null)
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(2.1, 4.3, 4.5)), [])

  useFrame(() => {
    // el vidrio sale primero que todo y regresa al final
    const p = easeInOutCubic(clamp01((phase.current ?? 0) / 0.35))
    if (glass.current) {
      // se separa un poco y se desliza hacia atrás, para no tapar el despiece
      glass.current.position.set(1.05 + Math.sin(p * Math.PI) * 0.45 + p * 0.25, 0, -p * 4.9)
    }
    if (glassMat.current) glassMat.current.opacity = 0.14 - p * 0.08
  })

  return (
    <group>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color="#5b6b80" transparent opacity={0.8}/>
      </lineSegments>
      {/* chasis: trasera, techo con filtro, base, frente de malla */}
      <mesh position={[-0.98, 0, 0]}>
        <boxGeometry args={[0.04, 4.3, 4.5]}/>
        <meshStandardMaterial color="#121821" metalness={0.5} roughness={0.5}/>
      </mesh>
      {[-2.17, 2.17].map((y) => (
        <RoundedBox key={y} args={[2.14, 0.08, 4.54]} radius={0.03} position={[0, y, 0]}>
          <meshStandardMaterial color="#1a212c" metalness={0.55} roughness={0.45}/>
        </RoundedBox>
      ))}
      <mesh position={[0, 0, 2.24]}>
        <boxGeometry args={[2.08, 4.25, 0.03]}/>
        <meshStandardMaterial color="#0e131a" metalness={0.4} roughness={0.7} transparent opacity={0.35}/>
      </mesh>
      {/* patas */}
      {[-0.8, 0.8].map((x) => [-1.9, 1.9].map((z) => (
        <mesh key={`${x}${z}`} position={[x, -2.26, z]}>
          <cylinderGeometry args={[0.1, 0.12, 0.08, 16]}/>
          <meshStandardMaterial color="#0b0f15" roughness={0.8}/>
        </mesh>
      )))}
      {/* botón de encendido */}
      <mesh position={[0.6, 2.22, 1.8]}>
        <cylinderGeometry args={[0.07, 0.07, 0.03, 20]}/>
        <meshStandardMaterial color="#0b0f15" emissive={CYAN} emissiveIntensity={1.5} toneMapped={false}/>
      </mesh>
      {/* vidrio templado */}
      <group ref={glass} position={[1.05, 0, 0]}>
        <mesh>
          <boxGeometry args={[0.04, 4.28, 4.48]}/>
          <meshPhysicalMaterial ref={glassMat} color="#9fb6cc" transparent opacity={0.16} roughness={0.05} metalness={0.1} clearcoat={1} clearcoatRoughness={0.05} depthWrite={false}/>
        </mesh>
      </group>
    </group>
  )
}

/* ----------------------------------------------------------------- red */

/** Switch con puertos y LEDs; el cable sube a la tarjeta madre y por él viajan paquetes. */
function Network() {
  const leds = useRef<THREE.MeshStandardMaterial[]>([])
  const packets = useRef<THREE.Mesh[]>([])
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.55, 1.1, -2.3),
        new THREE.Vector3(-0.4, 0.6, -2.75),
        new THREE.Vector3(0.2, -1.9, -2.9),
        new THREE.Vector3(1.6, -2.22, -3.0),
        new THREE.Vector3(2.85, -2.12, -2.95),
      ]),
    [],
  )
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 64, 0.035, 8, false), [curve])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    leds.current.forEach((m, i) => {
      if (!m) return
      // parpadeo suave tipo actividad de red, no prendido/apagado seco
      const v = 0.5 + 0.5 * Math.sin(t * (2.2 + i * 0.9) + i * 1.7)
      m.emissiveIntensity = 0.3 + Math.pow(v, 3) * 3
    })
    packets.current.forEach((m, i) => {
      if (!m) return
      const u = (t * 0.28 + i / 3) % 1
      curve.getPointAt(u, m.position)
      const s = Math.sin(u * Math.PI)
      m.scale.setScalar(0.6 + s * 0.6)
    })
  })

  return (
    <group>
      <mesh geometry={tube}>
        <meshStandardMaterial color="#1e4a7a" roughness={0.5} metalness={0.1}/>
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => { if (m) packets.current[i] = m }}>
          <sphereGeometry args={[0.06, 14, 14]}/>
          <meshStandardMaterial color="#000" emissive={GREEN} emissiveIntensity={3} toneMapped={false}/>
        </mesh>
      ))}
      <group position={[3.6, -2.15, -3.4]}>
        <RoundedBox args={[1.9, 0.3, 0.85]} radius={0.05} smoothness={3}>
          <meshStandardMaterial color="#1f2733" metalness={0.55} roughness={0.4}/>
        </RoundedBox>
        {Array.from({ length: 8 }).map((_, i) => (
          <group key={i} position={[-0.75 + i * 0.2, -0.02, 0.43]}>
            <mesh>
              <boxGeometry args={[0.13, 0.11, 0.02]}/>
              <meshStandardMaterial color="#05070a"/>
            </mesh>
            <mesh position={[0, 0.1, 0]}>
              <boxGeometry args={[0.05, 0.025, 0.012]}/>
              <meshStandardMaterial ref={(m) => { if (m) leds.current[i] = m }} color="#000" emissive={i % 3 === 2 ? '#fbbf24' : GREEN} toneMapped={false}/>
            </mesh>
          </group>
        ))}
        <Html center position={[0, 0.5, 0]} zIndexRange={[12, 0]}>
          <span className="scene-tag scene-tag--ok">switch · red</span>
        </Html>
      </group>
    </group>
  )
}

/* ----------------------------------------------------------------- escena */

export function RigScene() {
  const phase = useRef(0)
  const power = useRef(0)
  const clock = useRef(0)

  useFrame((_, dt) => {
    clock.current += Math.min(dt, 1 / 20)
    // cerrada (encendida) 4 s → despiece 4 s → abierta 5 s → armado 5 s
    const t = clock.current % CYCLE
    let p: number
    if (t < 4) p = 0
    else if (t < 8) p = (t - 4) / 4
    else if (t < 13) p = 1
    else p = 1 - (t - 13) / 5
    phase.current = p
    // enciende solo cuando la última pieza ya está en su lugar
    power.current = damp(power.current, p < 0.015 ? 1 : 0, p < 0.015 ? 1.6 : 4, dt)
  })

  return (
    <>
      <color attach="background" args={['#05070c']}/>
      <fog attach="fog" args={['#05070c', 16, 36]}/>
      <StudioLights/>
      <ambientLight intensity={0.55} color="#cfe0ff"/>
      <directionalLight position={[8, 6, 2]} intensity={1.6} color="#ffffff"/>
      <pointLight position={[-0.2, 0.6, 0.6]} intensity={8} distance={5} color={CYAN}/>
      <pointLight position={[4.5, 1.5, 1.5]} intensity={22} distance={12} color="#c4b5fd"/>
      <pointLight position={[3, -1.5, 3.5]} intensity={14} distance={10} color="#a855f7"/>

      <group position={[-1.1, 0.15, 0.3]} rotation={[0, -0.6, 0]}>
        <Case phase={phase}/>
        <Motherboard/>
        <group position={[0, 0, 0]}>
          {[1.3, 0.05, -1.2].map((y, i) => (
            <group key={y} position={[0, y, 2.1]}>
              <Fan power={power} hueOffset={i * 0.15}/>
            </group>
          ))}
        </group>
        <Exploding id="psu" phase={phase}><Psu power={power}/></Exploding>
        <Exploding id="cpu" phase={phase}><Cpu/></Exploding>
        <Exploding id="cooler" phase={phase}><Cooler power={power}/></Exploding>
        <Exploding id="ram" phase={phase}><Ram power={power}/></Exploding>
        <Exploding id="ssd" phase={phase}><Ssd/></Exploding>
        <Exploding id="gpu" phase={phase}><Gpu power={power}/></Exploding>
        <Network/>
        <StageFloor y={-2.31} shadowScale={14}/>
      </group>

      <SmoothControls target={[0.4, -0.2, 0]} minDistance={8} maxDistance={20} minPolarAngle={0.3} maxPolarAngle={Math.PI / 2.1} autoRotateSpeed={0.35}/>
    </>
  )
}
