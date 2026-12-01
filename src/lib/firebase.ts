import { initializeApp, getApps } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { doc, getDocFromServer, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from 'firebase/firestore'
import firebaseConfig from '../../firebase-applet-config.json'

const envApiKey = (import.meta.env.VITE_FIREBASE_API_KEY as string) || ''
const envProjectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID as string) || ''
const envDatabaseId = (import.meta.env.VITE_FIREBASE_DATABASE_ID as string) || ''
const useEnvProject = Boolean(envApiKey && envProjectId)
const projectId = envProjectId || firebaseConfig.projectId

const cfg = {
  apiKey: envApiKey || firebaseConfig.apiKey,
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string) || firebaseConfig.authDomain,
  projectId,
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string) || firebaseConfig.appId,
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string) || firebaseConfig.messagingSenderId,
  firestoreDatabaseId:
    envDatabaseId || (useEnvProject && projectId !== firebaseConfig.projectId ? '' : firebaseConfig.firestoreDatabaseId),
}

export const configured = Boolean(cfg.apiKey && cfg.projectId && cfg.appId)

const app = configured ? initializeApp(cfg) : null
export const auth = (app ? getAuth(app) : null) as Auth
export const db = (app
  ? initializeFirestore(
      app,
      { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) },
      cfg.firestoreDatabaseId || undefined,
    )
  : null) as Firestore

async function testConnection() {
  if (!db) return
  try {
    await getDocFromServer(doc(db, 'test', 'connection'))
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.')
    }
  }
}
void testConnection()

// تطبيق ثانوي لإنشاء حسابات الموظفين دون تسجيل خروج المالك
export function secondaryAuth(): Auth {
  const existing = getApps().find((a) => a.name === 'secondary')
  return getAuth(existing ?? initializeApp(cfg, 'secondary'))
}
