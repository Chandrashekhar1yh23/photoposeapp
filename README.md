# AI Pose Guide App

AI Pose Guide is a full-stack, AI-powered web application that helps users strike the perfect pose. By analyzing the background scene and using real-time machine learning inference, the app suggests contextually appropriate poses and provides real-time coaching directly from the browser.

The application features a modern React (Vite) frontend with a Python FastAPI backend for advanced scene classification and analytics.

---

## 🌟 Features

- **Real-Time Pose Coaching**: Uses the webcam to detect body keypoints and provides a live augmented reality (AR) overlay of the target posture.
- **Scene Classification**: Analyzes your environment (e.g., indoor, beach, city) using a TensorFlow.js MobileNetV2 model or server-side fallback.
- **Pose Matching Engine**: Calculates the cosine similarity of keypoints to give you a real-time matching score.
- **Auto-Capture**: Hands-free countdown timer automatically captures your perfect pose when you are ready.
- **Analytics & History**: Track your practice sessions, best scores, and most used poses over time.

---

## 📁 Project Structure

```text
photo pose app/
├── frontend/             # React + Vite web application
│   ├── src/              # React components, pages, and ML logic
│   └── public/           # Static assets
└── backend/              # Python FastAPI server
    ├── main.py           # API Endpoints
    ├── models.py         # SQLAlchemy & Pydantic models
    ├── pose_matcher.py   # Server-side matching logic
    └── scene_classifier.py # Server-side MobileNetV2
```

---

## 🚀 Step-by-Step Setup Instructions

This project requires both the **Frontend** and **Backend** servers to be running simultaneously to work fully. Follow the steps below carefully.

### Prerequisites

Ensure you have the following installed on your machine:
- **Node.js** (v18 or newer recommended)
- **Python** (v3.8 or newer)
- **Git** (optional)

---

### Step 1: Set Up and Run the Backend (FastAPI)

The backend powers data persistence, analytics, and complex server-side model inferences.

1. **Open a terminal** and navigate to the `backend` directory:
   ```bash
   cd "backend"
   ```

2. **Create a Python Virtual Environment**:
   ```bash
   # On Windows
   python -m venv venv
   venv\Scripts\activate

   # On macOS/Linux
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Environment Variables**:
   Copy the example environment file.
   ```bash
   # On Windows
   copy .env.example .env

   # On macOS/Linux
   cp .env.example .env
   ```

5. **Start the Backend Server**:
   ```bash
   python main.py
   ```
   *(Alternatively, run `uvicorn main:app --reload --port 8000`)*

   > ✅ The backend should now be running at **http://localhost:8000**
   > You can view the API documentation at **http://localhost:8000/docs**

---

### Step 2: Set Up and Run the Frontend (React + Vite)

The frontend is a progressive web application build with modern React.

1. **Open a NEW terminal window** (keep the backend terminal running).
2. **Navigate to the `frontend` directory**:
   ```bash
   cd "frontend"
   ```

3. **Install Node Modules**:
   ```bash
   npm install
   ```

4. **Start the Development Server**:
   ```bash
   npm run dev
   ```

   > ✅ The frontend should now be running at **http://localhost:5173** (or the port specified in your terminal).

---

### Step 3: Accessing the Application

1. Open your web browser (Chrome or Edge recommended for best camera access).
2. Navigate to **http://localhost:5173**.
3. Accept the browser permissions to use your camera.
4. Enjoy AI-guided posing! 📸

---

## 🔧 Troubleshooting

- **"Cannot access camera" / "Permission Denied"**: Make sure no other apps are currently using your webcam, and ensure you clicked "Allow" when the browser asked for camera permissions.
- **Backend Error: `ModuleNotFoundError`**: Ensure you have activated your virtual environment before running `pip install -r requirements.txt` and `python main.py`.
- **Backend Model Download Time**: The very first time the backend receives a scene classification request, it may take 5-10 seconds to respond as it downloads the MobileNetV2 ML weights. Subsequent requests will be very fast.
- **Frontend can't reach backend**: Make sure your backend is running on `http://localhost:8000`. If you changed the port, you will need to update the `VITE_API_BASE_URL` in the frontend setup.

---
**Have suggestions or ideas for improvement? Feel free to share your feedback or open an issue.**


## 🛠️ Built With

- **Frontend**: [React JS](https://reactjs.org/), [Vite](https://vitejs.dev/), [TensorFlow.js PoseDetection](https://github.com/tensorflow/tfjs-models/tree/master/pose-detection)
- **Backend**: [Python](https://www.python.org/), [FastAPI](https://fastapi.tiangolo.com/), [SQLAlchemy](https://www.sqlalchemy.org/), [TensorFlow CPU](https://www.tensorflow.org/)
