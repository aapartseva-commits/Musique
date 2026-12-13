import { EMPTY_ARR, KEYS, useStored } from '../lib/storage.js'

export { currentProfileId } from '../lib/storage.js'
export {
  currentProfile, LOGIN_ERRORS, needsPasswordSetup, parseLogin, signIn, signOut, switchAccount, upgradeStoredPasswords,
} from '../lib/profiles.js'

export function useCurrentProfileId() {
  return useStored(KEYS.currentProfile, null)[0]
}

export function useProfiles() {
  return useStored(KEYS.profiles, EMPTY_ARR)[0]
}

export function useCurrentProfile() {
  const profileId = useCurrentProfileId()
  return useProfiles().find((profile) => profile.id === profileId)
}

export function useSignedInProfiles() {
  const profiles = useProfiles()
  const currentId = useCurrentProfileId()
  const [accounts] = useStored(KEYS.accounts, null)
  const ids = accounts ?? (currentId ? [currentId] : EMPTY_ARR)
  const signedIn = ids.map((id) => profiles.find((profile) => profile.id === id)).filter(Boolean)
  return { currentId, signedIn }
}
