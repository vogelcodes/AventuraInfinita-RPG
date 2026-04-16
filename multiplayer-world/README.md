# Multiplayer RPG World

## Setup

### Backend (Server)
1. Open a terminal in `multiplayer-world/server`.
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the server:
   ```bash
   uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```

### Frontend (Client)
1. Open a terminal in `multiplayer-world/client`.
2. Install dependencies (if not already done):
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```

## How to Play
1. Open `http://localhost:5173` in multiple browser tabs or windows.
2. You will appear as a colored circle ("H").
3. Use WASD or Arrow keys to move.
4. Movement is synchronized across all connected clients in real-time.
