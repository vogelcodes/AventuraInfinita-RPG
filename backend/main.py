from fastapi import FastAPI, HTTPException, Body, UploadFile, File
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Optional
from pydantic import BaseModel
import os
import shutil
import uuid

from models import Hero, HeroCreate, ActionResult, ActionType, Die, Adventure
from game_engine import engine
from llm_client import generate_adventure_text, generate_dm_narration, parse_adventure_from_text, generate_adventure_with_gemini

app = FastAPI(title="Aventura Infinita RPG")

# Setup Uploads
UPLOAD_DIR = "data/uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

# CORS for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- HERO ENDPOINTS ---
@app.get("/api/heroes", response_model=List[Hero])
async def list_heroes():
    return engine.list_heroes()

@app.post("/api/heroes", response_model=Hero)
async def create_hero(hero_data: HeroCreate):
    data = hero_data.model_dump()
    # Initialize current values to max values
    data['current_hp'] = data.get('max_hp', 10)
    data['current_ap'] = data.get('max_ap', 3)
    hero = Hero(**data)
    engine.save_hero(hero)
    return hero

@app.put("/api/heroes/{hero_id}", response_model=Hero)
async def update_hero(hero_id: str, hero_data: Hero):
    if hero_id != hero_data.id:
        raise HTTPException(status_code=400, detail="ID mismatch")
    engine.save_hero(hero_data)
    return hero_data

@app.delete("/api/heroes/{hero_id}")
async def delete_hero(hero_id: str):
    engine.delete_hero(hero_id)
    return {"status": "deleted"}

@app.get("/api/adventures", response_model=List[Adventure])
async def list_adventures():
    return engine.list_adventures()

@app.post("/api/adventures", response_model=Adventure)
async def save_adventure(adventure: Adventure):
    engine.save_adventure(adventure)
    return adventure

# --- SESSION ENDPOINTS ---
from models import GameSession

@app.get("/api/session", response_model=Optional[GameSession])
async def get_session():
    return engine.load_session()

@app.post("/api/session", response_model=GameSession)
async def update_session(session: GameSession):
    engine.save_session(session.model_dump())
    return session

@app.delete("/api/session")
async def delete_session():
    engine.clear_session()
    return {"status": "cleared"}

# --- ASSETS & LLM ---
@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...)):
    file_ext = os.path.splitext(file.filename)[1]
    filename = f"{uuid.uuid4()}{file_ext}"
    file_path = os.path.join(UPLOAD_DIR, filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    return {"url": f"/api/uploads/{filename}"}

# Serve uploads
app.mount("/api/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

class LLMRequest(BaseModel):
    system_prompt: str
    user_context: str
    provider: str = "local"  # "local" or "gemini"

class ImportAdventureRequest(BaseModel):
    text: str

class GenerateAdventureRequest(BaseModel):
    description: str

@app.post("/api/dm/generate")
async def dm_generate(req: LLMRequest):
    from llm_client import generate_dm_narration, generate_dm_narration_gemini
    if req.provider == "gemini":
        response = generate_dm_narration_gemini(req.system_prompt, req.user_context)
    else:
        response = generate_dm_narration(req.system_prompt, req.user_context)
    return {"content": response}

@app.post("/api/adventures/import")
async def import_adventure(req: ImportAdventureRequest):
    data = parse_adventure_from_text(req.text)
    return data

@app.post("/api/adventures/generate")
async def generate_adventure(req: GenerateAdventureRequest):
    data = generate_adventure_with_gemini(req.description)
    return data

@app.get("/api/health")
async def health_check():
    return {"status": "ok", "message": "Aventura Infinita RPG Backend is running"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8005)
