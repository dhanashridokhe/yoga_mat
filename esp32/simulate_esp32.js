/**
 * 🧘 ESP32 Simulation Script
 * Pushes simulated pressure sensor telemetry into Firebase Realtime Database
 * so you can test the UI on http://localhost:5173 without physical hardware.
 *
 * Run with: node pose/esp32/simulate_esp32.js
 */

const path = require('path')
const { initializeApp } = require(path.resolve('pose/frontend/node_modules/firebase/app'))
const { getDatabase, ref, set } = require(path.resolve('pose/frontend/node_modules/firebase/database'))
const { getAuth, signInAnonymously } = require(path.resolve('pose/frontend/node_modules/firebase/auth'))

const firebaseConfig = {
  apiKey:      'AIzaSyCZfd9RB8usw6yagNDOZckDsrb-bzcKUIM',
  authDomain:  'smartmat-77b5d.firebaseapp.com',
  databaseURL: 'https://smartmat-77b5d-default-rtdb.firebaseio.com',
  projectId:   'smartmat-77b5d',
}

const app  = initializeApp(firebaseConfig)
const auth = getAuth(app)
const db   = getDatabase(app)

console.log('Authenticating with Firebase...')
signInAnonymously(auth).then(() => {
  console.log('✅ Connected to Firebase Realtime Database: https://smartmat-77b5d-default-rtdb.firebaseio.com')
  console.log('📡 Streaming simulated ESP32 pressure readings every 500ms... (Press Ctrl+C to stop)')

  let step = 0
  setInterval(() => {
    step++
    // Simulate natural breathing / shifting weight pattern (0 - 1023)
    const wave = Math.sin(step * 0.15)
    
    const payload = {
      front: {
        fsr1: Math.round(380 + wave * 120 + (Math.random() * 20 - 10)),
        fsr2: Math.round(360 - wave * 100 + (Math.random() * 20 - 10)),
      },
      middle: {
        // Exchanged middle FSR 1 and FSR 2
        fsr1: Math.round(150 - wave * 40 + (Math.random() * 15 - 7)),
        fsr2: Math.round(140 + wave * 40 + (Math.random() * 15 - 7)),
      },
      back: {
        fsr1: Math.round(450 + wave * 80 + (Math.random() * 25 - 12)),
        fsr2: Math.round(470 - wave * 80 + (Math.random() * 25 - 12)),
      },
    }

    set(ref(db, 'pressure'), payload)
      .then(() => {
        const leftAvg = Math.round((payload.front.fsr1 + payload.middle.fsr1 + payload.back.fsr1) / 3)
        const rightAvg = Math.round((payload.front.fsr2 + payload.middle.fsr2 + payload.back.fsr2) / 3)
        process.stdout.write(`\r[ESP32 Live Stream] Left: ${leftAvg}/1023 | Right: ${rightAvg}/1023 | Front: ${payload.front.fsr1}/${payload.front.fsr2} `)
      })
      .catch((err) => {
        console.error('\nError writing to Firebase:', err.message)
      })
  }, 500)
}).catch((err) => {
  console.error('Firebase Auth Error:', err.message)
})
