import { useState, useCallback, useEffect } from 'react'
import styles from './BookingForm.module.css'
import PlacesAutocomplete from './PlacesAutocomplete'
import { useGoogleMaps, getDistanceAndDuration } from '../hooks/useGoogleMaps'
import { lookupPhone, savePhone } from '../services/phoneBook'
import { submitBooking } from '../services/api'

const today = new Date().toISOString().split('T')[0]

function formatDateInput(dateStr) {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  return `${m}/${d}/${y}`
}

function parseDisplayDate(display) {
  const [m, d, y] = display.split('/')
  return `${y}-${m}-${d}`
}

const COUNTRIES = [
  { code: 'US', flag: '🇺🇸', dial: '+1' },
  { code: 'PH', flag: '🇵🇭', dial: '+63' },
  { code: 'GB', flag: '🇬🇧', dial: '+44' },
  { code: 'CA', flag: '🇨🇦', dial: '+1' },
  { code: 'AU', flag: '🇦🇺', dial: '+61' },
]

export default function BookingForm() {
  const { loaded: mapsLoaded, error: mapsError } = useGoogleMaps()

  const [tripType, setTripType] = useState('oneway')
  const [pickupDate, setPickupDate] = useState(today)
  const [pickupTime, setPickupTime] = useState('15:00')
  const [pickupLocType, setPickupLocType] = useState('location')
  const [pickupAddress, setPickupAddress] = useState('')
  const [pickupGeo, setPickupGeo] = useState(null)
  const [dropoffLocType, setDropoffLocType] = useState('location')
  const [dropoffAddress, setDropoffAddress] = useState('')
  const [dropoffGeo, setDropoffGeo] = useState(null)
  const [stops, setStops] = useState([])

  const [country, setCountry] = useState(COUNTRIES[0])
  const [phone, setPhone] = useState('')
  const [knownContact, setKnownContact] = useState(null)
  const [phoneLocked, setPhoneLocked] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [passengers, setPassengers] = useState('')

  const [routeInfo, setRouteInfo] = useState(null)
  const [routeLoading, setRouteLoading] = useState(false)

  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState(null)

  const fullPhone = `${country.dial} ${phone}`.trim()

  // Phone lookup debounced
  useEffect(() => {
    const digits = phone.replace(/\D/g, '')
    if (digits.length < 7) {
      setKnownContact(null)
      setPhoneLocked(false)
      return
    }
    const contact = lookupPhone(fullPhone)
    if (contact) {
      setKnownContact(contact)
      setPhoneLocked(true)
    } else {
      setKnownContact(null)
      setPhoneLocked(false)
    }
  }, [phone, country])

  // Route info whenever both locations set
  useEffect(() => {
    if (!mapsLoaded || !pickupAddress || !dropoffAddress) {
      setRouteInfo(null)
      return
    }
    let cancelled = false
    setRouteLoading(true)
    getDistanceAndDuration(pickupAddress, dropoffAddress)
      .then((info) => { if (!cancelled) setRouteInfo(info) })
      .catch(() => { if (!cancelled) setRouteInfo(null) })
      .finally(() => { if (!cancelled) setRouteLoading(false) })
    return () => { cancelled = true }
  }, [pickupAddress, dropoffAddress, mapsLoaded])

  const handlePickupChange = useCallback((val, geo) => {
    setPickupAddress(val)
    setPickupGeo(geo)
  }, [])

  const handleDropoffChange = useCallback((val, geo) => {
    setDropoffAddress(val)
    setDropoffGeo(geo)
  }, [])

  function addStop() {
    setStops((prev) => [...prev, { address: '', geo: null }])
  }

  function removeStop(idx) {
    setStops((prev) => prev.filter((_, i) => i !== idx))
  }

  function updateStop(idx, val, geo) {
    setStops((prev) => prev.map((s, i) => i === idx ? { address: val, geo } : s))
  }

  function validatePhone(val) {
    return val.replace(/\D/g, '').length >= 7
  }

  function validateEmail(val) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)
  }

  function validate() {
    const e = {}
    if (!pickupDate) e.pickupDate = 'Pickup date is required'
    if (!pickupTime) e.pickupTime = 'Pickup time is required'
    if (!pickupAddress.trim()) e.pickupAddress = 'Pickup location is required'
    if (!dropoffAddress.trim()) e.dropoffAddress = 'Drop-off location is required'
    if (!phone.trim() || !validatePhone(phone)) e.phone = 'Valid phone number is required'
    if (!knownContact && !phoneLocked) {
      if (!firstName.trim()) e.firstName = 'First name is required'
      if (!lastName.trim()) e.lastName = 'Last name is required'
      if (!email.trim()) e.email = 'Email is required'
      else if (!validateEmail(email)) e.email = 'Invalid email address'
    }
    if (!passengers || parseInt(passengers) < 1) e.passengers = 'At least 1 passenger required'
    return e
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSubmitting(true)
    setSubmitError(null)

    const contactInfo = knownContact
      ? { firstName: knownContact.firstName, lastName: knownContact.lastName, email: knownContact.email, phone: fullPhone }
      : { firstName, lastName, email, phone: fullPhone }

    if (!knownContact) {
      savePhone(fullPhone, { firstName, lastName, email })
    }

    const payload = {
      tripType,
      pickup: { date: pickupDate, time: pickupTime, locationType: pickupLocType, address: pickupAddress },
      stops: stops.map((s) => s.address),
      dropoff: { locationType: dropoffLocType, address: dropoffAddress },
      contact: contactInfo,
      passengers: parseInt(passengers),
      routeInfo,
    }

    try {
      await submitBooking(payload)
      setSubmitted(true)
    } catch (err) {
      setSubmitError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div className={styles.card}>
        <div className={styles.successBox}>
          <div className={styles.successIcon}>✅</div>
          <h2 className={styles.successTitle}>Booking Submitted!</h2>
          <p className={styles.successText}>
            Thank you, <strong>{knownContact?.firstName || firstName}</strong>! Your ride has been confirmed.
          </p>
          {routeInfo && (
            <div className={styles.routeChip}>
              📍 {routeInfo.distance} · ⏱ {routeInfo.duration}
            </div>
          )}
          <button className={styles.continueBtn} onClick={() => {
            setSubmitted(false)
            setPhone('')
            setPickupAddress('')
            setDropoffAddress('')
            setPassengers('')
            setFirstName('')
            setLastName('')
            setEmail('')
            setRouteInfo(null)
          }}>
            Book Another Ride
          </button>
        </div>
      </div>
    )
  }

  const displayDate = formatDateInput(pickupDate)

  function handleDisplayDateChange(e) {
    const raw = e.target.value
    // Allow partial typing
    if (/^\d{0,2}\/?(\d{0,2})?\/?\d{0,4}$/.test(raw)) {
      setPickupDate('')
      // Try parse when full
      const parts = raw.replace(/\//g, '-').split('-')
      if (raw.length === 10 && parts.length === 3) {
        const iso = parseDisplayDate(raw)
        if (!isNaN(new Date(iso))) setPickupDate(iso)
      }
    }
  }

  return (
    <div className={styles.card}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>🚗</span>
          <span className={styles.logoText}>BoundlessLimo</span>
        </div>
      </div>

      <h1 className={styles.title}>Let&apos;s get you on your way!</h1>

      {/* Trip type toggle */}
      <div className={styles.tripToggle}>
        <button
          type="button"
          className={`${styles.tripBtn} ${tripType === 'oneway' ? styles.tripBtnActive : ''}`}
          onClick={() => setTripType('oneway')}
        >
          <span className={styles.tripBtnIcon}>➕</span> One-way
        </button>
        <button
          type="button"
          className={`${styles.tripBtn} ${tripType === 'hourly' ? styles.tripBtnActive : ''}`}
          onClick={() => setTripType('hourly')}
        >
          <span className={styles.tripBtnIcon}>⏳</span> Hourly
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        {/* Pickup section */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Pickup</h2>

          <div className={styles.dateTimeRow}>
            {/* Date */}
            <div className={styles.dateField}>
              <div className={`${styles.inputBox} ${errors.pickupDate ? styles.inputBoxError : ''}`}>
                <span className={styles.fieldIcon}>📅</span>
                <input
                  type="date"
                  className={styles.dateInput}
                  value={pickupDate}
                  min={today}
                  onChange={(e) => setPickupDate(e.target.value)}
                />
              </div>
              {errors.pickupDate && <p className={styles.errorMsg}>{errors.pickupDate}</p>}
            </div>

            {/* Time */}
            <div className={styles.timeField}>
              <div className={`${styles.inputBox} ${errors.pickupTime ? styles.inputBoxError : ''}`}>
                <span className={styles.fieldIcon}>🕐</span>
                <input
                  type="time"
                  className={styles.timeInput}
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                />
              </div>
              {errors.pickupTime && <p className={styles.errorMsg}>{errors.pickupTime}</p>}
            </div>
          </div>

          {/* Location/Airport toggle */}
          <LocTypeToggle value={pickupLocType} onChange={setPickupLocType} />

          {pickupLocType === 'location' ? (
            <div className={styles.fieldWrapper}>
              <label className={styles.floatLabel}>Location</label>
              <PlacesAutocomplete
                value={pickupAddress}
                onChange={handlePickupChange}
                placeholder="Enter pickup location"
                mapsLoaded={mapsLoaded}
                error={errors.pickupAddress}
              />
              {errors.pickupAddress && <p className={styles.errorMsg}>{errors.pickupAddress}</p>}
            </div>
          ) : (
            <AirportField
              value={pickupAddress}
              onChange={(v) => handlePickupChange(v, null)}
              error={errors.pickupAddress}
            />
          )}

          {/* Stops */}
          {stops.map((stop, idx) => (
            <div key={idx} className={styles.stopRow}>
              <div className={styles.fieldWrapper} style={{ flex: 1 }}>
                <label className={styles.floatLabel}>Stop {idx + 1}</label>
                <PlacesAutocomplete
                  value={stop.address}
                  onChange={(v, g) => updateStop(idx, v, g)}
                  placeholder={`Stop ${idx + 1}`}
                  mapsLoaded={mapsLoaded}
                />
              </div>
              <button type="button" className={styles.removeStop} onClick={() => removeStop(idx)}>✕</button>
            </div>
          ))}

          <button type="button" className={styles.addStop} onClick={addStop}>
            + Add a stop
          </button>
        </section>

        {/* Drop off section */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Drop off</h2>

          <LocTypeToggle value={dropoffLocType} onChange={setDropoffLocType} />

          {dropoffLocType === 'location' ? (
            <div className={styles.fieldWrapper}>
              <label className={styles.floatLabel}>Location</label>
              <PlacesAutocomplete
                value={dropoffAddress}
                onChange={handleDropoffChange}
                placeholder="Enter drop-off location"
                mapsLoaded={mapsLoaded}
                error={errors.dropoffAddress}
              />
              {errors.dropoffAddress && <p className={styles.errorMsg}>{errors.dropoffAddress}</p>}
            </div>
          ) : (
            <AirportField
              value={dropoffAddress}
              onChange={(v) => handleDropoffChange(v, null)}
              error={errors.dropoffAddress}
            />
          )}

          {/* Route info */}
          {mapsError && (
            <p className={styles.mapsWarning}>⚠️ Maps unavailable — {mapsError}</p>
          )}
          {routeLoading && <p className={styles.routeLoading}>Calculating route…</p>}
          {routeInfo && !routeLoading && (
            <div className={styles.routeInfo}>
              <span>📍 Distance: <strong>{routeInfo.distance}</strong></span>
              <span>⏱ Est. travel time: <strong>{routeInfo.duration}</strong></span>
            </div>
          )}
        </section>

        {/* Contact Information */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Contact Information</h2>

          {/* Phone row */}
          <div className={`${styles.phoneRow} ${errors.phone ? styles.inputBoxError : ''}`}>
            <div className={styles.countrySelect}>
              <select
                value={country.code}
                onChange={(e) => setCountry(COUNTRIES.find((c) => c.code === e.target.value))}
                className={styles.countryDropdown}
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.flag} {c.dial}</option>
                ))}
              </select>
            </div>
            <input
              type="tel"
              className={styles.phoneInput}
              placeholder="Phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          {errors.phone && <p className={styles.errorMsg}>{errors.phone}</p>}

          {/* Greeting or new contact form */}
          {knownContact ? (
            <p className={styles.greeting}>
              👋 Welcome back, <strong>{knownContact.firstName}</strong>!
            </p>
          ) : phone.replace(/\D/g, '').length >= 7 ? (
            <>
              <p className={styles.unknownNotice}>
                We don&apos;t have that phone number on file. Please provide additional contact information.
              </p>
              <div className={styles.nameRow}>
                <div className={styles.fieldWrapper}>
                  <label className={styles.floatLabel}>First name</label>
                  <div className={`${styles.inputBox} ${errors.firstName ? styles.inputBoxError : ''}`}>
                    <span className={styles.fieldIcon}>👤</span>
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder="First name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                    />
                  </div>
                  {errors.firstName && <p className={styles.errorMsg}>{errors.firstName}</p>}
                </div>
                <div className={styles.fieldWrapper}>
                  <label className={styles.floatLabel}>Last name</label>
                  <div className={`${styles.inputBox} ${errors.lastName ? styles.inputBoxError : ''}`}>
                    <span className={styles.fieldIcon}>👤</span>
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder="Last name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                    />
                  </div>
                  {errors.lastName && <p className={styles.errorMsg}>{errors.lastName}</p>}
                </div>
              </div>
              <div className={styles.fieldWrapper}>
                <label className={styles.floatLabel}>Email</label>
                <div className={`${styles.inputBox} ${errors.email ? styles.inputBoxError : ''}`}>
                  <span className={styles.fieldIcon}>@</span>
                  <input
                    type="email"
                    className={styles.textInput}
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                {errors.email && <p className={styles.errorMsg}>{errors.email}</p>}
              </div>
            </>
          ) : null}

          {/* Passengers */}
          <p className={styles.passengerQuestion}>How many passengers are expected for the trip?</p>
          <div className={styles.fieldWrapper}>
            <label className={styles.floatLabel}># Passengers</label>
            <div className={`${styles.inputBox} ${errors.passengers ? styles.inputBoxError : ''}`}>
              <span className={styles.fieldIcon}>#</span>
              <input
                type="number"
                className={styles.textInput}
                placeholder="# Passengers"
                min="1"
                max="20"
                value={passengers}
                onChange={(e) => setPassengers(e.target.value)}
              />
            </div>
            {errors.passengers && <p className={styles.errorMsg}>{errors.passengers}</p>}
          </div>
        </section>

        {submitError && (
          <p className={styles.submitError}>❌ {submitError}</p>
        )}

        <button type="submit" className={styles.continueBtn} disabled={submitting}>
          {submitting ? 'Submitting…' : 'Continue'}
        </button>
      </form>
    </div>
  )
}

function LocTypeToggle({ value, onChange }) {
  return (
    <div className={styles.locToggle}>
      <button
        type="button"
        className={`${styles.locBtn} ${value === 'location' ? styles.locBtnActive : ''}`}
        onClick={() => onChange('location')}
      >
        Location
      </button>
      <button
        type="button"
        className={`${styles.locBtn} ${value === 'airport' ? styles.locBtnActive : ''}`}
        onClick={() => onChange('airport')}
      >
        Airport
      </button>
    </div>
  )
}

function AirportField({ value, onChange, error }) {
  return (
    <div className={styles.fieldWrapper}>
      <label className={styles.floatLabel}>Airport</label>
      <div className={`${styles.inputBox} ${error ? styles.inputBoxError : ''}`}>
        <span className={styles.fieldIcon}>✈️</span>
        <input
          type="text"
          className={styles.textInput}
          placeholder="Airport name or code"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      {error && <p className={styles.errorMsg}>{error}</p>}
    </div>
  )
}
