import { useMemo, useState } from 'react'
import { useLang } from '../i18n/lang'
import { categories, orgFilters, orgs, projects, type Category, type Project } from '../data/projects'
import { Icon, Reveal, useModalBehavior } from './primitives'

const CAT_TONE: Record<Category, string> = {
  producto: '#4cc9f0',
  salud: '#34d399',
  rastreo: '#f472b6',
  ia: '#a78bfa',
  web: '#fbbf24',
  hardware: '#fb923c',
}

/** Placa con el logo de la empresa dueña del proyecto (o el nombre del evento). */
function OrgPlate({ project, size = 'sm' }: { project: Project; size?: 'sm' | 'lg' }) {
  const org = orgs[project.org]
  const label = project.orgLabel ?? org.name
  return (
    <span className={`org-plate org-plate--${size} org-plate--${project.org}`} title={label}>
      {org.logo && !project.orgLabel
        ? <img src={org.logo} alt={label} loading="lazy"/>
        : <span className="org-plate__text">{label}</span>}
    </span>
  )
}

/** Portada generada cuando el proyecto no tiene captura: patrón técnico + iniciales. */
function CardArt({ project }: { project: Project }) {
  const tone = CAT_TONE[project.category]
  const initials = project.title.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9 ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

  return (
    <svg viewBox="0 0 320 200" width="100%" height="100%" aria-hidden="true">
      <defs>
        <pattern id={`p-${project.id}`} width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" fill={tone} opacity="0.22"/>
        </pattern>
        <linearGradient id={`g-${project.id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={tone} stopOpacity="0.16"/>
          <stop offset="100%" stopColor={tone} stopOpacity="0"/>
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#p-${project.id})`}/>
      <rect width="320" height="200" fill={`url(#g-${project.id})`}/>
      <text x="160" y="112" textAnchor="middle" fontFamily="'Space Grotesk', sans-serif" fontSize="58" fontWeight="700" fill={tone} opacity="0.5">{initials}</text>
      <path d="M0 160 L110 160 L128 178 L320 178" fill="none" stroke={tone} strokeWidth="1" opacity="0.35"/>
    </svg>
  )
}

function Card({ project, onOpen }: { project: Project; onOpen: () => void }) {
  const { t } = useLang()
  return (
    <button className={`card ${project.scene ? 'card--3d' : ''}`} onClick={onOpen} aria-label={project.title}>
      <div className={`card__media ${project.image ? '' : 'card__media--empty'}`}>
        <div className="card__badges">
          <span className={`status status--${project.status}`}>{project.status}</span>
          <span className="card__year">{project.year}</span>
        </div>
        {project.image ? <img src={project.image} alt={project.title} loading="lazy"/> : <CardArt project={project}/>}
        <OrgPlate project={project}/>
        {project.scene && <span className="card__scene-tag">● {t({ es: 'ESCENA 3D EN EL LABORATORIO', en: '3D SCENE IN THE LAB' })}</span>}
      </div>
      <div className="card__body">
        <h3 className="card__title">{project.title}</h3>
        <p className="card__role"><span>{t({ es: 'MI PAPEL', en: 'MY ROLE' })}</span> {t(project.role.label)}</p>
        <p className="card__summary">{t(project.summary)}</p>
        <div className="card__tech">
          {project.tech.slice(0, 3).map((tech) => <span className="chip" key={tech}>{tech}</span>)}
          {project.tech.length > 3 && <span className="chip">+{project.tech.length - 3}</span>}
        </div>
        <span className="card__more">{t({ es: 'VER DETALLE', en: 'VIEW DETAIL' })} <Icon name="arrow" size={13}/></span>
      </div>
    </button>
  )
}

function ProjectModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const { t } = useLang()
  useModalBehavior(true, onClose)

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={project.title}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal__close-wrap">
          <button className="modal__close" onClick={onClose} aria-label={t({ es: 'Cerrar', en: 'Close' })}>
            <Icon name="close" size={17}/>
          </button>
        </div>
        {project.image && (
          <div className="modal__media">
            <img src={project.image} alt={project.title}/>
          </div>
        )}
        <div className="modal__body">
          <div className="modal__head">
            <h2>{project.title}</h2>
            <span className={`status status--${project.status}`}>{project.status}</span>
            <span className="card__year">{project.year}</span>
          </div>
          <div className="modal__org">
            <OrgPlate project={project} size="lg"/>
            <div className="modal__org-text">
              <span className="modal__org-label">
                {project.org === 'competencia' || project.org === 'independiente'
                  ? t(orgs[project.org].myRole)
                  : `${t({ es: 'Proyecto de', en: 'Project by' })} ${orgs[project.org].name} · ${t({ es: 'mi puesto', en: 'my position' })}: ${t(orgs[project.org].myRole)}`}
              </span>
              <span className="modal__org-role"><b>{t(project.role.label)}</b> — {t(project.role.detail)}</span>
            </div>
            {orgs[project.org].url && (
              <a className="btn btn--sm" href={orgs[project.org].url} target="_blank" rel="noopener noreferrer">
                {orgs[project.org].url!.replace(/^https?:\/\/(www\.)?/, '')} <Icon name="external" size={13}/>
              </a>
            )}
          </div>
          <p className="modal__desc">{t(project.description)}</p>
          {project.highlights && (
            <ul className="modal__hl">
              {project.highlights.map((h, i) => <li key={i}>{t(h)}</li>)}
            </ul>
          )}
          <div className="card__tech">
            {project.tech.map((tech) => <span className="chip" key={tech}>{tech}</span>)}
          </div>
          <div className="modal__foot">
            {project.link ? (
              <a className="btn btn--solid btn--sm" href={project.link} target="_blank" rel="noopener noreferrer">
                {t({ es: 'Abrir proyecto', en: 'Open project' })} <Icon name="external" size={14}/>
              </a>
            ) : (
              <span className="chip">{t({ es: 'Repositorio privado', en: 'Private repository' })}</span>
            )}
            {project.scene && (
              <a className="btn btn--sm" href="#laboratorio" onClick={onClose}>
                {t({ es: 'Ver la escena 3D', en: 'See the 3D scene' })}
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export function Projects() {
  const { t } = useLang()
  const [filter, setFilter] = useState<Category | 'all'>('all')
  const [orgFilter, setOrgFilter] = useState('all')
  const [open, setOpen] = useState<Project | null>(null)

  const shown = useMemo(
    () => {
      const match = orgFilters.find((o) => o.id === orgFilter)?.match ?? []
      return projects.filter((p) =>
        (filter === 'all' || p.category === filter) && (!match.length || match.includes(p.org)))
    },
    [filter, orgFilter],
  )

  return (
    <section className="section" id="proyectos">
      <div className="wrap">
        <Reveal>
          <div className="section-head">
            <p className="eyebrow">04 — {t({ es: 'Proyectos', en: 'Work' })}</p>
            <h2 className="section-title">{t({ es: 'Lo que he construido', en: 'What I have built' })}</h2>
            <p className="section-sub">
              {t({
                es: 'Cada tarjeta dice de qué empresa es y qué hice yo: si lo construí completo o solo una parte. Productos en producción, prototipos para clientes y laboratorios que todavía huelen a cable.',
                en: 'Every card says which company it belongs to and what I did: whether I built all of it or just a part. Products in production, client prototypes and labs that still smell like cable.',
              })}
            </p>
          </div>
        </Reveal>

        <Reveal>
          <div className="filters filters--org" role="group" aria-label={t({ es: 'Empresa', en: 'Company' })}>
            <span className="filters__label">{t({ es: 'EMPRESA', en: 'COMPANY' })}</span>
            {orgFilters.map((o) => (
              <button key={o.id} className={`filter ${orgFilter === o.id ? 'is-on' : ''}`} onClick={() => setOrgFilter(o.id)}>
                {t(o.label)}
              </button>
            ))}
          </div>
          <div className="filters" role="group" aria-label={t({ es: 'Tipo', en: 'Type' })}>
            <span className="filters__label">{t({ es: 'TIPO', en: 'TYPE' })}</span>
            {categories.map((c) => (
              <button
                key={c.id}
                className={`filter ${filter === c.id ? 'is-on' : ''}`}
                onClick={() => setFilter(c.id)}
              >
                {t(c.label)}
              </button>
            ))}
          </div>
        </Reveal>

        {shown.length === 0 && (
          <p className="section-sub">{t({ es: 'No hay proyectos con esa combinación.', en: 'No projects match that combination.' })}</p>
        )}
        <div className="grid">
          {shown.map((p, i) => (
            <Reveal key={p.id} delay={Math.min(i, 6) * 60}>
              <Card project={p} onOpen={() => setOpen(p)}/>
            </Reveal>
          ))}
        </div>
      </div>

      {open && <ProjectModal project={open} onClose={() => setOpen(null)}/>}
    </section>
  )
}
