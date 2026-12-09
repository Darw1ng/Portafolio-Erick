import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { useLang, type L } from '../i18n/lang'
import { projects, type SceneId } from '../data/projects'
import { Icon, Reveal } from './primitives'
import { Stage } from '../three/Stage'

const scenes = projects.filter((p) => p.scene)

const CAMERAS: Record<SceneId, [number, number, number]> = {
  wristband: [11, 9, 12],
  vision: [8, 6, 11],
  rig: [9, 4, 10.5],
}

/**
 * Cada escena tiene un color propio que se usa en todo el apartado (pestaña, marco, panel y leyenda),
 * el mismo que domina dentro de la escena: así lo que lees a la derecha coincide con lo que ves.
 */
const LOOK: Record<SceneId, { accent: string; short: L; legend: { color: string; label: L }[] }> = {
  wristband: {
    accent: '#f472b6',
    short: { es: 'PEM · Maternidad', en: 'PEM · Maternity' },
    legend: [
      { color: '#f472b6', label: { es: 'Pulsera del bebé y su estela', en: 'Baby wristband and its trail' } },
      { color: '#4cc9f0', label: { es: 'Anclas BLE, medición y mamá vinculada', en: 'BLE anchors, ranging and linked mother' } },
      { color: '#fb7185', label: { es: 'Código Rosa: cruce de la salida', en: 'Code Pink: exit crossing' } },
    ],
  },
  vision: {
    accent: '#fbbf24',
    short: { es: 'Conteo por cámara', en: 'Camera counting' },
    legend: [
      { color: '#4ade80', label: { es: 'Detección que sube', en: 'Detection boarding' } },
      { color: '#fbbf24', label: { es: 'Detección que baja y línea de conteo', en: 'Detection leaving and count line' } },
      { color: '#4cc9f0', label: { es: 'Cámara a bordo y su campo de visión', en: 'Onboard camera and field of view' } },
    ],
  },
  rig: {
    accent: '#a78bfa',
    short: { es: 'Ensamble y redes', en: 'Build and network' },
    legend: [
      { color: '#a78bfa', label: { es: 'Despiece en orden real de ensamble', en: 'Teardown in real assembly order' } },
      { color: '#4cc9f0', label: { es: 'Encendido: ventiladores y RGB', en: 'Power on: fans and RGB' } },
      { color: '#4ade80', label: { es: 'Switch y tráfico de red', en: 'Switch and network traffic' } },
    ],
  },
}

export function Lab() {
  const { t } = useLang()
  const [current, setCurrent] = useState(scenes[0]?.id ?? '')
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const index = Math.max(0, scenes.findIndex((p) => p.id === current))
  const project = scenes[index]
  if (!project?.scene) return null
  const look = LOOK[project.scene]

  const go = (i: number) => {
    const n = (i + scenes.length) % scenes.length
    setCurrent(scenes[n].id)
    tabs.current[n]?.focus()
  }
  // flechas del teclado entre pestañas, como un tablist de verdad
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(index + 1)
    else if (e.key === 'ArrowLeft') go(index - 1)
  }

  const vars = { '--scene': look.accent, '--tab-i': index, '--tab-n': scenes.length } as CSSProperties

  return (
    <section className="section lab" id="laboratorio" style={vars}>
      <div className="wrap">
        <Reveal>
          <div className="section-head">
            <p className="eyebrow">03 — {t({ es: 'Laboratorio 3D', en: '3D Lab' })}</p>
            <h2 className="section-title">{t({ es: 'Tres escenas, en vivo', en: 'Three scenes, live' })}</h2>
            <p className="section-sub">
              {t({
                es: 'No son videos ni capturas: cada escena corre en tu navegador con three.js. Gíralas, acércalas, déjalas trabajar.',
                en: 'These are not videos or screenshots: every scene runs in your browser with three.js. Rotate them, zoom in, let them work.',
              })}
            </p>
          </div>
        </Reveal>

        <Reveal>
          <div className="lab__tabs" role="tablist" onKeyDown={onKey}>
            <span className="lab__tab-glider" aria-hidden="true"/>
            {scenes.map((s, i) => (
              <button
                key={s.id}
                ref={(el) => { tabs.current[i] = el }}
                role="tab"
                aria-selected={s.id === current}
                tabIndex={s.id === current ? 0 : -1}
                className={`lab__tab ${s.id === current ? 'is-on' : ''}`}
                style={{ '--tab-color': LOOK[s.scene!].accent } as CSSProperties}
                onClick={() => setCurrent(s.id)}
              >
                <span className="lab__tab-num">{String(i + 1).padStart(2, '0')}</span>
                <span className="lab__tab-title">{s.title}</span>
                <span className="lab__tab-short">{t(LOOK[s.scene!].short)}</span>
              </button>
            ))}
          </div>
        </Reveal>

        <Reveal>
          <div className="lab__stage">
            <div className="lab__viewport">
              {/* key: al cambiar de escena se desmonta el canvas anterior (libera la GPU) y el nuevo entra con fundido */}
              <div className="lab__scene" key={project.id}>
                <Stage kind={project.scene} camera={CAMERAS[project.scene]} fov={42}/>
              </div>

              {/* marco tipo HUD: esquinas, rótulo de escena y estado */}
              <div className="lab__hud" aria-hidden="true">
                <i className="lab__corner lab__corner--tl"/>
                <i className="lab__corner lab__corner--tr"/>
                <i className="lab__corner lab__corner--bl"/>
                <i className="lab__corner lab__corner--br"/>
                <span className="lab__hud-label">
                  {t({ es: 'ESCENA', en: 'SCENE' })} {String(index + 1).padStart(2, '0')} / {String(scenes.length).padStart(2, '0')}
                </span>
                <span className="lab__hud-live"><b/>{t({ es: 'EN VIVO · THREE.JS', en: 'LIVE · THREE.JS' })}</span>
              </div>

              <span className="lab__hint">
                <Icon name="rotate" size={12}/> {t({ es: 'ARRASTRA PARA GIRAR · RUEDA PARA ACERCAR', en: 'DRAG TO ORBIT · SCROLL TO ZOOM' })}
              </span>
            </div>

            <div className="lab__panel">
              {/* key: el contenido entra escalonado cada vez que cambia la escena */}
              <div className="lab__panel-body" key={project.id}>
                <div className="lab__panel-top">
                  <span className={`status status--${project.status}`}>{project.status}</span>
                  <div className="lab__nav">
                    <button type="button" onClick={() => go(index - 1)} aria-label={t({ es: 'Escena anterior', en: 'Previous scene' })}>‹</button>
                    <button type="button" onClick={() => go(index + 1)} aria-label={t({ es: 'Escena siguiente', en: 'Next scene' })}>›</button>
                  </div>
                </div>
                <h3>{project.title}</h3>
                <p>{t(project.description)}</p>

                <div className="lab__legend">
                  <span className="lab__legend-title">{t({ es: 'Qué estás viendo', en: 'What you are seeing' })}</span>
                  {look.legend.map((l) => (
                    <span className="lab__legend-item" key={l.color + l.label.es}>
                      <i style={{ background: l.color, boxShadow: `0 0 10px ${l.color}` }}/>
                      {t(l.label)}
                    </span>
                  ))}
                </div>

                {project.highlights && (
                  <ul className="lab__list">
                    {project.highlights.map((h, i) => <li key={i}>{t(h)}</li>)}
                  </ul>
                )}
                <div className="lab__panel-foot">
                  {project.tech.slice(0, 4).map((tech) => <span className="chip" key={tech}>{tech}</span>)}
                  {project.link && (
                    <a className="btn btn--sm" href={project.link} target="_blank" rel="noopener noreferrer">
                      {t({ es: 'Abrir el original', en: 'Open the original' })}
                      <Icon name="external" size={14}/>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
