#!/bin/sh
# Rebuild vendor/firebase/firebase.js: the parts of the Firebase SDK the app uses, as one ES module.
set -e
VERSION=${1:-13.4.0}
DIR=$(mktemp -d)
cd "$DIR"
npm init -y >/dev/null
npm i -q "firebase@$VERSION" esbuild
cat > entry.js <<'JS'
export {initializeApp, deleteApp} from "firebase/app"
export {initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence,
    createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged,
    updatePassword, deleteUser, connectAuthEmulator} from "firebase/auth"
export {getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
    collection, query, where, orderBy, limit, writeBatch, runTransaction, serverTimestamp, Timestamp} from "firebase/firestore/lite"
JS
cd - >/dev/null
npx --prefix "$DIR" esbuild "$DIR/entry.js" --bundle --format=esm --minify --legal-comments=eof \
    --target=es2020 --outfile=vendor/firebase/firebase.js
echo "Built vendor/firebase/firebase.js with Firebase $VERSION. Bump VERSION in sw.js."
