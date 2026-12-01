import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { crafts } from '../api/index.js';
import { mediaUrl } from '../api/http.js';
import { useAsync } from '../hooks/useAsync.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { localize } from '../i18n/index.js';
import { formatPrice } from '../lib/format.js';
import CraftArt from '../components/art/CraftArt.jsx';
import { CraftTicket } from '../components/Tickets.jsx';
import ReportButton from '../components/ReportButton.jsx';
import SdgStamp from '../components/ui/SdgStamp.jsx';
import { VerifiedBadge } from '../components/ui/Badges.jsx';
import { AsyncView } from '../components/ui/Scenes.jsx';
import StampButton from '../components/ui/StampButton.jsx';
import s from './PieceDetail.module.css';
import L from './Listing.module.css';

/** Pieces described with the same words (TF-IDF + cosine similarity on the server). */
function SimilarPieces({ id }) {
  const { t } = useTranslation();
  const state = useAsync(() => crafts.similar(id), [id]);
  return (
    <section className={s.similar} aria-labelledby="similar-title">
      <h2 id="similar-title">{t('piece.similar')}</h2>
      <p className="muted">{t('piece.similarLede')}</p>
      <AsyncView state={state} empty={<p>{t('piece.noSimilar')}</p>}>
        {(list) => (
          <ul className={L.grid}>
            {list.map((r) => (
              <li key={r.craft.id}>
                <CraftTicket craft={r.craft} />
                <p className={s.shares}>
                  {t('piece.shares', {
                    words: r.because.join(', '),
                    percent: Math.round(r.score * 100),
                  })}
                </p>
              </li>
            ))}
          </ul>
        )}
      </AsyncView>
    </section>
  );
}

export default function PieceDetail() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const state = useAsync(() => crafts.getOne(id), [id]);
  const title = state.data ? localize(state.data.title, i18n.language) : t('gallery.title');
  usePageTitle(title);

  return (
    <div className="page">
      <p className={s.back}>
        <Link to="/gallery">{t('piece.back')}</Link>
      </p>
      <AsyncView state={state}>
        {(c) => (
          <>
            <article className={s.piece}>
              <div className={s.art}>
                {c.imageUrl ? (
                  <img src={mediaUrl(c.imageUrl)} alt={title} className={s.photo} />
                ) : (
                  <CraftArt craftType={c.craftType} seed={c.seed} hint={c.title.en} />
                )}
              </div>
              <div className={s.body}>
                <p className="caption">{t(`craft.${c.craftType}`)}</p>
                <h1 className={`${s.title} ink`}>{title}</h1>
                <p className={s.by}>
                  {t('piece.by')} <Link to={`/artisans/${c.artisanId}`}>{c.artisan?.name}</Link>
                  {c.artisan?.district ? `, ${c.artisan.district}` : ''}
                  {c.artisan?.verified && (
                    <>
                      {' '}
                      <VerifiedBadge compact />
                    </>
                  )}
                </p>
                <p className={s.price}>{formatPrice(c.priceMin, c.priceMax, i18n.language, t)}</p>
                <p>{localize(c.description, i18n.language)}</p>
                {c.materials.length > 0 && (
                  <p className="muted">
                    {t('piece.materials')}: {c.materials.join(', ')}
                  </p>
                )}
                <div className={s.actions}>
                  <StampButton to={`/artisans/${c.artisanId}?craft=${c.id}`}>
                    {t('piece.write')}
                  </StampButton>
                  <SdgStamp goal={8} size={78} rotate={6} caption={false} />
                </div>
                <ReportButton targetType="craft" targetId={c.id} />
              </div>
            </article>
            <SimilarPieces id={c.id} />
          </>
        )}
      </AsyncView>
    </div>
  );
}
