# SmartYoga AI — Real-Time Yoga Posture Correction & IoT Smart Mat Studio

SmartYoga AI is a full-stack, edge-computing wellness web application that combines real-time 3D skeleton tracking, kinematic neural pose classification, dynamic voice coaching, and ESP32 IoT smart mat pressure telemetry directly in the browser.

---

## Key Features

1. **High-Accuracy Edge Pose Detection & Classification**
   - Uses **MediaPipe PoseLandmarker** (33-point 3D skeleton) paired with a **158-dimensional kinematic MLP** (`weights.json` — 132 hip-centered, torso-scaled landmarks + 16 3D anatomical joint angles + 10 scale-invariant distance ratios).
   - **8-Frame Rolling Buffer & Physical Stillness Gating:** Eliminates classification flicker and waits for physical stability before declaring accuracy.
   - **Live HUD Display:** Shows the detected pose name and real-time `0–100%` alignment accuracy directly over the video viewport.

2. **Live Camera + Smart Mat Accuracy Fusion**
   - Computes real-time joint angles against target biomechanical ranges for each pose.
   - Subscribes to live **Firebase Realtime Database** (`/pressure`) telemetry from the 6-zone ESP32 FSR yoga mat and blends joint-angle accuracy with bilateral weight balance.

3. **Dynamic Real-Time Voice Coach (English & मराठी)**
   - Live kinematic feedback engine (`dynamicVoiceCoach.ts`) generates concise 1-sentence cues from signed directional joint errors, hip sway velocity, mat weight shifts, and progress deltas.
   - Non-blocking Web Speech API (`speechSynthesis`) with a 4-second cooldown, triggered only when movement or alignment changes.

4. **Zen Space & Yoga Journey**
   - **Zen Space:** Animated nature scenes (Misty Forest, Alpine Peaks, Ocean Shore), Web Audio API ambient soundscapes, customizable Inhale/Hold/Exhale breathing rhythms, quotes, and fullscreen mode.
   - **Yoga Journey:** Gamified achievement gallery (*First Session*, *Yoga Explorer*, *5-Day Streak*, *Precision Form*, *Mat Equilibrium*, *Zen Master*) and timeline backed by `localStorage` and genuine saved sessions.

5. **9 Classical Asanas Curriculum**
   - **Standing:** Goddess Pose (*Utkata Konasana*), Tree Pose (*Vrksasana*), Warrior II (*Virabhadrasana II*)
   - **Sitting:** Half Spinal Twist (*Ardha Matsyendrasana*), Bound Angle (*Baddha Konasana*), Staff Pose (*Dandasana*), Lotus Pose (*Padmasana*)
   - **Floor:** Downward-Facing Dog (*Adho Mukha Svanasana*), Plank Pose (*Phalakasana*)

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Computer Vision & ML:** `@mediapipe/tasks-vision`, Python / TensorFlow / Keras / scikit-learn (158-dim Kinematic MLP)
- **IoT & Cloud Sync:** Firebase Realtime Database + Anonymous Auth (`smartmat-77b5d`), ESP32 6-channel FSR Mat
- **Backend API:** Node.js + Express (`Yogamat-backend`)

---

## Local Development

```bash
# Install frontend dependencies
cd frontend
npm install

# Start Vite dev server (http://localhost:5173)
npm run dev
```

Set `VITE_BACKEND_URL` in your environment (or Vercel Project Settings) to point to your deployed Render backend URL (defaults to `http://localhost:5000` locally).

---

## Deployment (Vercel)

- **Repository:** `https://github.com/dhanashridokhe/yoga_mat`
- **Root Directory:** `frontend` (or leave blank to use `vercel.json`)
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
