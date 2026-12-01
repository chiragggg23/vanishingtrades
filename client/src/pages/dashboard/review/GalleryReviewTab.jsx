import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { review } from '../../../api/index.js';
import { useAsync } from '../../../hooks/useAsync.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { localize } from '../../../i18n/index.js';
import { formatDate, formatPrice } from '../../../lib/format.js';
import { Panel } from '../../../components/dash/DashShell.jsx';
import Pagination from '../../../components/ui/Pagination.jsx';
import StampButton from '../../../components/ui/StampButton.jsx';
import { AsyncView, EmptyScene } from '../../../components/ui/Scenes.jsx';
import CraftArt from '../../../components/art/CraftArt.jsx';
import { mediaUrl } from '../../../api/http.js';
import s from '../../../components/dash/Dash.module.css';

const NOTE_MIN = 5;
const NOTE_MAX = 500;

/** The note the artisan will read, asked for before a piece is sent back. */
function NoteBox({ busy, onSend, onCancel }) {
  const { t } = useTranslation();
  const id = useId();
  const [note, setNote] = useState('');
  const ok = note.trim().length >= NOTE_MIN;
  return (
    <form
      className={s.actions}
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onSend(note.trim());
      }}
    >
      <label htmlFor={id} className="visually-hidden">
        {t('galleryReview.note')}
      </label>
      <input
        id={id}
        type="text"
        className="field-input"
        placeholder={t('galleryReview.note')}
        value={note}
        maxLength={NOTE_MAX}
        onChange={(e) => setNote(e.target.value)}
        // The box only appears after the reviewer pressed "Send back", so focus here is expected.
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
      />
      <StampButton type="submit" size="sm" variant="danger" busy={busy} disabled={!ok}>
        {t('galleryReview.send')}
      </StampButton>
      <button type="button" className={s.linkBtn} onClick={onCancel}>
        {t('trust.cancel')}
      </button>
    </form>
  );
}

/** Gallery reviewer: new and edited pieces wait here before they are shown in the gallery. */
export default function GalleryReviewTab() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const state = useAsync(() => review.galleryQueue({ page }), [page]);
  const [busy, setBusy] = useState(null);
  const [asking, setAsking] = useState(null);

  const decide = async (c, action, note) => {
    setBusy(c.id + action);
    try {
      if (action === 'approve') await review.approvePiece(c.id);
      else await review.sendBackPiece(c.id, note);
      toast.success(
        t(action === 'approve' ? 'galleryReview.approved' : 'galleryReview.sentBack', {
          title: c.title.en,
        }),
      );
      setAsking(null);
      state.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Panel title={t('galleryReview.queue')} id="gallery-queue-title">
      <p className="muted">{t('galleryReview.lede')}</p>
      <AsyncView state={state} empty={<EmptyScene art="chisel" title={t('galleryReview.empty')} />}>
        {(data) => (
          <>
            <ul className={s.list}>
              {data.items.map((c) => (
                <li key={c.id} className={s.row}>
                  <div style={{ width: 96 }}>
                    {c.imageUrl ? (
                      <img
                        src={mediaUrl(c.imageUrl)}
                        alt={t('galleryReview.photo', { title: c.title.en })}
                        width="96"
                        height="96"
                        style={{ objectFit: 'cover', borderRadius: 6 }}
                      />
                    ) : (
                      <div aria-hidden="true">
                        <CraftArt craftType={c.craftType} seed={c.seed} hint={c.title.en} />
                      </div>
                    )}
                  </div>
                  <div className={s.rowMain}>
                    <p className={s.rowTitle}>{localize(c.title, i18n.language)}</p>
                    <p className={s.rowMeta}>
                      {t('galleryReview.meta', {
                        name: c.artisan?.name,
                        craft: t(`craft.${c.craftType}`),
                        date: formatDate(c.updatedAt, i18n.language),
                      })}
                      {c.artisan?.id && (
                        <>
                          {' · '}
                          <Link to={`/artisans/${c.artisan.id}`}>
                            {t('galleryReview.profile')}
                            <span className="visually-hidden"> {c.artisan.name}</span>
                          </Link>
                        </>
                      )}
                    </p>
                    <p>{localize(c.description, i18n.language)}</p>
                    <p className={s.rowMeta}>
                      {c.materials.join(', ')} —{' '}
                      {formatPrice(c.priceMin, c.priceMax, i18n.language, t)}
                    </p>
                  </div>
                  {asking === c.id ? (
                    <NoteBox
                      busy={busy === c.id + 'reject'}
                      onSend={(note) => decide(c, 'reject', note)}
                      onCancel={() => setAsking(null)}
                    />
                  ) : (
                    <div className={s.actions}>
                      <StampButton
                        size="sm"
                        variant="leaf"
                        busy={busy === c.id + 'approve'}
                        onClick={() => decide(c, 'approve')}
                      >
                        {t('galleryReview.approve')}
                        <span className="visually-hidden"> {c.title.en}</span>
                      </StampButton>
                      <StampButton size="sm" variant="ghost" onClick={() => setAsking(c.id)}>
                        {t('galleryReview.sendBack')}
                        <span className="visually-hidden"> {c.title.en}</span>
                      </StampButton>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <Pagination pagination={data.pagination} onPage={setPage} />
          </>
        )}
      </AsyncView>
    </Panel>
  );
}
