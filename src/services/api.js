const MOCK_API_URL = import.meta.env.VITE_MOCK_API_URL || 'https://jsonplaceholder.typicode.com/posts'

export async function submitBooking(payload) {
  const response = await fetch(MOCK_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new Error(`Submission failed: ${response.status}`)
  }

  return response.json()
}
