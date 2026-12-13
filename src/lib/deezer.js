export async function getDeezer(path) {
  const response = await fetch(`/api/deezer${path}`, { signal: AbortSignal.timeout(6500) })
  if (!response.ok) throw new Error('Deezer недоступен')
  return response.json()
}
