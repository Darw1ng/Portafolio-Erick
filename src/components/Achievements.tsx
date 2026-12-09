import { useLang } from '../i18n/lang'
import { achievements } from '../data/timeline'
import { Icon, Reveal } from './primitives'

export function Achievements() {
  const { t } = useLang()

  return (
    <section className="section" id="logros">
      <div className="wrap">
        <Reveal>
          <div className="section-head">
            <p className="eyebrow">05 — {t({ es: 'Logros', en: 'Achievements' })}</p>
            <h2 className="section-title">{t({ es: 'Lo que ya está en la mesa', en: 'What is already on the table' })}</h2>
            <p className="section-sub">
              {t({
                es: 'Premios, productos publicados y responsabilidades que hoy están a mi cargo.',
                en: 'Awards, shipped products and the responsibilities I carry today.',
              })}
            </p>
          </div>
        </Reveal>
        <div className="achievements">
          {achievements.map((a, i) => (
            <Reveal key={a.title.es} delay={Math.min(i, 5) * 70}>
              <article className="achievement">
                <div className="achievement__top">
                  <span className="achievement__value">{a.value}</span>
                  <span className="achievement__icon"><Icon name="trophy" size={20}/></span>
                </div>
                <h3 className="achievement__title">{t(a.title)}</h3>
                <p className="achievement__body">{t(a.body)}</p>
                {a.link && (
                  <a className="achievement__link" href={a.link} target="_blank" rel="noopener noreferrer">
                    {t({ es: 'Ver proyecto', en: 'See project' })} <Icon name="external" size={12}/>
                  </a>
                )}
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
