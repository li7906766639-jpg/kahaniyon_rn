#!/usr/bin/env bash
# Expo ka naya project banata hai (jo SDK abhi latest hai), phir aapki files uske upar rakhta hai.
# Isse React Native ke packages ke versions apne aap sahi rehte hain.
set -euo pipefail

REPO_NAME="${1:-kahaniyon_rn}"

rm -rf appgen
npx --yes create-expo-app@latest appgen --template blank-typescript --no-install

cd appgen
npm install
npx expo install react-native-svg expo-linear-gradient react-native-safe-area-context @expo/vector-icons @react-native-async-storage/async-storage @react-native-google-signin/google-signin expo-image-picker expo-image react-dom react-native-web @expo/metro-runtime
cd ..

# Aapki files rakho
rm -f appgen/App.tsx
cp App.tsx appgen/App.tsx
rm -rf appgen/src
cp -r src appgen/src

# Entry file: hamari App.tsx ko hi chalao
cat > appgen/index.ts <<'TS'
import { registerRootComponent } from 'expo';
import App from './App';

registerRootComponent(App);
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
