import { createContext, useContext, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { getVibeColor, getVibeGlow, colors } from './theme';

const SkinVibeContext = createContext({
  vibeColor: colors.accent,
  vibeGlow: colors.accentGlow,
  score: null,
});

export function SkinVibeProvider({ children }) {
  const { profile } = useAuth();
  const score = profile?.overallScore ?? null;

  const value = useMemo(() => ({
    vibeColor: getVibeColor(score),
    vibeGlow: getVibeGlow(score),
    score,
  }), [score]);

  return (
    <SkinVibeContext.Provider value={value}>
      {children}
    </SkinVibeContext.Provider>
  );
}

export function useVibe() {
  return useContext(SkinVibeContext);
}
