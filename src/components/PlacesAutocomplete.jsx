import { useEffect, useRef } from 'react'
import styles from './PlacesAutocomplete.module.css'

export default function PlacesAutocomplete({ value, onChange, placeholder = 'Location', mapsLoaded, error: fieldError }) {
  const inputRef = useRef(null)
  const autocompleteRef = useRef(null)

  useEffect(() => {
    if (!mapsLoaded || !inputRef.current || autocompleteRef.current) return

    const ac = new window.google.maps.places.Autocomplete(inputRef.current, {
      types: ['geocode', 'establishment'],
    })

    ac.addListener('place_changed', () => {
      const place = ac.getPlace()
      if (place?.formatted_address) {
        onChange(place.formatted_address, place.geometry?.location)
      } else if (place?.name) {
        onChange(place.name, null)
      }
    })

    autocompleteRef.current = ac
  }, [mapsLoaded, onChange])

  return (
    <div className={`${styles.wrapper} ${fieldError ? styles.hasError : ''}`}>
      <span className={styles.pinIcon}>📍</span>
      <input
        ref={inputRef}
        className={styles.input}
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value, null)}
      />
    </div>
  )
}
