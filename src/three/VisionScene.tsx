import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { SmoothControls, StageFloor, StudioLights, clamp01, damp } from './comun'

/**
 * Conteo de pasajeros por cámara.
 * La unidad va como corte de sección —paredes bajas y techo insinuado— para que se vea
 * lo que importa: las detecciones, la línea de conteo y hacia dónde va cada quien.
 * El camión rueda: el asfalto corre debajo, las llantas giran y las agarraderas se mecen.
 */

const GREEN = '#4ade80'
const AMBER = '#fbbf24'
const CYAN = '#4cc9f0'

const START = -4.4
const END = 4.4
const ROAD_Y = -0.75

type Walker = { id: string; dir: 1 | -1; speed: number; offset: number; lane: number; conf: number; shirt: string; pants: string; skin: string; height: number }

const WALKERS: Walker[] = [
  { id: 'id_07', dir: 1, speed: 0.075, offset: 0.0, lane: -0.28, conf: 0.94, shirt: '#3b6e9c', pants: '#1f2937', skin: '#c99a76', height: 1 },
  { id: 'id_08', dir: 1, speed: 0.062, offset: 0.48, lane: 0.3, conf: 0.89, shirt: '#8b5cf6', pants: '#334155', skin: '#a8785a', height: 0.94 },
  { id: 'id_09', dir: -1, speed: 0.058, offset: 0.74, lane: -0.05, conf: 0.92, shirt: '#d97706', pants: '#1e293b', skin: '#e0b48f', height: 1.05 },
  { id: 'id_10', dir: 1, speed: 0.05, offset: 0.22, lane: 0.1, conf: 0.86, shirt: '#0f766e', pants: '#3f3f46', skin: '#8d5f45', height: 0.9 },
]

/** Velocidad del camión, compartida: cambia despacio entre crucero y casi parado. */
function busSpeedAt(t: number) {
  return 0.55 + 0.45 * Math.sin(t * 0.12) * Math.sin(t * 0.05 + 1)
}

/* ----------------------------------------------------------------- camino */

function Road({ clock }: { clock: React.RefObject<number> }) {
  const dashes = useRef<THREE.Group>(null)
  const travelled = useRef(0)
  const N = 14
  const GAP = 3

  useFrame((_, dt) => {
    travelled.current += busSpeedAt(clock.current ?? 0) * 4.2 * Math.min(dt, 0.05)
    if (!dashes.current) return
    dashes.current.children.forEach((c, i) => {
      // las rayas pasan de frente hacia atrás y se reciclan sin brinco
      const z = ((i * GAP - travelled.current) % (N * GAP) + N * GAP) % (N * GAP) - (N * GAP) / 2
      c.position.z = z
    })
  })

  return (
    <group position={[0, ROAD_Y, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <planeGeometry args={[9, 42]}/>
        <meshStandardMaterial color="#0c1119" roughness={0.95}/>
      </mesh>
      <group ref={dashes}>
        {Array.from({ length: N }).map((_, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-2.9, 0.006, 0]}>
            <planeGeometry args={[0.14, 1.4]}/>
            <meshBasicMaterial color="#c9a227" transparent opacity={0.55}/>
          </mesh>
        ))}
      </group>
      {[-4.3, 4.3].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.006, 0]}>
          <planeGeometry args={[0.08, 42]}/>
          <meshBasicMaterial color="#64748b" transparent opacity={0.35}/>
        </mesh>
      ))}
    </group>
  )
}

/* ----------------------------------------------------------------- camión */

function Wheels({ clock }: { clock: React.RefObject<number> }) {
  const refs = useRef<THREE.Group[]>([])
  useFrame((_, dt) => {
    const w = (busSpeedAt(clock.current ?? 0) * 4.2 * Math.min(dt, 0.05)) / 0.5
    refs.current.forEach((g) => { if (g) g.rotation.x += w })
  })
  return (
    <>
      {[-1.72, 1.72].map((x, a) => [-3.5, 3.6].map((z, k) => (
        <group key={`${x}${z}`} position={[x, -0.25, z]} rotation={[0, 0, Math.PI / 2]}>
          <group ref={(g) => { if (g) refs.current[a * 2 + k] = g }}>
            <mesh>
              <cylinderGeometry args={[0.5, 0.5, 0.36, 28]}/>
              <meshStandardMaterial color="#0b0d10" roughness={0.9}/>
            </mesh>
            <mesh position={[0, x > 0 ? 0.185 : -0.185, 0]}>
              <cylinderGeometry args={[0.28, 0.28, 0.02, 20]}/>
              <meshStandardMaterial color="#9aa3b2" metalness={0.85} roughness={0.25}/>
            </mesh>
            {Array.from({ length: 5 }).map((_, i) => (
              <mesh key={i} position={[0, x > 0 ? 0.19 : -0.19, 0]} rotation={[0, (i / 5) * Math.PI * 2 + k, 0]}>
                <boxGeometry args={[0.05, 0.02, 0.44]}/>
                <meshStandardMaterial color="#5b6675" metalness={0.8} roughness={0.3}/>
              </mesh>
            ))}
          </group>
        </group>
      )))}
    </>
  )
}

function Straps({ clock }: { clock: React.RefObject<number> }) {
  const refs = useRef<THREE.Group[]>([])
  const sway = useRef(0)
  useFrame((_, dt) => {
    const t = clock.current ?? 0
    // se mecen con los cambios de velocidad del camión, con inercia
    const accel = busSpeedAt(t + 0.3) - busSpeedAt(t)
    sway.current = damp(sway.current, accel * 6, 2, dt)
    refs.current.forEach((g, i) => {
      if (g) g.rotation.x = sway.current + Math.sin(t * 1.3 + i * 0.7) * 0.035
    })
  })
  return (
    <>
      {[-0.78, 0.78].map((x, a) =>
        Array.from({ length: 7 }).map((_, i) => (
          <group key={`${x}-${i}`} position={[x, 2.2, -3.6 + i * 1.2]} ref={(g) => { if (g) refs.current[a * 7 + i] = g }}>
            <mesh position={[0, -0.16, 0]}>
              <boxGeometry args={[0.03, 0.3, 0.05]}/>
              <meshStandardMaterial color="#334155"/>
            </mesh>
            <mesh position={[0, -0.38, 0]}>
              <torusGeometry args={[0.08, 0.018, 8, 20]}/>
              <meshStandardMaterial color="#e2e8f0" roughness={0.4}/>
            </mesh>
          </group>
        )),
      )}
    </>
  )
}

function Bus({ clock }: { clock: React.RefObject<number> }) {
  const body = useRef<THREE.Group>(null)
  const seats = useMemo(() => {
    const out: { x: number; z: number }[] = []
    for (let i = 0; i < 6; i++) {
      if (i === 3) continue // hueco de la puerta de en medio
      out.push({ x: -1.3, z: -3.6 + i * 1.3 })
      out.push({ x: 1.3, z: -3.6 + i * 1.3 })
    }
    return out
  }, [])
  const frame = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(3.6, 2.5, 11)), [])
  const ribs = useMemo(() => {
    const curve = new THREE.EllipseCurve(0, 0, 1.8, 0.35, 0, Math.PI, false, 0)
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24).map((p) => new THREE.Vector3(p.x, p.y, 0)))
    const mat = new THREE.LineBasicMaterial({ color: '#3f5f80', transparent: true, opacity: 0.35 })
    return Array.from({ length: 9 }, (_, i) => {
      const line = new THREE.Line(geo, mat)
      line.position.set(0, 2.5, -5.5 + i * 1.375)
      return line
    })
  }, [])

  useFrame(() => {
    const t = clock.current ?? 0
    // suspensión: oscilación pequeña, más marcada cuando va rápido
    if (body.current) {
      const v = busSpeedAt(t)
      body.current.position.y = Math.sin(t * 3.1) * 0.012 * v + Math.sin(t * 7.3) * 0.004 * v
      body.current.rotation.z = Math.sin(t * 1.7) * 0.006 * v
    }
  })

  return (
    <group>
      <Wheels clock={clock}/>
      {/* chasis */}
      <mesh position={[0, -0.18, 0]}>
        <boxGeometry args={[3.3, 0.3, 10.6]}/>
        <meshStandardMaterial color="#10161f" roughness={0.8}/>
      </mesh>
      <group ref={body}>
        {/* piso antiderrapante con pasillo */}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.6, 11]}/>
          <meshStandardMaterial color="#1b2633" roughness={0.9}/>
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
          <planeGeometry args={[1.45, 11]}/>
          <meshStandardMaterial color="#283c52" roughness={0.85}/>
        </mesh>
        {Array.from({ length: 22 }).map((_, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.009, -5.2 + i * 0.5]}>
            <planeGeometry args={[1.3, 0.03]}/>
            <meshBasicMaterial color="#3a5470" transparent opacity={0.6}/>
          </mesh>
        ))}

        {/* aristas de la carrocería y costillas del techo */}
        <lineSegments geometry={frame} position={[0, 1.25, 0]}>
          <lineBasicMaterial color="#3f5f80" transparent opacity={0.5}/>
        </lineSegments>
        {ribs.map((line, i) => <primitive key={i} object={line}/>)}

        {/* faldones laterales hasta la línea de ventanas */}
        {[-1.79, 1.79].map((x) => (
          <group key={x}>
            <mesh position={[x, 0.55, 0]}>
              <boxGeometry args={[0.04, 1.1, 11]}/>
              <meshStandardMaterial color="#20344a" transparent opacity={0.5} roughness={0.6} metalness={0.2}/>
            </mesh>
            <mesh position={[x, 1.12, 0]}>
              <boxGeometry args={[0.08, 0.05, 11]}/>
              <meshStandardMaterial color="#facc15" emissive="#a16207" emissiveIntensity={0.4} roughness={0.5}/>
            </mesh>
          </group>
        ))}

        {/* ventanas con postes */}
        {Array.from({ length: 7 }).map((_, i) =>
          [-1.79, 1.79].map((x) => (
            <group key={`${i}-${x}`} position={[x, 1.75, -4.6 + i * 1.53]}>
              <mesh rotation={[0, Math.PI / 2, 0]}>
                <planeGeometry args={[1.32, 1.0]}/>
                <meshPhysicalMaterial color="#5d8fb8" transparent opacity={0.16} side={THREE.DoubleSide} roughness={0.05} metalness={0.1} clearcoat={1} depthWrite={false}/>
              </mesh>
              <mesh position={[0, 0, 0.71]}>
                <boxGeometry args={[0.06, 1.1, 0.08]}/>
                <meshStandardMaterial color="#2a3a4d" metalness={0.4} roughness={0.5}/>
              </mesh>
            </group>
          )),
        )}

        {/* asientos con cojín y respaldo redondeados */}
        {seats.map((s) => (
          <group key={`${s.x}-${s.z}`} position={[s.x, 0, s.z]}>
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 0.4, 10]}/>
              <meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.35}/>
            </mesh>
            <RoundedBox args={[0.74, 0.14, 0.7]} radius={0.05} smoothness={3} position={[0, 0.44, 0]}>
              <meshStandardMaterial color="#2f4c6e" roughness={0.75}/>
            </RoundedBox>
            <RoundedBox args={[0.74, 0.72, 0.12]} radius={0.05} smoothness={3} position={[0, 0.84, -0.32]}>
              <meshStandardMaterial color="#365a82" roughness={0.75}/>
            </RoundedBox>
            <mesh position={[s.x < 0 ? 0.33 : -0.33, 1.22, -0.32]} rotation={[0, 0, Math.PI / 2]}>
              <torusGeometry args={[0.06, 0.015, 8, 16, Math.PI]}/>
              <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.3}/>
            </mesh>
          </group>
        ))}

        {/* tubos verticales y barandales del techo */}
        {[-0.78, 0.78].map((x) => (
          <group key={x}>
            {[-2.9, 0.65, 3.9].map((z) => (
              <mesh key={z} position={[x, 1.2, z]}>
                <cylinderGeometry args={[0.03, 0.03, 2.4, 12]}/>
                <meshStandardMaterial color="#facc15" metalness={0.3} roughness={0.4}/>
              </mesh>
            ))}
            <mesh position={[x, 2.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 10.2, 10]}/>
              <meshStandardMaterial color="#a3b3c6" metalness={0.7} roughness={0.3}/>
            </mesh>
          </group>
        ))}
        <Straps clock={clock}/>

        {/* tablero del conductor al frente */}
        <RoundedBox args={[1.4, 0.9, 0.6]} radius={0.08} position={[-0.9, 0.45, 5.05]}>
          <meshStandardMaterial color="#1c2733" roughness={0.6}/>
        </RoundedBox>
        <mesh position={[-0.9, 1.0, 4.85]} rotation={[-0.9, 0, 0]}>
          <torusGeometry args={[0.22, 0.03, 10, 28]}/>
          <meshStandardMaterial color="#0f1720" roughness={0.6}/>
        </mesh>
      </group>
    </group>
  )
}

/* ----------------------------------------------------------------- cámara y línea */

/** La cámara del sistema: domo, LED de grabación y un barrido que recorre su campo de visión. */
function CameraRig() {
  const led = useRef<THREE.MeshStandardMaterial>(null)
  const sweep = useRef<THREE.Mesh>(null)
  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (led.current) led.current.emissiveIntensity = 0.6 + (0.5 + 0.5 * Math.sin(t * 2.4)) * 2.4
    if (sweep.current) {
      const u = (t * 0.22) % 1
      sweep.current.position.z = 0.4 + u * 8.6
      sweep.current.scale.set(0.35 + u * 1.25, 1, 1)
      ;(sweep.current.material as THREE.MeshBasicMaterial).opacity = 0.18 * Math.sin(u * Math.PI)
    }
  })
  return (
    <group position={[0, 2.38, -5.2]}>
      <mesh>
        <cylinderGeometry args={[0.24, 0.26, 0.06, 28]}/>
        <meshStandardMaterial color="#e2e8f0" roughness={0.5}/>
      </mesh>
      <mesh position={[0, -0.03, 0]}>
        <sphereGeometry args={[0.2, 28, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]}/>
        <meshPhysicalMaterial color="#0b1118" transparent opacity={0.85} roughness={0.05} clearcoat={1}/>
      </mesh>
      <mesh position={[0, -0.13, 0.08]}>
        <sphereGeometry args={[0.06, 16, 16]}/>
        <meshStandardMaterial color="#0b1118" emissive={CYAN} emissiveIntensity={0.8} metalness={0.4} roughness={0.15}/>
      </mesh>
      <mesh position={[0.15, -0.04, 0.12]}>
        <sphereGeometry args={[0.018, 10, 10]}/>
        <meshStandardMaterial ref={led} color="#000" emissive="#ef4444" toneMapped={false}/>
      </mesh>
      {/* cono de visión en dos capas para que el borde se sienta difuso */}
      {[1, 0.7].map((k, i) => (
        <mesh key={k} position={[0, -1.15, 4.4]} rotation={[-Math.PI / 2 + 0.24, 0, 0]}>
          <coneGeometry args={[1.75 * k, 8.8, 4, 1, true]}/>
          <meshBasicMaterial color={CYAN} transparent opacity={i ? 0.05 : 0.03} side={THREE.DoubleSide} depthWrite={false}/>
        </mesh>
      ))}
      <mesh ref={sweep} position={[0, -1.4, 1]} rotation={[-Math.PI / 2 + 0.24, 0, 0]}>
        <planeGeometry args={[2.4, 0.04]}/>
        <meshBasicMaterial color={CYAN} transparent opacity={0.1} depthWrite={false}/>
      </mesh>
      <Html center position={[0, 0.4, 0]} zIndexRange={[12, 0]}>
        <span className="scene-tag scene-tag--cyan">cam · 19 fps</span>
      </Html>
    </group>
  )
}

function CountLine({ flash }: { flash: React.RefObject<{ v: number; dir: 1 | -1 }> }) {
  const bar = useRef<THREE.MeshBasicMaterial>(null)
  const ripple = useRef<THREE.Mesh>(null)
  const base = useMemo(() => new THREE.Color(AMBER), [])
  const hot = useMemo(() => new THREE.Color(), [])

  useFrame((state, dt) => {
    const f = flash.current
    if (!f) return
    f.v = damp(f.v, 0, 2.2, dt)
    const breathe = 0.45 + 0.15 * Math.sin(state.clock.elapsedTime * 1.6)
    if (bar.current) {
      hot.set(f.dir === 1 ? GREEN : AMBER)
      bar.current.color.copy(base).lerp(hot, f.v)
      bar.current.opacity = breathe + f.v * 0.5
    }
    if (ripple.current) {
      ripple.current.scale.set(1 + (1 - f.v) * 0.2, 1, 1 + (1 - f.v) * 10)
      ;(ripple.current.material as THREE.MeshBasicMaterial).opacity = f.v * 0.35
      ;(ripple.current.material as THREE.MeshBasicMaterial).color.copy(hot)
    }
  })
  return (
    <group position={[0, 0.03, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.5, 0.08]}/>
        <meshBasicMaterial ref={bar} color={AMBER} transparent opacity={0.5} toneMapped={false}/>
      </mesh>
      <mesh ref={ripple} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <planeGeometry args={[3.5, 0.08]}/>
        <meshBasicMaterial color={AMBER} transparent opacity={0} depthWrite={false}/>
      </mesh>
      {/* puerta de en medio: aquí se sube y se baja */}
      <mesh position={[1.82, 1.05, 0]}>
        <boxGeometry args={[0.03, 2.1, 1.05]}/>
        <meshPhysicalMaterial color="#7fb3d5" transparent opacity={0.18} roughness={0.05} clearcoat={1} depthWrite={false}/>
      </mesh>
      <Html center position={[2.4, 0.25, 0]} zIndexRange={[11, 0]}>
        <span className="scene-tag scene-tag--amber">línea de conteo</span>
      </Html>
    </group>
  )
}

/* ----------------------------------------------------------------- pasajeros */

/** Caja de detección con esquinas, como en el video procesado. */
function bracketGeometry(w: number, h: number, d: number) {
  const x = w / 2, y = h / 2, z = d / 2, k = 0.18
  const pts: number[] = []
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = sx * x, cy = sy * y, cz = sz * z
    pts.push(cx, cy, cz, cx - sx * w * k, cy, cz)
    pts.push(cx, cy, cz, cx, cy - sy * h * k, cz)
    pts.push(cx, cy, cz, cx, cy, cz - sz * d * k)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  return g
}

const TRAIL = 46

function Person({ walker, onCross }: { walker: Walker; onCross: (dir: 1 | -1) => void }) {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const legL = useRef<THREE.Group>(null)
  const legR = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const box = useRef<THREE.Group>(null)
  const boxMat = useRef<THREE.LineBasicMaterial>(null)
  const label = useRef<HTMLSpanElement>(null)
  const side = useRef<number>(walker.dir === 1 ? -1 : 1)
  const boxPos = useRef(new THREE.Vector3())
  const conf = useRef(walker.conf)
  const confTarget = useRef(walker.conf)
  const lastConf = useRef(0)

  const brackets = useMemo(() => bracketGeometry(0.72, 1.78 * walker.height, 0.62), [walker.height])
  const trail = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(TRAIL * 3), 3))
    const colors = new Float32Array(TRAIL * 3)
    const c = new THREE.Color(walker.dir === 1 ? GREEN : AMBER)
    for (let i = 0; i < TRAIL; i++) {
      const k = i / (TRAIL - 1)
      colors.set([c.r * k, c.g * k, c.b * k], i * 3)
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    return g
  }, [walker.dir])
  const trailObj = useMemo(
    () => new THREE.Line(trail, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, toneMapped: false })),
    [trail],
  )
  const history = useRef<number[]>([])

  useFrame((state, dt) => {
    const time = state.clock.elapsedTime
    const u = (time * walker.speed + walker.offset) % 1
    const z = walker.dir === 1 ? START + u * (END - START) : END - u * (END - START)
    // entra y sale con desvanecido: nadie aparece de golpe
    const fade = clamp01(u / 0.08) * clamp01((1 - u) / 0.08)
    const sway = Math.sin(time * 0.9 + walker.offset * 9) * 0.06

    if (root.current) {
      root.current.position.set(walker.lane + sway, 0, z)
      root.current.rotation.y = walker.dir === 1 ? 0 : Math.PI
      root.current.scale.setScalar(0.92 + fade * 0.08)
    }
    // ciclo de caminado: piernas y brazos opuestos, rebote del torso dos veces por paso
    const phase = time * 6.2 * (walker.speed / 0.065) + walker.offset * 10
    const swing = Math.sin(phase) * 0.5
    if (legL.current) legL.current.rotation.x = swing
    if (legR.current) legR.current.rotation.x = -swing
    if (armL.current) armL.current.rotation.x = -swing * 0.75
    if (armR.current) armR.current.rotation.x = swing * 0.75
    if (body.current) body.current.position.y = Math.abs(Math.cos(phase)) * 0.04

    // la caja de detección persigue al cuerpo con un poco de retraso, como un tracker real
    if (box.current) {
      const tx = walker.lane + sway
      // al reciclarse (de un extremo al otro) la caja no debe cruzar volando el camión
      if (boxPos.current.lengthSq() === 0 || Math.abs(boxPos.current.z - z) > 2) boxPos.current.set(tx, 0, z)
      boxPos.current.x = damp(boxPos.current.x, tx, 9, dt)
      boxPos.current.y = 0.9 * walker.height
      boxPos.current.z = damp(boxPos.current.z, z, 9, dt)
      box.current.position.copy(boxPos.current)
      const breathe = 1 + Math.sin(time * 3 + walker.offset * 5) * 0.015
      box.current.scale.setScalar(breathe)
    }
    if (boxMat.current) boxMat.current.opacity = fade * 0.95

    // confianza que varía poco y se acomoda suave
    if (time - lastConf.current > 0.6) {
      lastConf.current = time
      confTarget.current = Math.min(0.99, Math.max(0.8, walker.conf + (Math.random() - 0.5) * 0.06))
    }
    conf.current = damp(conf.current, confTarget.current, 3, dt)
    if (label.current) {
      label.current.textContent = `${walker.id} · person ${conf.current.toFixed(2)}`
      label.current.style.opacity = String(fade)
    }

    // rastro en el piso: posiciones recientes, de tenue a brillante
    const h = history.current
    if (u < 0.01) h.length = 0
    h.push(walker.lane + sway, 0.035, z)
    if (h.length > TRAIL * 3) h.splice(0, 3)
    const pos = trail.getAttribute('position') as THREE.BufferAttribute
    const n = h.length / 3
    for (let i = 0; i < TRAIL; i++) {
      const src = Math.max(0, i - (TRAIL - n))
      pos.setXYZ(i, h[src * 3] ?? 0, h[src * 3 + 1] ?? 0, h[src * 3 + 2] ?? 0)
    }
    pos.needsUpdate = true
    ;(trailObj.material as THREE.LineBasicMaterial).opacity = fade * 0.9

    const nowSide = Math.sign(z) || 1
    if (nowSide !== side.current) {
      side.current = nowSide
      if ((walker.dir === 1 && nowSide > 0) || (walker.dir === -1 && nowSide < 0)) onCross(walker.dir)
    }
  })

  const tone = walker.dir === 1 ? GREEN : AMBER
  const s = walker.height

  return (
    <>
      <primitive object={trailObj}/>
      <group ref={root}>
        <group scale={[s, s, s]}>
          <group ref={body}>
            {/* piernas */}
            {[[-0.1, legL], [0.1, legR]].map(([x, ref]) => (
              <group key={x as number} ref={ref as React.RefObject<THREE.Group>} position={[x as number, 0.82, 0]}>
                <mesh position={[0, -0.38, 0]}>
                  <capsuleGeometry args={[0.075, 0.6, 4, 10]}/>
                  <meshStandardMaterial color={walker.pants} roughness={0.8}/>
                </mesh>
                <mesh position={[0, -0.8, 0.05]}>
                  <boxGeometry args={[0.13, 0.07, 0.24]}/>
                  <meshStandardMaterial color="#111827" roughness={0.6}/>
                </mesh>
              </group>
            ))}
            {/* torso */}
            <mesh position={[0, 1.13, 0]}>
              <capsuleGeometry args={[0.19, 0.4, 6, 14]}/>
              <meshStandardMaterial color={walker.shirt} roughness={0.7}/>
            </mesh>
            {/* brazos */}
            {[[-0.27, armL], [0.27, armR]].map(([x, ref]) => (
              <group key={x as number} ref={ref as React.RefObject<THREE.Group>} position={[x as number, 1.36, 0]}>
                <mesh position={[0, -0.27, 0]}>
                  <capsuleGeometry args={[0.055, 0.42, 4, 10]}/>
                  <meshStandardMaterial color={walker.shirt} roughness={0.7}/>
                </mesh>
                <mesh position={[0, -0.55, 0]}>
                  <sphereGeometry args={[0.055, 10, 10]}/>
                  <meshStandardMaterial color={walker.skin} roughness={0.6}/>
                </mesh>
              </group>
            ))}
            {/* cabeza y pelo */}
            <mesh position={[0, 1.54, 0]}>
              <sphereGeometry args={[0.14, 20, 20]}/>
              <meshStandardMaterial color={walker.skin} roughness={0.6}/>
            </mesh>
            <mesh position={[0, 1.6, -0.02]}>
              <sphereGeometry args={[0.145, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]}/>
              <meshStandardMaterial color="#1f1611" roughness={0.9}/>
            </mesh>
          </group>
        </group>
      </group>
      <group ref={box}>
        <lineSegments geometry={brackets}>
          <lineBasicMaterial ref={boxMat} color={tone} transparent opacity={0.95} toneMapped={false}/>
        </lineSegments>
        <Html center position={[0, 0.95 * s + 0.2, 0]} zIndexRange={[13, 0]}>
          <span ref={label} className={`scene-tag ${walker.dir === 1 ? 'scene-tag--ok' : 'scene-tag--amber'}`}>person</span>
        </Html>
      </group>
    </>
  )
}

/* ----------------------------------------------------------------- escena */

export function VisionScene() {
  const [count, setCount] = useState({ up: 12, down: 7 })
  const flash = useRef<{ v: number; dir: 1 | -1 }>({ v: 0, dir: 1 })
  const clock = useRef(0)

  useFrame((_, dt) => {
    clock.current += Math.min(dt, 1 / 20)
  })

  const onCross = (dir: 1 | -1) => {
    flash.current.v = 1
    flash.current.dir = dir
    setCount((c) => (dir === 1 ? { ...c, up: c.up + 1 } : { ...c, down: c.down + 1 }))
  }

  const aboard = count.up - count.down

  return (
    <>
      <color attach="background" args={['#05070c']}/>
      <fog attach="fog" args={['#05070c', 17, 36]}/>
      <StudioLights/>
      <pointLight position={[0, 2.1, 2]} intensity={10} distance={10} color="#bfdbfe"/>
      <pointLight position={[0, 2.1, -3]} intensity={6} distance={8} color="#93c5fd"/>

      <group rotation={[0, -0.42, 0]} position={[0, -0.6, 0]}>
        <Road clock={clock}/>
        <Bus clock={clock}/>
        <CameraRig/>
        <CountLine flash={flash}/>
        {WALKERS.map((w) => <Person key={w.id} walker={w} onCross={onCross}/>)}
        <StageFloor y={ROAD_Y - 0.01} size={34} shadowScale={14} shadowOpacity={0.6}/>

        <Html center position={[0, 3.45, 0]} zIndexRange={[14, 0]}>
          <div className="scene-hud">
            <div><b key={`u${count.up}`} className="scene-hud__tick" style={{ color: GREEN }}>{count.up}</b><span>suben</span></div>
            <div><b key={`d${count.down}`} className="scene-hud__tick" style={{ color: AMBER }}>{count.down}</b><span>bajan</span></div>
            <div><b key={`a${aboard}`} className="scene-hud__tick" style={{ color: CYAN }}>{aboard}</b><span>a bordo</span></div>
          </div>
        </Html>
      </group>

      <SmoothControls target={[0, 0.4, 0]} minDistance={8} maxDistance={20} minPolarAngle={0.4} maxPolarAngle={Math.PI / 2.3} autoRotateSpeed={0.22}/>
    </>
  )
}
