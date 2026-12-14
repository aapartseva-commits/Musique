import { isCurrentSession, journalClient } from './accounts.js'

export function ownerTable(identity, name) {
  return journalClient(identity).from(name)
}

export async function result(request) {
  const { data, error } = await request
  if (error) throw error
  return data
}

export async function rows(identity, name, columns, order, filter = (query) => query, shared = false) {
  const items = []
  const size = 500
  for (let offset = 0; ; offset += size) {
    let query = ownerTable(identity, name).select(columns)
    if (!shared) query = query.eq('user_id', identity.user.id)
    for (const column of order) query = query.order(column)
    const page = await result(filter(query).range(offset, offset + size - 1))
    items.push(...page)
    if (page.length < size) return items
  }
}

export function describeLoadError(error) {
  if (['PGRST205', 'PGRST202', '42P01', '42501'].includes(error?.code)) {
    return 'Дневник недоступен. Проверьте, что схема Musique применена в Supabase.'
  }
  return 'Не удалось загрузить дневник. Проверьте подключение и попробуйте снова.'
}

export function assertActive(identity) {
  if (!isCurrentSession(identity)) throw new Error('Войдите в Musique снова.')
}
