#!/usr/bin/env bash
# Expo ka naya project banata hai (jo SDK abhi latest hai), phir aapki files uske upar rakhta hai.
# Isse React Native ke packages ke versions apne aap sahi rehte hain.
set -euo pipefail

REPO_NAME="${1:-kahaniyon_rn}"

rm -rf appgen
npx --yes create-expo-app@latest appgen --template blank-typescript --no-install

cd appgen
npm install
npx expo install react-native-svg expo-linear-gradient react-native-safe-area-context @expo/vector-icons @react-native-async-storage/async-storage @react-native-google-signin/google-signin expo-image-picker expo-image expo-speech @react-native-community/netinfo react-dom react-native-web @expo/metro-runtime
cd ..

# Aapki files rakho
rm -f appgen/App.tsx
cp App.tsx appgen/App.tsx
rm -rf appgen/src
cp -r src appgen/src

# Creator ka content.json (kahaniyan + characters).
# Badi photos alag files me kat kar website ke saath bhejte hain (scripts/split-content.js),
# taaki content.json chhoti rahe aur app khulte hi turant characters dikhein.
if [ -f content.json ]; then
  mkdir -p appgen/public
  node scripts/split-content.js content.json appgen/public src/config.ts \
    || cp content.json appgen/public/content.json
  echo "content.json website me jod di gayi"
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
e.plugins = (e.plugins || []).concat([['@react-native-google-signin/google-signin', { iosUrlScheme: 'com.googleusercontent.apps.kahaniyon' }]]);
fs.writeFileSync(p, JSON.stringify(j, null, 2));
NODE

echo "Project taiyaar: appgen/"
