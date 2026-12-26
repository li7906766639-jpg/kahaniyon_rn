#!/usr/bin/env bash
# Expo ka naya project banata hai (jo SDK abhi latest hai), phir aapki files uske upar rakhta hai.
# Isse React Native ke packages ke versions apne aap sahi rehte hain.
set -euo pipefail

REPO_NAME="${1:-kahaniyon_rn}"

rm -rf appgen
npx --yes create-expo-app@latest appgen --template blank-typescript --no-install

cd appgen
npm install
npx expo install react-native-svg expo-linear-gradient react-native-safe-area-context @expo/vector-icons @react-native-async-storage/async-storage @react-native-google-signin/google-signin expo-image-picker expo-image expo-speech expo-clipboard expo-splash-screen @react-native-community/netinfo react-dom react-native-web @expo/metro-runtime
cd ..

# Aapki files rakho
rm -f appgen/App.tsx
cp App.tsx appgen/App.tsx
rm -rf appgen/src
cp -r src appgen/src

# App ka icon (K + taaj): repo ke bahar wale page par icon.png aur adaptive-icon.png rakhi ho to wahi icon banega
if [ -f icon.png ]; then
  mkdir -p appgen/assets
  cp icon.png appgen/assets/icon.png
  cp icon.png appgen/assets/splash-icon.png
  if [ -f adaptive-icon.png ]; then
    cp adaptive-icon.png appgen/assets/adaptive-icon.png
  else
    cp icon.png appgen/assets/adaptive-icon.png
  fi
  # Template ki default (safed gola wali) tasveeron ko bhi badal do, chahe unka naam kuch bhi ho
  find appgen/assets -type f -iname '*splash*' -exec cp icon.png {} \;
  echo "app icon lagaya gaya"
else
  echo "ICON NAHI MILA: icon.png aur adaptive-icon.png repo ke pehle page par (App.tsx ke saath) rakho"
fi

# Creator ka content.json (kahaniyan + characters).
# Badi photos alag files me kat kar website ke saath bhejte hain (scripts/split-content.js),
# taaki content.json chhoti rahe aur app khulte hi turant characters dikhein.
if [ -f content.json ]; then
  mkdir -p appgen/public
  node scripts/split-content.js content.json appgen/public src/config.ts \
    || cp content.json appgen/public/content.json
  echo "content.json website me jod di gayi"
fi

# Ladkon ke characters (connect/boys.json) bhi website me jao
if [ -f connect/boys.json ]; then
  mkdir -p appgen/public/connect
  cp connect/boys.json appgen/public/connect/boys.json
  echo "connect/boys.json website me jod di gayi"
fi

# Entry file: hamari App.tsx ko hi chalao
cat > appgen/index.ts <<'TS'
import { registerRootComponent } from 'expo';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';

declare const require: any;

/* App me koi bhi galti aaye to khali safed screen ki jagah galti ka text dikhao. */
function Fail({ title, msg }: { title: string; msg: string }) {
  return React.createElement(
    View,
    { style: { flex: 1, backgroundColor: '#0d0d0f', padding: 24, paddingTop: 60 } },
    React.createElement(
      Text,
      { style: { color: '#ff6b5e', fontSize: 20, fontWeight: '700', marginBottom: 12 } },
      title,
    ),
    React.createElement(
      ScrollView,
      null,
      React.createElement(Text, { selectable: true, style: { color: '#f5f2ee', fontSize: 13 } }, msg),
    ),
  );
}

class Boundary extends React.Component<{ children?: any }, { err: any }> {
  state = { err: null as any };
  static getDerivedStateFromError(err: any) {
    return { err };
  }
  render() {
    if (this.state.err) {
      const e = this.state.err;
      return React.createElement(Fail, {
        title: 'App me ek galti aayi',
        msg: String((e && (e.stack || e.message)) || e),
      });
    }
    return this.props.children;
  }
}

let Root: any;
try {
  const Inner = require('./App').default;
  Root = function Safe() {
    return React.createElement(Boundary, null, React.createElement(Inner));
  };
} catch (e: any) {
  const msg = String((e && (e.stack || e.message)) || e);
  Root = function Broken() {
    return React.createElement(Fail, { title: 'App start nahi ho payi', msg });
  };
}

registerRootComponent(Root);
TS
node -e "const fs=require('fs');const p='appgen/package.json';const j=JSON.parse(fs.readFileSync(p,'utf8'));j.main='index.ts';fs.writeFileSync(p,JSON.stringify(j,null,2));"

# app.json theek karo (naam, android package, web ka raasta)
node - "$REPO_NAME" <<'NODE'
const fs = require('fs');
const repo = process.argv[2];
const p = 'appgen/app.json';
const j = JSON.parse(fs.readFileSync(p, 'utf8'));
const e = j.expo || (j.expo = {});
e.name = 'Kahaniyon';
e.slug = 'kahaniyon';
e.web = Object.assign({}, e.web, { bundler: 'metro', output: 'single' });
e.experiments = Object.assign({}, e.experiments, { baseUrl: '/' + repo });
e.android = Object.assign({}, e.android, { package: 'com.kahaniyon.app' });
// Google login ke liye google-services.json (repo me android/app/ ya pehle page par ho to).
// Sirf tab lagti hai jab uske andar package naam com.kahaniyon.app ho, warna build ruk jata.
try {
  const gsPath = ['android/app/google-services.json', 'google-services.json'].find((f) => fs.existsSync(f));
  if (gsPath) {
    const g = JSON.parse(fs.readFileSync(gsPath, 'utf8'));
    const pk = (g.client || []).map(
      (cl) => cl.client_info && cl.client_info.android_client_info && cl.client_info.android_client_info.package_name,
    );
    const names = pk.filter(Boolean);
    if (names.length) {
      // Firebase me jis package naam se app banayi hai wahi app ka package ban jata hai (warna Google login nahi chalta)
      const want = names.indexOf('com.kahaniyon.app') >= 0 ? 'com.kahaniyon.app' : names[0];
      e.android.package = want;
      fs.copyFileSync(gsPath, 'appgen/google-services.json');
      e.android.googleServicesFile = './google-services.json';
      console.log('google-services.json lagayi gayi (' + gsPath + '), app ka package: ' + want);
    } else {
      console.log('GOOGLE-SERVICES NAHI LAGAYI: file me koi android package naam nahi mila');
    }
  } else {
    console.log('google-services.json nahi mili');
  }
} catch (err) {
  console.log('google-services.json padhne me galti: ' + err.message);
}
// App icon aur pehla (icon wala) splash parda: repo me icon.png ho tabhi
if (fs.existsSync('icon.png')) {
  e.icon = './assets/icon.png';
  e.android.adaptiveIcon = Object.assign({}, e.android.adaptiveIcon || {}, {
    foregroundImage: './assets/adaptive-icon.png',
    backgroundColor: '#070914',
  });
  let hasSplashPlugin = false;
  e.plugins = (e.plugins || []).map((pl) => {
    const nm = Array.isArray(pl) ? pl[0] : pl;
    if (nm === 'expo-splash-screen') {
      hasSplashPlugin = true;
      return ['expo-splash-screen', Object.assign({}, Array.isArray(pl) ? pl[1] : {}, {
        image: './assets/splash-icon.png',
        imageWidth: 200,
        backgroundColor: '#0d0d0d',
      })];
    }
    return pl;
  });
  if (!hasSplashPlugin || e.splash) {
    e.splash = Object.assign({}, e.splash, {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#0d0d0d',
    });
  }
}
e.plugins = (e.plugins || []).concat([['@react-native-google-signin/google-signin', { iosUrlScheme: 'com.googleusercontent.apps.kahaniyon' }]]);
fs.writeFileSync(p, JSON.stringify(j, null, 2));
NODE

echo "Project taiyaar: appgen/"
