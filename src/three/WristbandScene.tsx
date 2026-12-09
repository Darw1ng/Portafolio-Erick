import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { SmoothControls, StageFloor, StudioLights, clamp01, damp, dampColor } from './comun'

/**
 * PEM — piso de maternidad con rastreo BLE.
 * Cada bebé lleva su pulsera: las anclas del techo la ubican (se ven las líneas de medición),
 * una línea la une con su mamá y su recorrido deja estela. Una pulsera cruza el umbral
 * de la salida: se dispara Código Rosa y las puertas se cierran.
 */

const PINK = '#f472b6'
const CYAN = '#4cc9f0'
const ALERT = '#fb7185'
const OK = '#34d399'

const WALL_H = 0.8
const DOOR = 0.8

type Room = { pos: [number, number]; size: [number, number]; label: string; kind: 'room' | 'or' | 'nursery'; tone?: string }

const ROOMS: Room[] = [
  { pos: [-4.2, -2.6], size: [2.4, 2.2], label: '301', kind: 'room' },
  { pos: [-1.4, -2.6], size: [2.4, 2.2], label: '302', kind: 'room' },
  { pos: [1.4, -2.6], size: [2.4, 2.2], label: '303', kind: 'room' },
  { pos: [4.2, -2.6], size: [2.4, 2.2], label: '304', kind: 'room' },
  { pos: [-4.2, 2.6], size: [2.4, 2.2], label: 'Tococirugía', kind: 'or', tone: '#7dd3fc' },
  { pos: [-1.4, 2.6], size: [2.4, 2.2], label: '305', kind: 'room' },
  { pos: [1.4, 2.6], size: [2.4, 2.2], label: '306', kind: 'room' },
  { pos: [4.2, 2.6], size: [2.4, 2.2], label: 'Cunero', kind: 'nursery', tone: '#f9a8d4' },
]

const ANCHORS: [number, number][] = [[-5.4, 0], [-1.8, 0], [1.8, 0], [5.4, 0], [-4.2, 3.4], [4.2, -3.4], [-1.4, -3.3], [1.4, 3.3]]
const ANCHOR_Y = 1.5

type Tag = { id: string; mom: [number, number]; speed: number; offset: number; escapes?: boolean; path: [number, number][] }

const TAGS: Tag[] = [
  { id: 'BB-01', mom: [-4.2, -3.15], speed: 0.045, offset: 0, path: [[-4.6, -2.9], [-3.8, -2.4], [-4.2, -1.6], [-4.2, -0.7], [-3.2, -0.3], [-4.4, -0.5], [-4.2, -1.6], [-4.6, -2.3]] },
  { id: 'BB-02', mom: [-1.4, 3.15], speed: 0.05, offset: 0.35, path: [[3.5, 2.3], [4.9, 2.1], [5.0, 3.2], [3.7, 3.35]] },
  { id: 'BB-03', mom: [1.4, -3.15], speed: 0.04, offset: 0.6, path: [[1.4, -2.8], [1.4, -1.6], [1.4, -0.4], [-0.4, 0.3], [-1.4, -0.4], [-1.4, -1.0], [-0.2, -0.2], [1.4, -1.3]] },
  { id: 'BB-04', mom: [1.4, 3.15], speed: 0.03, offset: 0.08, escapes: true, path: [[1.4, 2.6], [1.4, 1.4], [0.5, 0.3], [-3, 0.2], [-6.4, 0], [-3, -0.25], [0.8, 0.45], [1.5, 1.5]] },
]

const toCurve = (path: [number, number][], y: number) =>
  new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal')

/* ----------------------------------------------------------------- piso y cuartos */

function Slab() {
  return (
    <group>
      <RoundedBox args={[14.4, 0.16, 9.2]} radius={0.06} smoothness={2} position={[0, -0.08, 0]}>
        <meshStandardMaterial color="#0f1a28" roughness={0.9}/>
      </RoundedBox>
      {/* pasillo con franja guía */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <planeGeometry args={[13.6, 3]}/>
        <meshStandardMaterial color="#132235" roughness={0.85}/>
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.007, 0]}>
        <planeGeometry args={[13.6, 0.05]}/>
        <meshBasicMaterial color={CYAN} transparent opacity={0.18}/>
      </mesh>
    </group>
  )
}

function Wall({ from, to, tone }: { from: [number, number]; to: [number, number]; tone: string }) {
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const len = Math.hypot(dx, dz)
  const ang = Math.atan2(dz, dx)
  return (
    <group position={[(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2]} rotation={[0, -ang, 0]}>
      <mesh position={[0, WALL_H / 2, 0]}>
        <boxGeometry args={[len, WALL_H, 0.06]}/>
        <meshStandardMaterial color="#1c3149" transparent opacity={0.55} roughness={0.7} metalness={0.1} depthWrite={false}/>
      </mesh>
      <mesh position={[0, WALL_H + 0.01, 0]}>
        <boxGeometry args={[len, 0.02, 0.07]}/>
        <meshStandardMaterial color="#000" emissive={tone} emissiveIntensity={0.9} toneMapped={false}/>
      </mesh>
    </group>
  )
}

function Bed({ flip }: { flip: boolean }) {
  return (
    <group rotation={[0, flip ? Math.PI : 0, 0]}>
      <RoundedBox args={[0.75, 0.28, 1.15]} radius={0.05} position={[0, 0.14, 0]}>
        <meshStandardMaterial color="#64748b" metalness={0.4} roughness={0.5}/>
      </RoundedBox>
      <RoundedBox args={[0.7, 0.1, 1.08]} radius={0.04} position={[0, 0.33, 0]}>
        <meshStandardMaterial color="#e2e8f0" roughness={0.8}/>
      </RoundedBox>
      <RoundedBox args={[0.5, 0.08, 0.22]} radius={0.04} position={[0, 0.42, -0.4]}>
        <meshStandardMaterial color="#f8fafc" roughness={0.9}/>
      </RoundedBox>
      <RoundedBox args={[0.72, 0.06, 0.6]} radius={0.03} position={[0, 0.4, 0.2]}>
        <meshStandardMaterial color="#93c5fd" roughness={0.9}/>
      </RoundedBox>
      {/* cuna de cabecera */}
      <group position={[0.62, 0, -0.3]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.5, 8]}/>
          <meshStandardMaterial color="#94a3b8" metalness={0.6}/>
        </mesh>
        <mesh position={[0, 0.55, 0]}>
          <boxGeometry args={[0.36, 0.18, 0.5]}/>
          <meshPhysicalMaterial color="#cfe8ff" transparent opacity={0.3} roughness={0.05} clearcoat={1} depthWrite={false}/>
        </mesh>
      </group>
    </group>
  )
}

function Crib({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[0.5, 0.04, 0.7]}/>
        <meshStandardMaterial color="#94a3b8" metalness={0.5}/>
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <boxGeometry args={[0.46, 0.3, 0.66]}/>
        <meshPhysicalMaterial color="#fbcfe8" transparent opacity={0.28} roughness={0.05} clearcoat={1} depthWrite={false}/>
      </mesh>
      <RoundedBox args={[0.38, 0.06, 0.56]} radius={0.025} position={[0, 0.27, 0]}>
        <meshStandardMaterial color="#fdf2f8" roughness={0.9}/>
      </RoundedBox>
    </group>
  )
}

function OperatingRoom() {
  return (
    <group>
      <RoundedBox args={[0.6, 0.12, 1.3]} radius={0.04} position={[0, 0.55, 0.1]}>
        <meshStandardMaterial color="#cbd5e1" roughness={0.5}/>
      </RoundedBox>
      <mesh position={[0, 0.27, 0.1]}>
        <cylinderGeometry args={[0.08, 0.14, 0.5, 14]}/>
        <meshStandardMaterial color="#64748b" metalness={0.6}/>
      </mesh>
      <mesh position={[0, 1.35, 0.1]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.32, 0.36, 0.08, 28]}/>
        <meshStandardMaterial color="#e2e8f0" emissive="#e0f2fe" emissiveIntensity={0.9}/>
      </mesh>
    </group>
  )
}

function RoomBlock({ room }: { room: Room }) {
  const [cx, cz] = room.pos
  const [w, d] = room.size
  const tone = room.tone ?? CYAN
  const x0 = cx - w / 2, x1 = cx + w / 2
  const back = cz < 0 ? cz - d / 2 : cz + d / 2
  const front = cz < 0 ? cz + d / 2 : cz - d / 2
  const flip = cz > 0
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.003, cz]}>
        <planeGeometry args={[w - 0.08, d - 0.08]}/>
        <meshStandardMaterial color={room.kind === 'nursery' ? '#2a1a2a' : room.kind === 'or' ? '#13283a' : '#152536'} roughness={0.85}/>
      </mesh>
      <Wall from={[x0, back]} to={[x1, back]} tone={tone}/>
      <Wall from={[x0, back]} to={[x0, front]} tone={tone}/>
      <Wall from={[x1, back]} to={[x1, front]} tone={tone}/>
      {/* frente con hueco de puerta hacia el pasillo */}
      <Wall from={[x0, front]} to={[cx - DOOR / 2, front]} tone={tone}/>
      <Wall from={[cx + DOOR / 2, front]} to={[x1, front]} tone={tone}/>

      <group position={[cx, 0, cz + (flip ? 0.35 : -0.35)]}>
        {room.kind === 'room' && <Bed flip={flip}/>}
        {room.kind === 'or' && <OperatingRoom/>}
      </group>
      {room.kind === 'nursery' && (
        <>
          {[[-0.7, -0.45], [0, -0.45], [0.7, -0.45], [-0.35, 0.5], [0.35, 0.5]].map(([dx, dz], i) => (
            <Crib key={i} position={[cx + dx, 0, cz + dz * 0.9 + 0.2]}/>
          ))}
        </>
      )}
      <Html center position={[cx, 1.05, back + (flip ? -0.15 : 0.15)]} zIndexRange={[10, 0]}>
        <span className="scene-tag" style={{ borderColor: `${tone}55`, color: tone }}>{room.label}</span>
      </Html>
    </group>
  )
}

function NurseStation() {
  return (
    <group position={[0, 0, -1.08]}>
      <RoundedBox args={[1.7, 0.55, 0.38]} radius={0.06} smoothness={3} position={[0, 0.28, 0]}>
        <meshStandardMaterial color="#e2e8f0" roughness={0.5}/>
      </RoundedBox>
      <mesh position={[0, 0.56, 0.02]}>
        <boxGeometry args={[1.75, 0.03, 0.44]}/>
        <meshStandardMaterial color="#334155" roughness={0.4}/>
      </mesh>
      {/* monitor con el plano en vivo */}
      <mesh position={[0.4, 0.78, -0.05]} rotation={[0.15, 0, 0]}>
        <boxGeometry args={[0.5, 0.32, 0.03]}/>
        <meshStandardMaterial color="#0b1220" emissive={CYAN} emissiveIntensity={0.35}/>
      </mesh>
      <Html center position={[-0.35, 0.95, 0]} zIndexRange={[10, 0]}>
        <span className="scene-tag scene-tag--cyan">enfermería</span>
      </Html>
    </group>
  )
}

/* ----------------------------------------------------------------- anclas */

/** Ancla BLE en el techo: disco, luz piloto y dos ondas de cobertura escalonadas. */
function Anchor({ x, z, phase }: { x: number; z: number; phase: number }) {
  const rings = useRef<THREE.Mesh[]>([])
  useFrame((state) => {
    rings.current.forEach((ring, k) => {
      if (!ring) return
      const t = (state.clock.elapsedTime * 0.32 + phase + k * 0.5) % 1
      const e = 1 - Math.pow(1 - t, 2) // sale rápido y frena: se siente onda, no metrónomo
      ring.scale.setScalar(0.3 + e * 2.6)
      ;(ring.material as THREE.MeshBasicMaterial).opacity = 0.28 * Math.pow(1 - t, 1.6)
    })
  })
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, ANCHOR_Y, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.06, 24]}/>
        <meshStandardMaterial color="#e2e8f0" roughness={0.4}/>
      </mesh>
      <mesh position={[0, ANCHOR_Y - 0.04, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.02, 16]}/>
        <meshStandardMaterial color="#000" emissive={CYAN} emissiveIntensity={2} toneMapped={false}/>
      </mesh>
      <mesh position={[0, ANCHOR_Y / 2, 0]}>
        <cylinderGeometry args={[0.006, 0.006, ANCHOR_Y, 6]}/>
        <meshBasicMaterial color={CYAN} transparent opacity={0.12}/>
      </mesh>
      {[0, 1].map((k) => (
        <mesh key={k} ref={(m) => { if (m) rings.current[k] = m }} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.9, 0.95, 64]}/>
          <meshBasicMaterial color={CYAN} transparent opacity={0.2} side={THREE.DoubleSide} depthWrite={false}/>
        </mesh>
      ))}
    </group>
  )
}

/* ----------------------------------------------------------------- pulseras */

const TRAIL = 60
const tagState = TAGS.map(() => new THREE.Vector3())

function Wristband({ tag, index, alert }: { tag: Tag; index: number; alert: React.RefObject<number> }) {
  const group = useRef<THREE.Group>(null)
  const band = useRef<THREE.Mesh>(null)
  const bandMat = useRef<THREE.MeshStandardMaterial>(null)
  const beamMat = useRef<THREE.MeshBasicMaterial>(null)
  const halo = useRef<THREE.Mesh>(null)
  const momMat = useRef<THREE.MeshStandardMaterial>(null)
  const label = useRef<HTMLSpanElement>(null)
  const curve = useMemo(() => toCurve(tag.path, 0.45), [tag.path])
  const pink = useMemo(() => new THREE.Color(PINK), [])
  const red = useMemo(() => new THREE.Color(ALERT), [])
  const col = useMemo(() => new THREE.Color(PINK), [])
  const target = useMemo(() => new THREE.Color(), [])
  const p = useMemo(() => new THREE.Vector3(), [])

  // estela y enlace con la mamá: geometrías que se reescriben cada cuadro
  const trail = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(TRAIL * 3), 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(TRAIL * 3), 3))
    return new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, toneMapped: false }))
  }, [])
  const link = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24 * 3), 3))
    const line = new THREE.Line(g, new THREE.LineDashedMaterial({ color: CYAN, dashSize: 0.12, gapSize: 0.08, transparent: true, opacity: 0.45 }))
    return line
  }, [])
  const history = useRef<number[]>([])
  const danger = useRef(0)

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const u = (t * tag.speed + tag.offset) % 1
    curve.getPointAt(u, p)
    tagState[index].copy(p)

    if (group.current) group.current.position.set(p.x, p.y + Math.sin(t * 2.2 + index) * 0.03, p.z)
    if (band.current) band.current.rotation.y += dt * 0.9

    // alerta: entra rápido y se va despacio, sin parpadeos secos
    const isOut = !!tag.escapes && p.x < -5.2
    danger.current = damp(danger.current, isOut ? 1 : 0, isOut ? 6 : 1.5, dt)
    const dz = danger.current
    target.copy(pink).lerp(red, dz)
    dampColor(col, target, 10, dt)
    if (tag.escapes) alert.current = Math.max(alert.current ?? 0, dz)

    if (bandMat.current) {
      bandMat.current.emissive.copy(col)
      bandMat.current.emissiveIntensity = 1.4 + dz * (1.2 + Math.sin(t * 9) * 0.8)
    }
    if (beamMat.current) {
      beamMat.current.color.copy(col)
      beamMat.current.opacity = 0.22 + dz * 0.3
    }
    if (halo.current) {
      const pulse = 0.5 + 0.5 * Math.sin(t * (2 + dz * 6))
      halo.current.scale.setScalar(1 + dz * 0.8 + pulse * 0.15)
      const m = halo.current.material as THREE.MeshBasicMaterial
      m.color.copy(col)
      m.opacity = 0.18 + pulse * 0.14 + dz * 0.3
    }
    if (label.current) label.current.className = `scene-tag ${dz > 0.5 ? 'scene-tag--alert-soft' : 'scene-tag--pink'}`

    // estela de tenue a brillante
    const h = history.current
    h.push(p.x, 0.04, p.z)
    if (h.length > TRAIL * 3) h.splice(0, 3)
    const pos = trail.geometry.getAttribute('position') as THREE.BufferAttribute
    const colors = trail.geometry.getAttribute('color') as THREE.BufferAttribute
    const n = h.length / 3
    for (let i = 0; i < TRAIL; i++) {
      const src = Math.max(0, i - (TRAIL - n))
      pos.setXYZ(i, h[src * 3], h[src * 3 + 1], h[src * 3 + 2])
      const k = Math.pow(i / (TRAIL - 1), 1.6) * 0.85
      colors.setXYZ(i, col.r * k, col.g * k, col.b * k)
    }
    pos.needsUpdate = true
    colors.needsUpdate = true

    // arco hacia la mamá: más visible cuando están lejos (es cuando importa)
    const mom = new THREE.Vector3(tag.mom[0], 0.55, tag.mom[1])
    const dist = mom.distanceTo(p)
    const mid = mom.clone().add(p).multiplyScalar(0.5)
    mid.y += 0.4 + dist * 0.18
    const arc = new THREE.QuadraticBezierCurve3(p.clone(), mid, mom)
    const lp = link.geometry.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < 24; i++) {
      const q = arc.getPoint(i / 23)
      lp.setXYZ(i, q.x, q.y, q.z)
    }
    lp.needsUpdate = true
    link.computeLineDistances()
    const lm = link.material as THREE.LineDashedMaterial
    lm.opacity = damp(lm.opacity, 0.2 + clamp01(dist / 6) * 0.5, 3, dt)
    lm.color.copy(dz > 0.05 ? col : new THREE.Color(CYAN))
    if (momMat.current) momMat.current.emissiveIntensity = 0.8 + 0.5 * Math.sin(t * 2 + index)
  })

  return (
    <>
      <primitive object={trail}/>
      <primitive object={link}/>
      {/* mamá vinculada */}
      <group position={[tag.mom[0], 0.55, tag.mom[1]]}>
        <mesh>
          <sphereGeometry args={[0.09, 16, 16]}/>
          <meshStandardMaterial ref={momMat} color="#0b1220" emissive={CYAN} toneMapped={false}/>
        </mesh>
      </group>
      <group ref={group}>
        <mesh ref={band} rotation={[Math.PI / 2.4, 0, 0]}>
          <torusGeometry args={[0.15, 0.05, 12, 32]}/>
          <meshStandardMaterial ref={bandMat} color="#3d1a2b" emissive={PINK} emissiveIntensity={1.4} metalness={0.2} roughness={0.45} toneMapped={false}/>
        </mesh>
        <mesh>
          <sphereGeometry args={[0.055, 14, 14]}/>
          <meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={1.2} toneMapped={false}/>
        </mesh>
        {/* haz vertical para ubicarla desde lejos */}
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.012, 0.03, 1.1, 8, 1, true]}/>
          <meshBasicMaterial ref={beamMat} color={PINK} transparent opacity={0.22} depthWrite={false}/>
        </mesh>
        <mesh ref={halo} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.42, 0]}>
          <ringGeometry args={[0.26, 0.38, 40]}/>
          <meshBasicMaterial color={PINK} transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false}/>
        </mesh>
        <Html center position={[0, 1.35, 0]} zIndexRange={[12, 0]}>
          <span ref={label} className="scene-tag scene-tag--pink">{tag.id}</span>
        </Html>
      </group>
    </>
  )
}

/** Líneas de medición: cada pulsera con sus tres anclas más cercanas, más fuertes las más cercanas. */
function RangingLines() {
  const PER = 3
  const lines = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(TAGS.length * PER * 2 * 3), 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(TAGS.length * PER * 2 * 3), 3))
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }))
  }, [])
  const c = useMemo(() => new THREE.Color(CYAN), [])

  useFrame((state) => {
    const pos = lines.geometry.getAttribute('position') as THREE.BufferAttribute
    const col = lines.geometry.getAttribute('color') as THREE.BufferAttribute
    let k = 0
    tagState.forEach((p, ti) => {
      const near = ANCHORS.map(([x, z], i) => ({ i, d: Math.hypot(x - p.x, z - p.z) })).sort((a, b) => a.d - b.d).slice(0, PER)
      near.forEach(({ i, d }, r) => {
        const [x, z] = ANCHORS[i]
        // pulso que viaja: el brillo sube y baja a destiempo por línea
        const shimmer = 0.6 + 0.4 * Math.sin(state.clock.elapsedTime * 3 + ti * 1.3 + r)
        const s = clamp01(1 - d / 7) * shimmer * (r === 0 ? 1 : 0.6)
        pos.setXYZ(k, x, ANCHOR_Y - 0.03, z)
        col.setXYZ(k, c.r * s, c.g * s, c.b * s)
        k++
        pos.setXYZ(k, p.x, p.y, p.z)
        col.setXYZ(k, c.r * s * 0.2, c.g * s * 0.2, c.b * s * 0.2)
        k++
      })
    })
    pos.needsUpdate = true
    col.needsUpdate = true
  })

  return <primitive object={lines}/>
}

/* ----------------------------------------------------------------- salida */

function Exit({ alert }: { alert: React.RefObject<number> }) {
  const leafA = useRef<THREE.Mesh>(null)
  const leafB = useRef<THREE.Mesh>(null)
  const sill = useRef<THREE.MeshBasicMaterial>(null)
  const light = useRef<THREE.PointLight>(null)
  const close = useRef(0)
  const green = useMemo(() => new THREE.Color(OK), [])
  const red = useMemo(() => new THREE.Color(ALERT), [])
  const tmp = useMemo(() => new THREE.Color(), [])

  useFrame((state, dt) => {
    const a = alert.current ?? 0
    close.current = damp(close.current, a > 0.4 ? 1 : 0, a > 0.4 ? 3.5 : 1.2, dt)
    const c = close.current
    if (leafA.current) leafA.current.position.z = 1.15 - c * 0.6
    if (leafB.current) leafB.current.position.z = -1.15 + c * 0.6
    tmp.copy(green).lerp(red, a)
    const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 6)
    if (sill.current) {
      sill.current.color.copy(tmp)
      sill.current.opacity = 0.35 + a * pulse * 0.5
    }
    if (light.current) {
      light.current.color.copy(tmp)
      light.current.intensity = 3 + a * (8 + pulse * 6)
    }
  })

  return (
    <group position={[-6.7, 0, 0]}>
      {/* marco */}
      {[-1.2, 1.2].map((z) => (
        <mesh key={z} position={[0, 0.6, z]}>
          <boxGeometry args={[0.12, 1.2, 0.1]}/>
          <meshStandardMaterial color="#334155" metalness={0.5}/>
        </mesh>
      ))}
      <mesh position={[0, 1.2, 0]}>
        <boxGeometry args={[0.14, 0.1, 2.5]}/>
        <meshStandardMaterial color="#334155" metalness={0.5}/>
      </mesh>
      {/* hojas que se cierran con Código Rosa */}
      {[leafA, leafB].map((ref, i) => (
        <mesh key={i} ref={ref} position={[0, 0.58, i ? -1.15 : 1.15]}>
          <boxGeometry args={[0.05, 1.12, 1.15]}/>
          <meshPhysicalMaterial color="#9fb6cc" transparent opacity={0.25} roughness={0.05} clearcoat={1} depthWrite={false}/>
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.4, 0.012, 0]}>
        <planeGeometry args={[0.18, 2.4]}/>
        <meshBasicMaterial ref={sill} color={OK} transparent opacity={0.4} toneMapped={false}/>
      </mesh>
      <pointLight ref={light} position={[0.8, 1.2, 0]} distance={6} intensity={3} color={OK}/>
    </group>
  )
}

/* ----------------------------------------------------------------- escena */

export function WristbandScene() {
  const alert = useRef(0)
  const [code, setCode] = useState(false)
  const last = useRef(false)

  useFrame((_, dt) => {
    // la alerta global decae sola; las pulseras la vuelven a subir mientras sigan afuera
    alert.current = damp(alert.current, 0, 0.9, dt)
    const on = alert.current > 0.45
    if (on !== last.current) {
      last.current = on
      setCode(on)
    }
  })

  return (
    <>
      <color attach="background" args={['#05070c']}/>
      <fog attach="fog" args={['#05070c', 18, 36]}/>
      <StudioLights/>
      <pointLight position={[0, 3, 0]} intensity={8} distance={12} color="#bfdbfe"/>

      <group position={[0.3, 0, 0]}>
        <Slab/>
        {ROOMS.map((r) => <RoomBlock key={r.label} room={r}/>)}
        <NurseStation/>
        {ANCHORS.map(([x, z], i) => <Anchor key={`${x}-${z}`} x={x} z={z} phase={i / ANCHORS.length}/>)}
        <RangingLines/>
        {TAGS.map((tag, i) => <Wristband key={tag.id} tag={tag} index={i} alert={alert}/>)}
        <Exit alert={alert}/>
        <StageFloor y={-0.17} size={36} shadowScale={18} shadowOpacity={0.45}/>

        <Html center position={[-6.7, 1.75, 0]} zIndexRange={[14, 0]}>
          <span className={`scene-tag ${code ? 'scene-tag--alert-soft' : 'scene-tag--ok'}`}>
            {code ? 'CÓDIGO ROSA · PUERTAS CERRADAS' : 'SALIDA ASEGURADA'}
          </span>
        </Html>
        <Html center position={[0, 2.6, -3.9]} zIndexRange={[14, 0]}>
          <div className="scene-hud">
            <div><b style={{ color: PINK }}>{TAGS.length}</b><span>bebés</span></div>
            <div><b style={{ color: CYAN }}>{ANCHORS.length}</b><span>anclas</span></div>
            <div><b className="scene-hud__state" style={{ color: code ? ALERT : OK }}>{code ? 'ALERTA' : 'SEGURO'}</b><span>estado</span></div>
          </div>
        </Html>
      </group>

      <SmoothControls target={[0, 0.4, 0]} minDistance={9} maxDistance={22} minPolarAngle={0.35} maxPolarAngle={Math.PI / 2.35} autoRotateSpeed={0.28}/>
    </>
  )
}
