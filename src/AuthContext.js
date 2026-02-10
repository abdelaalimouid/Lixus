import { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadToken, setToken, getProfile } from './api';

const AuthContext = createContext({
  user: null,
  profile: null,
  ready: false,
  signIn: async () => {},
  signOut: async () => {},
  setProfile: () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        await loadToken();
        const stored = await AsyncStorage.getItem('lixus_auth');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.user) setUser(parsed.user);
          if (parsed.profile) setProfile(parsed.profile);
        }
      } catch (e) {
        console.warn('Failed to restore auth:', e);
      }
      setReady(true);
    })();
  }, []);

  async function signIn(token, userData, hasProfile) {
    setToken(token);
    setUser(userData);

    let prof = null;
    if (hasProfile) {
      const profRes = await getProfile();
      if (profRes.ok) prof = profRes.data;
    }
    setProfile(prof);

    await AsyncStorage.setItem('lixus_auth', JSON.stringify({
      user: userData,
      profile: prof,
    }));

    return { ok: true };
  }

  async function signOut() {
    setToken(null);
    setUser(null);
    setProfile(null);
    await AsyncStorage.multiRemove(['lixus_auth', 'lixus_token', 'lixus_session']);
  }

  async function updateProfile(prof) {
    setProfile(prof);
    const stored = await AsyncStorage.getItem('lixus_auth');
    const parsed = stored ? JSON.parse(stored) : {};
    parsed.profile = prof;
    await AsyncStorage.setItem('lixus_auth', JSON.stringify(parsed));
  }

  return (
    <AuthContext.Provider value={{ user, profile, ready, signIn, signOut, setProfile: updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
