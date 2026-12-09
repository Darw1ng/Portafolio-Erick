import type { L } from '../i18n/lang'

export type SkillGroup = { title: L; items: { name: string; level: number }[] }

export const skillGroups: SkillGroup[] = [
  {
    title: { es: 'Frontend', en: 'Frontend' },
    items: [
      { name: 'TypeScript', level: 90 },
      { name: 'React', level: 90 },
      { name: 'React Native / Expo', level: 80 },
      { name: 'CSS / Tailwind', level: 85 },
      { name: 'three.js / R3F', level: 75 },
    ],
  },
  {
    title: { es: 'Backend y datos', en: 'Backend & data' },
    items: [
      { name: 'Node.js / Express', level: 85 },
      { name: 'PostgreSQL', level: 85 },
      { name: 'PHP / MySQL', level: 70 },
      { name: 'Django', level: 65 },
      { name: 'Apex / Salesforce', level: 70 },
    ],
  },
  {
    title: { es: 'Infraestructura y oficio', en: 'Infrastructure & craft' },
    items: [
      { name: 'Vercel / Railway / Cloudflare', level: 80 },
      { name: 'CI/CD · GitHub Actions', level: 75 },
      { name: 'Stripe · pagos en vivo', level: 85 },
      { name: 'Redes / Packet Tracer', level: 55 },
      { name: 'Domótica / IoT', level: 55 },
    ],
  },
  {
    title: { es: 'Datos e IA', en: 'Data & AI' },
    items: [
      { name: 'Desarrollo con agentes de IA', level: 90 },
      { name: 'LLMs en producción (Claude, Gemini)', level: 85 },
      { name: 'Python · NumPy', level: 75 },
      { name: 'Modelos estocásticos y pronóstico', level: 70 },
      { name: 'Visión por computadora', level: 70 },
    ],
  },
]

/** Lo que no cabe en una barra pero sí en el oficio. */
export const alsoWorkWith = [
  'Stripe', 'Sequelize', 'Supabase', 'Railway', 'Vercel', 'Backblaze B2',
  'Flutter', 'Turborepo', 'Vitest / Jest', 'APIs REST', 'LLMs', 'Claude API', 'Gemini',
  'Whisper', 'ONNX Runtime', 'Cloudflare Workers', 'Remotion', 'Unity',
  'Luau / Roblox', 'Expo', 'Docker', 'Git / GitHub',
]

export type Capability = { icon: string; title: L; body: L }

export const capabilities: Capability[] = [
  {
    icon: 'stack',
    title: { es: 'Producto de punta a punta', en: 'End-to-end product' },
    body: {
      es: 'Interfaz, API, esquema de datos, migraciones e infraestructura. Llevo productos hasta producción con usuarios y pagos reales, no hasta la demo.',
      en: 'Interface, API, data schema, migrations and infrastructure. I take products to production with real users and real payments, not to the demo.',
    },
  },
  {
    icon: 'cube',
    title: { es: '3D y simulación', en: '3D & simulation' },
    body: {
      es: 'Gemelos digitales navegables con three.js y React Three Fiber: un piso de hospital con rastreo BLE, un visor anatómico clínico, escenas de hardware.',
      en: 'Navigable digital twins with three.js and React Three Fiber: a hospital floor with BLE tracking, a clinical anatomy viewer, hardware scenes.',
    },
  },
  {
    icon: 'spark',
    title: { es: 'Desarrollo con IA', en: 'Building with AI' },
    body: {
      es: 'IA dentro del producto: Kiura acompaña pacientes con Gemini y reglas clínicas que no esperan al modelo; ELKON Express entiende fotos, notas de voz y texto libre con Whisper y Claude. Y en la forma de construir: agentes de código todos los días, siempre con pruebas automáticas y revisión detrás.',
      en: 'AI inside the product: Kiura follows up with patients using Gemini plus clinical rules that never wait on the model; ELKON Express understands photos, voice notes and free text with Whisper and Claude. And in how I build: coding agents every day, always backed by automated tests and review.',
    },
  },
  {
    icon: 'chart',
    title: { es: 'Ciencia de datos', en: 'Data science' },
    body: {
      es: 'Maestría en curso y modelos que ya se usan: un predictor estocástico de lluvia con asimilación EnKF, pronóstico de demanda por día de la semana y quincena, y planos de hospital que se trazan solos por procesamiento de imagen.',
      en: 'An MSc in progress and models already in use: a stochastic rain predictor with EnKF assimilation, demand forecasting by weekday and payday, and hospital floor plans traced automatically through image processing.',
    },
  },
  {
    icon: 'eye',
    title: { es: 'Visión por computadora', en: 'Computer vision' },
    body: {
      es: 'Detección y seguimiento de personas en video a 19 fps sobre un solo núcleo, pensado para ir a bordo de un camión sin guardar nada biométrico.',
      en: 'People detection and tracking on video at 19 fps on a single core, built to ride on board a bus without storing anything biometric.',
    },
  },
  {
    icon: 'chip',
    title: { es: 'Hardware, redes y domótica', en: 'Hardware, networking & home automation' },
    body: {
      es: 'Ensamble y diagnóstico de equipo, cableado y configuración de red (Cisco Packet Tracer) y automatización doméstica. Nivel medio, con manos.',
      en: 'Assembling and troubleshooting machines, cabling and network configuration (Cisco Packet Tracer) and home automation. Intermediate, hands-on.',
    },
  },
]
