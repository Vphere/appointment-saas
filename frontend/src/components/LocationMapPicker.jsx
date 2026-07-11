import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './LocationMapPicker.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const INDIA_CENTER = [22.9734, 78.6569];
const INDIA_ZOOM   = 5;
const PIN_ZOOM      = 15;

/**
 * Draggable-pin map for setting a precise service location.
 *
 * Props:
 *  - latitude, longitude: current pin position (null if not set yet)
 *  - centerHint: { lat, lng } — a suggested center to recenter/drop
 *                the pin at (e.g. from a geocoded pincode) when the
 *                owner hasn't manually placed a pin yet
 *  - onChange(lat, lng): called whenever the pin moves (drag, click,
 *                or "use my location")
 */
export default function LocationMapPicker({ latitude, longitude, centerHint, onChange }) {
  const containerRef = useRef(null);
  const mapRef        = useRef(null);
  const markerRef      = useRef(null);
  const userMovedRef    = useRef(false); // true once owner manually sets a pin
  const [isFullscreen, setIsFullscreen] = useState(false);

  // ── Fullscreen toggle
  const toggleFullscreen = () => setIsFullscreen((v) => !v);

  useEffect(() => {
    // Leaflet renders tiles based on the container's size at init time —
    // whenever the container resizes (entering/exiting fullscreen), it
    // must be told to recalculate, or you get grey/cut-off tiles.
    const t = setTimeout(() => mapRef.current?.invalidateSize(), 250);

    document.body.style.overflow = isFullscreen ? 'hidden' : '';

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  useEffect(() => () => { document.body.style.overflow = ''; }, []); // safety net on unmount

  useEffect(() => {
    if (mapRef.current) return; // already initialised

    const hasPin = latitude != null && longitude != null;
    const startCenter = hasPin
      ? [latitude, longitude]
      : centerHint
        ? [centerHint.lat, centerHint.lng]
        : INDIA_CENTER;
    const startZoom = hasPin || centerHint ? PIN_ZOOM : INDIA_ZOOM;

    const map = L.map(containerRef.current, {
      center: startCenter,
      zoom: startZoom,
      scrollWheelZoom: false,
    });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    if (hasPin) {
      placeMarker(latitude, longitude);
      userMovedRef.current = true;
    }

    map.on('click', (e) => {
      userMovedRef.current = true;
      placeMarker(e.latlng.lat, e.latlng.lng);
      onChange(e.latlng.lat, e.latlng.lng);
    });

    // Fix Leaflet's "grey tile" issue when the map mounts inside a
    // container that wasn't visible/sized yet (e.g. inside a modal).
    setTimeout(() => map.invalidateSize(), 200);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Recenter/drop pin when a new geocoded centerHint arrives, but
  //    only if the owner hasn't already placed/moved a pin manually ──
  useEffect(() => {
    if (!mapRef.current || !centerHint || userMovedRef.current) return;
    mapRef.current.setView([centerHint.lat, centerHint.lng], PIN_ZOOM);
    placeMarker(centerHint.lat, centerHint.lng);
    onChange(centerHint.lat, centerHint.lng);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerHint?.lat, centerHint?.lng]);

  // ── Keep marker in sync if parent resets latitude/longitude (e.g.
  //    switching between bulk-mode location rows) 
  useEffect(() => {
    if (!mapRef.current) return;
    if (latitude != null && longitude != null) {
      placeMarker(latitude, longitude);
      mapRef.current.setView([latitude, longitude], PIN_ZOOM);
    } else if (latitude == null && longitude == null && markerRef.current) {
      mapRef.current.removeLayer(markerRef.current);
      markerRef.current = null;
      userMovedRef.current = false;
    }
  }, [latitude, longitude]);

  function placeMarker(lat, lng) {
    const map = mapRef.current;
    if (!map) return;
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      markerRef.current = L.marker([lat, lng], { draggable: true }).addTo(map);
      markerRef.current.on('dragend', () => {
        const pos = markerRef.current.getLatLng();
        userMovedRef.current = true;
        onChange(pos.lat, pos.lng);
      });
    }
  }

  const hasPin = latitude != null && longitude != null;

  return (
    <div className={`lmp-root${isFullscreen ? ' lmp-fullscreen' : ''}`}>
      {isFullscreen && (
        <div className="lmp-fullscreen-header">
          <span className="lmp-fullscreen-title">🎯 Set Precise Location</span>
          <button type="button" className="lmp-fullscreen-close" onClick={toggleFullscreen}>
            ✕ Close
          </button>
        </div>
      )}
      <div className="lmp-map-wrap">
        <div ref={containerRef} className="lmp-map" />
        <button
          type="button"
          className="lmp-expand-btn"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Exit full screen' : 'Full screen for better precision'}
        >
          {isFullscreen ? '⤦ Exit Full Screen' : '⛶ Full Screen'}
        </button>
      </div>
      <div className="lmp-hint">
        {hasPin
          ? '📍 Drag the pin to fine-tune the exact location, or click anywhere on the map.'
          : 'Click anywhere on the map to drop a pin at your exact location.'}
      </div>
    </div>
  );
}