export async function getDeezer(path) {
  if (!import.meta.env.DEV) throw new Error('Поиск в Deezer доступен при npm run dev')
  const response = await fetch(`/api/deezer${path}`, { signal: AbortSignal.timeout(6500) })
  if (!response.ok) throw new Error('Deezer недоступен')
  return response.json()
}
