const STORAGE_KEY = 'bl_phone_book'

export function getPhoneBook() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
  } catch {
    return {}
  }
}

export function lookupPhone(phone) {
  const book = getPhoneBook()
  return book[normalizePhone(phone)] || null
}

export function savePhone(phone, contact) {
  const book = getPhoneBook()
  book[normalizePhone(phone)] = contact
  localStorage.setItem(STORAGE_KEY, JSON.stringify(book))
}

function normalizePhone(phone) {
  return phone.replace(/\D/g, '')
}
