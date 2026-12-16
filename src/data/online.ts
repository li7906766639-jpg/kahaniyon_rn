import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';

/* Internet chal raha hai ya nahi. App bina internet ke nahi chalti, isliye ye zaroori hai.
   - Shuru me pehli jaanch turant lagti hai (offline ho to seedha Offline screen).
   - Baad me net thodi der (1.2 second) ke liye jaye (jaise wifi se data par badalna) to screen nahi badalti,
     lagataar band rahe tabhi Offline screen aati hai. Net wapas aate hi screen turant hat jati hai. */

const WAIT_MS = 1200;

export function useOnline(): boolean {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let alive = true;
    let timer: any = null;

    const clear = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const apply = (connected: boolean | null | undefined, instant: boolean) => {
      if (!alive) return;
      if (connected !== false) {
        clear();
        setOnline(true);
        return;
      }
      if (instant) {
        clear();
        setOnline(false);
        return;
      }
      if (!timer) {
        timer = setTimeout(() => {
          timer = null;
          if (alive) setOnline(false);
        }, WAIT_MS);
      }
    };

    NetInfo.fetch()
      .then((s) => apply(s.isConnected, true))
      .catch(() => {});
    const unsub = NetInfo.addEventListener((s) => apply(s.isConnected, false));

    return () => {
      alive = false;
      clear();
      unsub();
    };
  }, []);

  return online;
}
