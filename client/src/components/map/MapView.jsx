import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, Tooltip } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import 'leaflet/dist/leaflet.css';
import s from './MapView.module.css';

const KARNATAKA = [14.6, 76.2];

/**
 * Leaflet map with OpenStreetMap tiles: one marker per artisan, "you" when known, and the
 * craft trail (a dashed route with numbered stops) when one is planned.
 */
export default function MapView({ artisans, from, trail, label }) {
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
        {from && trail && (
          <Polyline
            positions={[
              [from.lat, from.lng],
              ...trail.stops.map((a) => [a.location.lat, a.location.lng]),
              ...(trail.back ? [[from.lat, from.lng]] : []),
            ]}
            pathOptions={{ color: '#1d3b6b', weight: 4, dashArray: '8 6' }}
          />
        )}
        {trail &&
          trail.stops.map((a, i) => (
            <CircleMarker
              key={`stop-${a.id}`}
              center={[a.location.lat, a.location.lng]}
              radius={11}
              pathOptions={{ color: '#1d3b6b', weight: 3, fillColor: '#f4c95d', fillOpacity: 1 }}
            >
              <Tooltip permanent direction="right" offset={[10, 0]}>
                {i + 1}
              </Tooltip>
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
