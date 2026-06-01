import { useEffect, useState } from 'react'

let loadPromise = null

function loadScript(apiKey) {
  if (loadPromise) return loadPromise
  if (window.google?.maps?.places) {
    loadPromise = Promise.resolve()
    return loadPromise
  }
  loadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`
    script.async = true
    script.defer = true
    script.onload = resolve
    script.onerror = () => reject(new Error('Google Maps failed to load'))
    document.head.appendChild(script)
  })
  return loadPromise
}

export function useGoogleMaps() {
  const [loaded, setLoaded] = useState(() => Boolean(window.google?.maps?.places))
  const [error, setError] = useState(null)

  useEffect(() => {
    if (loaded) return
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
    if (!apiKey || apiKey === 'YOUR_GOOGLE_MAPS_API_KEY') {
      setError('No Google Maps API key configured.')
      return
    }
    loadScript(apiKey)
      .then(() => setLoaded(true))
      .catch((err) => setError(err.message))
  }, [])

  return { loaded, error }
}

export async function getDistanceAndDuration(origin, destination) {
  return new Promise((resolve, reject) => {
    if (!window.google) return reject(new Error('Google Maps not loaded'))

    const service = new window.google.maps.DistanceMatrixService()
    service.getDistanceMatrix(
      {
        origins: [origin],
        destinations: [destination],
        travelMode: window.google.maps.TravelMode.DRIVING,
        unitSystem: window.google.maps.UnitSystem.IMPERIAL,
      },
      (response, status) => {
        if (status !== 'OK') return reject(new Error(status))
        const element = response.rows[0]?.elements[0]
        if (!element || element.status !== 'OK') return reject(new Error('No route found'))
        resolve({
          distance: element.distance.text,
          duration: element.duration.text,
        })
      }
    )
  })
}
