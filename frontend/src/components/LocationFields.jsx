import { useState, useImperativeHandle, forwardRef, useRef } from 'react';
import LocationMapPicker from './LocationMapPicker';
import './LocationFields.css';

async function fetchPincodeDetails(pincode) {
  const res  = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
  const data = await res.json();
  if (!data?.[0] || data[0].Status !== 'Success' || !data[0].PostOffice?.length)
    throw new Error('Pincode not found');
  const po = data[0].PostOffice[0];
  return {
    city:    po.District || po.Name || '',
    state:   po.State    || '',
    country: 'India',
  };
}

// ── Reverse-geocode a lat/lng (from a map pin) into address components via
//    Nominatim. This is the PRIMARY way to fill the location form now — the
//    owner drops a pin, we do our best to fill address/city/state/pincode
//    automatically. Throws on failure so the caller can fall back to the
//    pincode/manual flow.
async function reverseGeocodeAddress(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&zoom=18`;
  const res  = await fetch(url, { headers: { 'Accept-Language': 'en' } });
  const data = await res.json();
  if (!data || data.error || !data.address) throw new Error('No address found for this location');

  const a = data.address;
  const houseNumber = a.house_number ? `${a.house_number}, ` : '';
  const road    = a.road || a.pedestrian || a.footway || '';
  const area    = a.neighbourhood || a.suburb || a.quarter || a.locality || '';
  const addressLine = [houseNumber + road, area].filter(Boolean).join(', ')
    || (data.display_name ? data.display_name.split(',').slice(0, 2).join(',').trim() : '');

  const city    = a.city || a.town || a.village || a.municipality || a.county || a.state_district || '';
  const state   = a.state || '';
  const pincode = a.postcode || '';
  const country = a.country || 'India';

  if (!addressLine && !city) throw new Error('Address could not be determined');
  return { address: addressLine, city, state, pincode, country };
}

// ── Geocode a free-text address/pincode to lat/lng via OpenStreetMap's
//    free Nominatim API. Used to give the map a sensible starting point
//    before the owner fine-tunes the pin. Best-effort: on failure we
//    simply leave the map centered on India, no error shown to the user
//    since this is only a convenience, not a required step.
async function geocodeAddress(query) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`;
  const res  = await fetch(url);
  const data = await res.json();
  if (!data?.length) throw new Error('No match found');
  return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
}

function ModeToggle({ mode, onChange }) {
  return (
    <div className="lf-mode-toggle">
      <button
        type="button"
        className={`lf-mode-btn ${mode === 'pincode' ? 'lf-mode-active' : ''}`}
        onClick={() => onChange('pincode')}
      >
        📮 Enter Pincode
        <span className="lf-mode-desc">Auto-fill city, state & country</span>
      </button>
      <button
        type="button"
        className={`lf-mode-btn ${mode === 'manual' ? 'lf-mode-active' : ''}`}
        onClick={() => onChange('manual')}
      >
        ✏️ Enter Manually
        <span className="lf-mode-desc">Type all location details directly</span>
      </button>
    </div>
  );
}

function FieldError({ msg }) {
  if (!msg) return null;
  return <div className="lf-field-error">⚠ {msg}</div>;
}

const LocationFields = forwardRef(function LocationFields({ values, onChange }, ref) {
  const [mode, setMode]                     = useState('pincode');
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [pincodeError,   setPincodeError]   = useState('');
  const [apiFailed,      setApiFailed]      = useState(false);
  const [fieldErrors,    setFieldErrors]    = useState({});
  const [touched,        setTouched]        = useState({});

  // ── Precise location (map pin) state 
  const [centerHint,     setCenterHint]     = useState(null); // { lat, lng } suggestion for the map
  const [geocoding,      setGeocoding]      = useState(false);
  const [geocodeError,   setGeocodeError]   = useState('');
  const [locating,       setLocating]       = useState(false);

  // ── Reverse-geocode state (map -> address, the primary autofill path) ──
  const [reverseGeocoding,   setReverseGeocoding]   = useState(false);
  const [reverseGeocodeErr,  setReverseGeocodeErr]  = useState('');
  const [mapAutoFilled,      setMapAutoFilled]      = useState(false);

  const valuesRef = useRef(values);
  valuesRef.current = values;

  // Best-effort geocode — never throws to the caller, just sets centerHint
  const tryGeocode = async (query) => {
    if (!query?.trim()) return;
    setGeocoding(true);
    setGeocodeError('');
    try {
      const { lat, lng } = await geocodeAddress(query);
      setCenterHint({ lat, lng });
    } catch {
      // Silent — the owner can still drop the pin manually on the map
    } finally {
      setGeocoding(false);
    }
  };

  // Reverse-geocode a dropped pin -> auto-fill address/city/state/pincode.
  // On success we force mode to 'manual' so the (now pre-filled) fields
  // render immediately, regardless of whatever pincode/manual state the
  // owner was in before. On failure we leave everything as-is and let the
  // owner fall back to pincode lookup or manual entry below.
  const tryReverseGeocode = async (lat, lng) => {
    setReverseGeocoding(true);
    setReverseGeocodeErr('');
    setMapAutoFilled(false);
    try {
      const addr = await reverseGeocodeAddress(lat, lng);
      onChange({ ...valuesRef.current, latitude: lat, longitude: lng, ...addr });
      setMode('manual');
      setMapAutoFilled(true);
      setApiFailed(false);
      setPincodeError('');
      setTouched({});
      setFieldErrors({});
    } catch {
      setReverseGeocodeErr(
        'Could not auto-detect the address for this location. ' +
        'Please enter your pincode below, or fill in the details manually.'
      );
    } finally {
      setReverseGeocoding(false);
    }
  };

  // "🎯 Use My Current Location" — browser geolocation, sets the pin directly
  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeocodeError('Your browser does not support location detection.');
      return;
    }
    setLocating(true);
    setGeocodeError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setCenterHint({ lat: latitude, lng: longitude });
        onChange({ ...valuesRef.current, latitude, longitude });
        tryReverseGeocode(latitude, longitude);
        setLocating(false);
      },
      () => {
        setGeocodeError('Could not get your location. Please allow location access, or drop the pin manually on the map.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // "🔍 Locate From Address" — geocode the typed address/city/pincode
  const handleLocateFromAddress = () => {
    const v = valuesRef.current;
    const query = [v.address, v.city, v.state, v.pincode, v.country || 'India']
      .filter(Boolean).join(', ');
    tryGeocode(query);
  };

  // Pin dropped/dragged on the map — update coordinates immediately for
  // responsive UI, then attempt to auto-fill the address fields.
  const handlePinChange = (lat, lng) => {
    onChange({ ...valuesRef.current, latitude: lat, longitude: lng });
    tryReverseGeocode(lat, lng);
  };

  const runValidation = (currentValues, currentMode) => {
    const errs = {};
    if (currentMode === 'pincode') {
      if (!currentValues.pincode || currentValues.pincode.length < 6)
        errs.pincode = 'Enter a valid 6-digit pincode';
    }
    if (!currentValues.address?.trim()) errs.address = 'Address is required';
    if (!currentValues.city?.trim())    errs.city    = 'City is required';
    if (!currentValues.state?.trim())   errs.state   = 'State is required';
    if (!currentValues.country?.trim()) errs.country = 'Country is required';
    return errs;
  };

  // ── Exposed to parent via ref 
  // Parent calls locationRef.current.validate() on form submit.
  // Returns true if valid, false if not (and shows all errors).
  useImperativeHandle(ref, () => ({
    validate() {
      const errs = runValidation(values, mode);
      setFieldErrors(errs);
      // Mark all validated fields as touched so errors are visible
      setTouched({ pincode: true, address: true, city: true, state: true, country: true });
      return Object.keys(errs).length === 0;
    },
  }));

  const handleBlur = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    const errs = runValidation(values, mode);
    setFieldErrors(prev => ({ ...prev, [field]: errs[field] || '' }));
  };

  const clearFieldError = (field) =>
    setFieldErrors(prev => ({ ...prev, [field]: '' }));

  // Mode switch 
  const handleModeChange = (newMode) => {
    setMode(newMode);
    setPincodeError('');
    setApiFailed(false);
    setTouched({});
    setFieldErrors({});
    setCenterHint(null);
    setGeocodeError('');
    setReverseGeocodeErr('');
    setMapAutoFilled(false);
    onChange({ address: '', pincode: '', city: '', state: '', country: '', latitude: null, longitude: null });
  };

  // Pincode change + API lookup 
  const handlePincodeChange = async (e) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
    setApiFailed(false);
    setPincodeError('');
    clearFieldError('pincode');
    onChange({ ...values, pincode: val, city: '', state: '', country: '' });

    if (val.length === 6) {
      setPincodeLoading(true);
      try {
        const result = await fetchPincodeDetails(val);
        onChange({ ...values, pincode: val, ...result });
        setFieldErrors(prev => ({
          ...prev, pincode: '', city: '', state: '', country: ''
        }));
        // Give the map a sensible starting point — owner can still fine-tune the pin
        tryGeocode(`${val}, ${result.city}, ${result.state}, India`);
      } catch {
        setApiFailed(true);
        setPincodeError(
          'Could not auto-fill location for this pincode. ' +
          'Please enter city, state and country manually below.'
        );
      } finally {
        setPincodeLoading(false);
      }
    }
  };

  const lookupSucceeded  = mode === 'pincode' && !!values.city && !apiFailed;
  const showLocationFields = mode === 'manual' || apiFailed || lookupSucceeded;

  return (
    <div className="lf-root">
      <div className="lf-section-label">📍 Service Location</div>

      {/* ── Quick Locate via map — PRIMARY flow ── */}
      <div className="lf-map-section lf-map-primary">
        <div className="lf-map-header">
          <span className="lf-section-label" style={{ margin: 0, padding: 0, border: 'none' }}>
            🗺️ Quick Locate {values.latitude != null ? '' : '(Recommended)'}
          </span>
          {values.latitude != null && values.longitude != null && (
            <span className="lf-pincode-tag">✓ Pin set</span>
          )}
        </div>
        <p className="form-hint" style={{ marginTop: 0, marginBottom: 10 }}>
          Tap or drag the pin to your exact location — we'll try to auto-fill the address for you.
        </p>

        <div className="lf-map-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleUseMyLocation}
            disabled={locating}
          >
            {locating ? '⏳ Detecting…' : '🎯 Use My Current Location'}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleLocateFromAddress}
            disabled={geocoding}
          >
            {geocoding ? '⏳ Searching…' : '🔍 Locate From Address'}
          </button>
        </div>

        {reverseGeocoding && <div className="lf-loading" style={{ marginTop: 6 }}>⏳ Detecting address from pin…</div>}
        {geocodeError && <div className="lf-pincode-error">⚠ {geocodeError}</div>}
        {reverseGeocodeErr && <div className="lf-pincode-error">⚠ {reverseGeocodeErr}</div>}
        {mapAutoFilled && (
          <div className="lf-autofill-notice">
            ✓ Address auto-filled from the map location below. You can edit any field if needed.
          </div>
        )}

        <LocationMapPicker
          latitude={values.latitude ?? null}
          longitude={values.longitude ?? null}
          centerHint={centerHint}
          onChange={handlePinChange}
        />

        {values.latitude == null && (
          <div className="lf-waiting-hint">
            Setting a precise pin helps customers find this service accurately in
            "nearest to me" search results, and auto-fills the address fields below.
            If skipped, you can still enter your pincode or address manually.
          </div>
        )}
      </div>

      <ModeToggle mode={mode} onChange={handleModeChange} />

      {/* ── PINCODE MODE ── */}
      {mode === 'pincode' && (
        <div className="form-group lf-pincode-group">
          <label className="form-label">
            Pincode *
            {pincodeLoading && <span className="lf-loading"> · Looking up…</span>}
          </label>
          <div className="lf-pincode-wrap">
            <input
              className={`form-input lf-pincode-input ${
                touched.pincode && fieldErrors.pincode ? 'lf-input-error' : ''
              }`}
              placeholder="e.g. 382418"
              maxLength={6}
              value={values.pincode || ''}
              onChange={handlePincodeChange}
              onBlur={() => handleBlur('pincode')}
            />
            {lookupSucceeded && (
              <span className="lf-pincode-tag">
                ✓ {values.city}{values.state ? `, ${values.state}` : ''}
              </span>
            )}
          </div>

          {pincodeError && (
            <div className="lf-pincode-error">⚠ {pincodeError}</div>
          )}

          {touched.pincode && fieldErrors.pincode && !pincodeError && (
            <FieldError msg={fieldErrors.pincode} />
          )}

          {!pincodeError && !fieldErrors.pincode && !lookupSucceeded && (
            <span className="form-hint">
              {!values.pincode
                ? 'Enter 6-digit pincode to auto-fill details'
                : values.pincode.length < 6
                  ? 'Enter all 6 digits to look up location…'
                  : null}
            </span>
          )}

          {lookupSucceeded && (
            <div className="lf-autofill-notice">
              ✓ Location auto-filled from pincode. You can edit the fields below if needed.
            </div>
          )}
        </div>
      )}

      {/* ── MANUAL MODE pincode ── */}
      {mode === 'manual' && (
        <div className="form-group lf-pincode-group">
          <label className="form-label">Pincode</label>
          <input
            className="form-input lf-pincode-input"
            placeholder="e.g. 382418"
            maxLength={10}
            value={values.pincode || ''}
            onChange={e => onChange({
              ...values, pincode: e.target.value.replace(/\D/g, '')
            })}
          />
        </div>
      )}

      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
        <label className="form-label">Address / Street *</label>
        <input
          className={`form-input ${
            touched.address && fieldErrors.address ? 'lf-input-error' : ''
          }`}
          placeholder="e.g. 3rd Floor, Infinity Mall, Link Road"
          value={values.address || ''}
          onChange={e => {
            onChange({ ...values, address: e.target.value });
            clearFieldError('address');
          }}
          onBlur={() => handleBlur('address')}
        />
        {touched.address && <FieldError msg={fieldErrors.address} />}
      </div>

      {/* ── City / State / Country ── */}
      {showLocationFields && (
        <div className="lf-location-fields-grid">
          <div className="form-group">
            <label className="form-label">City *</label>
            <input
              className={`form-input ${
                touched.city && fieldErrors.city ? 'lf-input-error' : ''
              }`}
              placeholder="e.g. Ahmedabad"
              value={values.city || ''}
              onChange={e => {
                onChange({ ...values, city: e.target.value });
                clearFieldError('city');
              }}
              onBlur={() => handleBlur('city')}
            />
            {touched.city && <FieldError msg={fieldErrors.city} />}
          </div>

          <div className="form-group">
            <label className="form-label">State *</label>
            <input
              className={`form-input ${
                touched.state && fieldErrors.state ? 'lf-input-error' : ''
              }`}
              placeholder="e.g. Gujarat"
              value={values.state || ''}
              onChange={e => {
                onChange({ ...values, state: e.target.value });
                clearFieldError('state');
              }}
              onBlur={() => handleBlur('state')}
            />
            {touched.state && <FieldError msg={fieldErrors.state} />}
          </div>

          <div className="form-group">
            <label className="form-label">Country *</label>
            <input
              className={`form-input ${
                touched.country && fieldErrors.country ? 'lf-input-error' : ''
              }`}
              placeholder="e.g. India"
              value={values.country || ''}
              onChange={e => {
                onChange({ ...values, country: e.target.value });
                clearFieldError('country');
              }}
              onBlur={() => handleBlur('country')}
            />
            {touched.country && <FieldError msg={fieldErrors.country} />}
          </div>
        </div>
      )}

      {/* Waiting hint */}
      {mode === 'pincode' && !showLocationFields && !pincodeLoading && (
        <div className="lf-waiting-hint">
          City, state and country will appear here after entering your pincode —
          or drop a pin on the map above to auto-fill everything for you.
        </div>
      )}
    </div>
  );
});

export default LocationFields;