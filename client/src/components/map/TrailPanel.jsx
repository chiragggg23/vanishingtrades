import { useTranslation } from 'react-i18next';
import { MAX_STOPS } from '../../../../shared/trail.js';
import StampButton from '../ui/StampButton.jsx';
import s from './TrailPanel.module.css';

const factorial = (n) => (n <= 1 ? 1 : n * factorial(n - 1));

/**
 * The craft trail: what to do next, the planned route leg by leg, and how the
 * route compares with the greedy walk and with the best of every possible order.
 */
export default function TrailPanel({ from, picked, back, onBack, onClear, plan, best }) {
  const { t } = useTranslation();
  // "You are here" reads badly inside a sentence, so the browser's location gets its own words.
  const place = from ? (from.mine ? t('map.trailHere') : from.label) : '';
  let hint = '';
  if (!from) hint = t('map.trailNeedStart');
  else if (picked < 2) hint = t('map.trailNeedStops', { place });
  else if (picked >= MAX_STOPS) hint = t('map.trailFull', { max: MAX_STOPS });

  return (
    <section className={s.panel} aria-labelledby="trail-title">
      <h2 id="trail-title" className={s.title}>
        {t('map.trailTitle')}
      </h2>
      <p className={s.intro}>{t('map.trailIntro', { max: MAX_STOPS })}</p>
      <p className={s.hint} role="status">
        {hint}
      </p>
      {picked > 0 && (
        <div className={s.tools}>
          <label className={s.check}>
            <input type="checkbox" checked={back} onChange={(e) => onBack(e.target.checked)} />
            {t('map.trailBack')}
          </label>
          <StampButton variant="ghost" size="sm" onClick={onClear}>
            {t('map.trailClear')}
          </StampButton>
        </div>
      )}
      {plan && (
        <>
          <ol className={s.route} aria-label={t('map.trailRoute')}>
            {plan.legs.map((leg) => (
              <li key={leg.to ? leg.to.id : 'back'}>
                {leg.to
                  ? t('map.trailLeg', { name: leg.to.name, km: leg.km })
                  : from.mine
                    ? t('map.trailLegHome', { km: leg.km })
                    : t('map.trailLegBack', { place: from.label, km: leg.km })}
              </li>
            ))}
          </ol>
          <p className={s.total}>{t('map.trailTotal', { km: plan.totalKm })}</p>
          <p className={s.how}>
            {t('map.trailGreedy', { greedy: plan.greedyKm, total: plan.totalKm })}{' '}
            {best && Math.abs(best.totalKm - plan.totalKm) < 0.05
              ? t('map.trailBest', { orders: factorial(plan.stops.length).toLocaleString('en-IN') })
              : best &&
                t('map.trailNotBest', {
                  orders: factorial(plan.stops.length).toLocaleString('en-IN'),
                  best: best.totalKm,
                })}
          </p>
        </>
      )}
    </section>
  );
}
