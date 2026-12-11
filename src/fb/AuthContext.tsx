import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import * as R from './rest';

export type User = { uid: string; email: string };

type Ctx = {
  ready: boolean;
  user: User | null;
  coins: number | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signInGoogle: (kind: R.GoogleKind, token: string) => Promise<{ displayName: string }>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  getToken: () => Promise<string | null>;
  refreshCoins: () => Promise<void>;
  spend: (amount: number) => Promise<void>;
};

const KEY = 'kc.session.v1';

export const AuthCtx = createContext<Ctx>({
  ready: false,
  user: null,
  coins: null,
  signIn: async () => {},
  signUp: async () => {},
  signInGoogle: async () => ({ displayName: '' }),
  resetPassword: async () => {},
  signOut: async () => {},
  getToken: async () => null,
  refreshCoins: async () => {},
  spend: async () => {},
});

export const useAuth = (): Ctx => useContext(AuthCtx);

export function AuthProvider({
  children,
  onToast,
}: {
  children: React.ReactNode;
  onToast: (msg: string) => void;
}) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [coins, setCoins] = useState<number | null>(null);
  const sessionRef = useRef<R.Session | null>(null);
  const toastRef = useRef(onToast);
  toastRef.current = onToast;

  const persist = async (s: R.Session | null) => {
    try {
      if (s) await AsyncStorage.setItem(KEY, JSON.stringify(s));
      else await AsyncStorage.removeItem(KEY);
    } catch (e) {
      // ignore
    }
  };

  const clear = useCallback(async () => {
    sessionRef.current = null;
    setUser(null);
    setCoins(null);
    await persist(null);
  }, []);

  const getToken = useCallback(async (): Promise<string | null> => {
    const s = sessionRef.current;
    if (!s) return null;
    if (Date.now() < s.expiresAt - 120000) return s.idToken;
    try {
      const n = await R.refreshSession(s);
      sessionRef.current = n;
      await persist(n);
      return n.idToken;
    } catch (e) {
      if (
        e instanceof R.FbError &&
        ['TOKEN_EXPIRED', 'INVALID_REFRESH_TOKEN', 'USER_NOT_FOUND', 'USER_DISABLED'].indexOf(e.code) >= 0
      ) {
        await clear();
        return null;
      }
      return s.idToken; // network gaya hoga, purana token try karo
    }
  }, [clear]);

  const refreshCoins = useCallback(async () => {
    const s = sessionRef.current;
    if (!s) return;
    try {
      const tok = await getToken();
      if (!tok) return;
      const c = await R.getUserCoins(s.uid, tok);
      if (c !== null) {
        setCoins(c);
        return;
      }
      // naya user: welcome coins
      let wc = R.WELCOME_COINS;
      try {
        const st = await R.getDoc('app/settings', tok);
        const w = Number(st && st.welcomeCoins);
        if (Number.isFinite(w) && w >= 0 && w <= 100000) wc = Math.floor(w);
      } catch (e) {
        // default
      }
      await R.createUserDoc(s.uid, wc, tok);
      setCoins(wc);
      toastRef.current(
        'Swagat hai! ' + wc + ' free coins mile (' + Math.floor(wc / R.COIN_COST) + ' messages)',
      );
    } catch (e) {
      // network slow hai, agli baar phir koshish
    }
  }, [getToken]);

  const start = useCallback(
    async (s: R.Session) => {
      sessionRef.current = s;
      setUser({ uid: s.uid, email: s.email });
      await persist(s);
      refreshCoins();
    },
    [refreshCoins],
  );

  // App khulte hi purana login wapas lo
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const s = JSON.parse(raw) as R.Session;
          if (s && s.uid && s.refreshToken && alive) {
            sessionRef.current = s;
            setUser({ uid: s.uid, email: s.email });
            refreshCoins();
          }
        }
      } catch (e) {
        // ignore
      }
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [refreshCoins]);

  // Coins ko thodi thodi der me dobara padho
  useEffect(() => {
    if (!user) return;
    const t = setInterval(refreshCoins, 20000);
    return () => clearInterval(t);
  }, [user, refreshCoins]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      await start(await R.signInEmail(email.trim(), password));
    },
    [start],
  );
  const signUp = useCallback(
    async (email: string, password: string) => {
      await start(await R.signUpEmail(email.trim(), password));
    },
    [start],
  );
  const signInGoogle = useCallback(
    async (kind: R.GoogleKind, token: string) => {
      const r = await R.signInWithGoogle(kind, token);
      await start(r.session);
      return { displayName: r.displayName };
    },
    [start],
  );
  const resetPassword = useCallback(async (email: string) => {
    await R.sendPasswordReset(email.trim());
  }, []);
  const signOut = useCallback(async () => {
    await clear();
  }, [clear]);

  const spend = useCallback(
    async (amount: number) => {
      const s = sessionRef.current;
      if (!s) return;
      setCoins((c) => (c == null ? c : Math.max(0, c - amount)));
      try {
        const tok = await getToken();
        if (tok) await R.spendCoinsRest(s.uid, amount, tok);
      } catch (e) {
        refreshCoins();
      }
    },
    [getToken, refreshCoins],
  );

  const value = useMemo(
    () => ({ ready, user, coins, signIn, signUp, signInGoogle, resetPassword, signOut, getToken, refreshCoins, spend }),
    [ready, user, coins, signIn, signUp, signInGoogle, resetPassword, signOut, getToken, refreshCoins, spend],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
