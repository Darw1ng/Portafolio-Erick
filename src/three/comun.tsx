import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'

/** Piezas compartidas por las escenas del laboratorio: movimiento suave y el mismo piso. */

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
export const easeOutBack = (x: number) => {
  const c1 = 1.3
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}

/**
 * Amortiguado exponencial independiente de los fps: a 30 o a 144 fps se ve igual.
 * `lambda` alto = alcanza más rápido.
 */
export const damp = (current: number, target: number, lambda: number, dt: number) =>
  THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * Math.min(dt, 0.1)))

export function dampColor(c: THREE.Color, target: THREE.Color, lambda: number, dt: number) {
  c.lerp(target, 1 - Math.exp(-lambda * Math.min(dt, 0.1)))
}

/** Reloj propio que no da brincos cuando la pestaña vuelve de segundo plano. */
export function useSmoothClock() {
  const t = useRef(0)
  useFrame((_, dt) => {
    t.current += Math.min(dt, 1 / 20)
  })
  return t
}

/**
 * Cámara: entra acercándose con suavidad y luego queda en manos del usuario,
 * con inercia al soltar y giro automático que se detiene mientras se arrastra.
 */
export function SmoothControls({
  target = [0, 0, 0],
  minDistance,
  maxDistance,
  minPolarAngle = 0.3,
  maxPolarAngle = Math.PI / 2.2,
  autoRotateSpeed = 0.3,
}: {
  target?: [number, number, number]
  minDistance: number
  maxDistance: number
  minPolarAngle?: number
  maxPolarAngle?: number
  autoRotateSpeed?: number
}) {
  const controls = useRef<OrbitControlsImpl>(null)
  const camera = useThree((s) => s.camera)
  // en pantallas angostas la escena se ve desde un poco más lejos para que quepa a lo ancho
  const fit = useThree((s) => (s.size.width < 600 ? 1.3 : 1))
  const intro = useRef({ ready: false, done: false, t: 0, from: 0, to: 0 })
  const resume = useRef(0)

  useFrame((_, dt) => {
    const c = controls.current
    if (!c) return
    const i = intro.current
    // se arma en el primer cuadro: antes de eso la cámara todavía puede estar en el origen
    if (!i.ready) {
      i.ready = true
      const offset = camera.position.clone().sub(c.target)
      const dist = offset.length()
      if (dist < 0.5) {
        i.done = true
      } else {
        i.to = THREE.MathUtils.clamp(dist * fit, minDistance, maxDistance * fit)
        i.from = Math.min(i.to * 1.45, maxDistance * fit)
        camera.position.copy(c.target).add(offset.setLength(i.from))
      }
    }
    if (!i.done) {
      i.t = Math.min(1, i.t + dt / 2.4)
      const d = THREE.MathUtils.lerp(i.from, i.to, easeInOutCubic(i.t))
      const off = camera.position.clone().sub(c.target).setLength(d)
      camera.position.copy(c.target).add(off)
      if (i.t >= 1) i.done = true
    }
    // el giro automático regresa poco a poco después de que el usuario suelta
    resume.current = damp(resume.current, 1, 0.6, dt)
    c.autoRotateSpeed = autoRotateSpeed * resume.current
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      autoRotate
      autoRotateSpeed={autoRotateSpeed}
      enableDamping
      dampingFactor={0.06}
      rotateSpeed={0.55}
      zoomSpeed={0.6}
      enablePan={false}
      minDistance={minDistance}
      maxDistance={maxDistance * fit}
      minPolarAngle={minPolarAngle}
      maxPolarAngle={maxPolarAngle}
      target={target}
      onStart={() => {
        intro.current.done = true
        resume.current = 0
      }}
    />
  )
}

/** Piso oscuro con retícula que se desvanece hacia los bordes y sombra de contacto. */
export function StageFloor({
  size = 30,
  y = 0,
  color = '#070b12',
  grid = '#13202f',
  shadowScale = 16,
  shadowOpacity = 0.55,
}: {
  size?: number
  y?: number
  color?: string
  grid?: string
  shadowScale?: number
  shadowOpacity?: number
}) {
  const material = useRef(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uColor: { value: new THREE.Color(grid) }, uBase: { value: new THREE.Color(color) } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vPos;
        void main() {
          vUv = uv;
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform vec3 uBase;
        varying vec2 vUv;
        varying vec3 vPos;
        float line(float coord, float width) {
          float d = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
          return 1.0 - min(d / width, 1.0);
        }
        void main() {
          float r = length(vUv - 0.5) * 2.0;
          float fade = smoothstep(1.0, 0.25, r);
          float fine = max(line(vPos.x * 2.0, 1.0), line(vPos.y * 2.0, 1.0)) * 0.35;
          float bold = max(line(vPos.x * 0.5, 1.2), line(vPos.y * 0.5, 1.2));
          vec3 col = mix(uBase, uColor, max(fine, bold));
          gl_FragColor = vec4(col, fade * 0.96);
        }`,
    }),
  ).current

  return (
    <group position={[0, y, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={material} renderOrder={-1}>
        <planeGeometry args={[size, size, 1, 1]}/>
      </mesh>
      <ContactShadows position={[0, 0.005, 0]} scale={shadowScale} blur={2.4} far={6} resolution={512} opacity={shadowOpacity} color="#000000" frames={Infinity}/>
    </group>
  )
}

/** Luces de estudio comunes: relleno frío desde arriba y contraluz. */
export function StudioLights({ key1 = '#e0f2fe', rim = '#60a5fa' }: { key1?: string; rim?: string }) {
  return (
    <>
      <hemisphereLight args={['#bcd7ff', '#0a0f18', 0.75]}/>
      <directionalLight position={[6, 10, 6]} intensity={1.7} color={key1}/>
      <directionalLight position={[-8, 5, -6]} intensity={0.9} color={rim}/>
    </>
  )
}
