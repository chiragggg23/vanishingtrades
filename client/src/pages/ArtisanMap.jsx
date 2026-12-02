import { Suspense, lazy, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { artisans } from '../api/index.js';
import { useAsync } from '../hooks/useAsync.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { DISTRICTS } from '../../../shared/constants.js';
import { locate } from '../../../shared/geo.js';
import { MAX_STOPS, bestTrail, planTrail } from '../../../shared/trail.js';
import PageHeader from '../components/PageHeader.jsx';
import TrailPanel from '../components/map/TrailPanel.jsx';
import StampButton from '../components/ui/StampButton.jsx';
import { VerifiedBadge } from '../components/ui/Badges.jsx';
import { AsyncView, LoadingScene } from '../components/ui/Scenes.jsx';
import CraftArt from '../components/art/CraftArt.jsx';
import s from './ArtisanMap.module.css';

// Leaflet is only loaded on this page (its own chunk).
const MapView = lazy(() => import('../components/map/MapView.jsx'));

/** Artisans on a map of Karnataka, with "Near me" (2dsphere $geoNear on the server). */
export default function ArtisanMap() {
  const { t } = useTranslation();
  usePageTitle(t('map.title'));
  const pickId = useId();
  const [from, setFrom] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | locating | denied
  const all = useAsync(() => artisans.map(), []);
  const near = useAsync(
    () =>
      from ? artisans.near({ lat: from.lat, lng: from.lng, limit: 50 }) : Promise.resolve(null),
    [from?.lat, from?.lng],
  );
  const list = from && near.data ? near.data : all.data;

  // Craft trail: the ticked workshops, in the shortest order from `from` (shared/trail.js).
  const [picked, setPicked] = useState([]);
  const [back, setBack] = useState(false);
  const toggle = (id) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const { plan, best } = useMemo(() => {
    const stops = picked.map((id) => (all.data || []).find((a) => a.id === id)).filter(Boolean);
    if (!from || stops.length < 2) return { plan: null, best: null };
    return { plan: planTrail(from, stops, { back }), best: bestTrail(from, stops, { back }) };
  }, [from, picked, back, all.data]);

  const nearMe = () => {
    if (!navigator.geolocation) {
      setStatus('denied');
      return;
    }
    setStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setStatus('idle');
        setFrom({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: t('map.you'),
          mine: true,
        });
      },
      () => setStatus('denied'),
      { timeout: 10000, maximumAge: 600000 },
    );
  };
  const pickDistrict = (d) => {
    const at = d ? locate(null, d) : null;
    setFrom(at ? { ...at, label: d } : null);
  };

  return (
    <div className="page">
      <PageHeader
        title={t('map.title')}
        lede={t('map.lede')}
        note={t('map.note')}
        art={<CraftArt craftType="pottery" seed="map-head" />}
      />
      <div className={s.controls}>
        <StampButton onClick={nearMe} busy={status === 'locating'}>
          {t('map.nearMe')}
        </StampButton>
        <div className={s.pick}>
          <label htmlFor={pickId}>{t('map.from')}</label>
          <select
            id={pickId}
            className="field-input"
            value={DISTRICTS.includes(from?.label) ? from.label : ''}
            onChange={(e) => pickDistrict(e.target.value)}
          >
            <option value="">{t('map.pickDistrict')}</option>
            {DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <p className={s.status} role="status">
          {status === 'locating' && t('map.locating')}
          {status === 'denied' && t('map.denied')}
          {status === 'idle' && from && t('map.measuring', { place: from.label })}
        </p>
      </div>
      <AsyncView state={all}>
        {(placed) => (
          <div className={s.layout}>
            <div className={s.map}>
              <Suspense fallback={<LoadingScene />}>
                <MapView
                  artisans={placed}
                  from={from}
                  trail={plan ? { stops: plan.stops, back } : null}
                  label={t('map.mapLabel')}
                />
              </Suspense>
            </div>
            <section aria-labelledby="map-list-title">
              <TrailPanel
                from={from}
                picked={picked.length}
                back={back}
                onBack={setBack}
                onClear={() => {
                  setPicked([]);
                  setBack(false);
                }}
                plan={plan}
                best={best}
              />
              <h2 id="map-list-title" className={s.count}>
                {t('map.count', { count: placed.length })}
              </h2>
              <ol className={s.list} aria-label={t('map.list')}>
                {(list || []).map((a) => (
                  <li key={a.id} className={s.item}>
                    <p className={s.name}>
                      <Link to={`/artisans/${a.id}`}>{a.name}</Link>
                      {a.verified && (
                        <>
                          {' '}
                          <VerifiedBadge compact />
                        </>
                      )}
                    </p>
                    <p className={s.meta}>
                      {t(`craft.${a.craftType}`)} · {a.village}, {a.district}
                    </p>
                    {a.distanceKm !== undefined && (
                      <p className={s.km}>{t('map.km', { km: a.distanceKm })}</p>
                    )}
                    <label className={s.add}>
                      <input
                        type="checkbox"
                        checked={picked.includes(a.id)}
                        disabled={!picked.includes(a.id) && picked.length >= MAX_STOPS}
                        onChange={() => toggle(a.id)}
                        aria-label={t('map.trailAddLabel', { name: a.name })}
                      />
                      {t('map.trailAdd')}
                    </label>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
      </AsyncView>
    </div>
  );
}
