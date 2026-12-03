import { ref, computed } from 'vue'
import { fetchToken, fetchUser } from '../api/fdpApi'
import { isOperationOffered } from '../api/apiDocs'
import { setAuthToken } from '../api/fetchUtils'

// Mirrors UserDTO from the backend; role values come from the UserRole enum: ADMIN, USER.
export type User = {
  uuid: string
  firstName: string
  lastName: string
  email: string
  role: string
}

const SESSION_TOKEN_KEY = 'fdp_token'
const SESSION_EMAIL_KEY = 'fdp_email'

// Singleton auth state — shared across all components
const token = ref<string | null>(sessionStorage.getItem(SESSION_TOKEN_KEY))
const userEmail = ref<string | null>(sessionStorage.getItem(SESSION_EMAIL_KEY))
const user = ref<User | null>(null)
const isLoggedIn = computed(() => token.value !== null)
const isAdmin = computed(() => user.value?.role === 'ADMIN')

setAuthToken(token.value)

/** Drives the "Edit profile" affordance; the /users/current route guard checks the same operation. */
export const getUserCurrentAvailable = computed(() => isOperationOffered('getUserCurrent'))

/**
 * Drives the login button; the /login route guard checks the same operation, i.e. whether this
 * FDP's api-docs advertise token-based login.
 */
export const loginAvailable = computed(() => isOperationOffered('generateToken'))

function clearSession() {
  token.value = null
  userEmail.value = null
  user.value = null
  sessionStorage.removeItem(SESSION_TOKEN_KEY)
  sessionStorage.removeItem(SESSION_EMAIL_KEY)
  setAuthToken(null)
}

/** Resolves once the current user is loaded for an existing session; app mounting waits on this. */
export const authReady: Promise<void> = (async () => {
  if (!token.value) return
  try {
    user.value = (await fetchUser()) as User
  } catch {
    clearSession()
  }
})()

export function useAuth() {
  async function login(email: string, password: string): Promise<void> {
    const newToken = await fetchToken(email, password)
    setAuthToken(newToken)
    try {
      const currentUser = (await fetchUser()) as User
      token.value = newToken
      userEmail.value = email
      user.value = currentUser
      sessionStorage.setItem(SESSION_TOKEN_KEY, newToken)
      sessionStorage.setItem(SESSION_EMAIL_KEY, email)
    } catch (err) {
      clearSession()
      throw err
    }
  }

  function logout() {
    clearSession()
  }

  /** Updates the cached current user after /users/current profile edits. */
  function updateCurrentUser(updated: User) {
    user.value = updated
    userEmail.value = updated.email
    sessionStorage.setItem(SESSION_EMAIL_KEY, updated.email)
  }

  return {
    token,
    userEmail,
    user,
    isLoggedIn,
    isAdmin,
    login,
    logout,
    updateCurrentUser,
  }
}
