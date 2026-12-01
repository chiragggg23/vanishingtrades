import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import 'leaflet/dist/leaflet.css';
import s from './MapView.module.css';

const KARNATAKA = [14.6, 76.2];

/** Leaflet map with OpenStreetMap tiles: one marker per artisan, and "you" when known. */
export default function MapView({ artisans, from, label }) {
  const { t } = useTranslation();
  return (
    <div className={s.frame} role="region" aria-label={label}>
      <MapContainer center={KARNATAKA} zoom={7} scrollWheelZoom={false} className={s.map}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {artisans.map((a) => (
          <CircleMarker
            key={a.id}
            center={[a.location.lat, a.location.lng]}
            radius={9}
            pathOptions={{ color: '#2b1d14', weight: 2, fillColor: '#b8402a', fillOpacity: 0.85 }}
          >
            <Popup>
              <strong>
                <Link to={`/artisans/${a.id}`}>{a.name}</Link>
              </strong>
              <br />
              {t(`craft.${a.craftType}`)}
              <br />
              {a.village}, {a.district}
            </Popup>
          </CircleMarker>
        ))}
        {from && (
          <CircleMarker
            center={[from.lat, from.lng]}
            radius={8}
            pathOptions={{ color: '#1d3b6b', weight: 3, fillColor: '#ffffff', fillOpacity: 1 }}
          >
            <Tooltip permanent direction="top">
              {from.label}
            </Tooltip>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}
