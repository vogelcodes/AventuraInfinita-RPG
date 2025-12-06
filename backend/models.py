from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field
import uuid

class Die(str, Enum):
    d4 = "d4"
    d6 = "d6"
    d8 = "d8"
    d10 = "d10"
    d12 = "d12"

    @property
    def faces(self) -> int:
        return int(self.value[1:])

class Attributes(BaseModel):
    destreza: Die
    inteligencia: Die
    mobilidade: Die

class Hero(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    universe: str
    role: str
    attributes: Attributes
    image_url: Optional[str] = None
    visual_prompt: Optional[str] = None
    max_hp: int = 10
    current_hp: int = 10
    max_ap: int = 3
    current_ap: int = 3
    skills: List[str] = []

class HeroCreate(BaseModel):
    name: str
    universe: str
    role: str
    attributes: Attributes
    image_url: Optional[str] = None
    visual_prompt: Optional[str] = None
    max_hp: int = 10
    max_ap: int = 3
    skills: List[str] = []

class Enemy(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    max_hp: int
    current_hp: int
    attack_die: Die
    description: Optional[str] = None

class ActionType(str, Enum):
    ATTACK = "attack"
    DEFEND = "defend"
    SKILL = "skill"

class ActionResult(BaseModel):
    success: bool
    roll: int
    die: Die
    damage: int = 0
    message: str

# Simpler enemy for parsed adventures (LLM output)
class SceneEnemy(BaseModel):
    name: str
    hp: int = 5
    maxHp: int = 5

class Scene(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str = ""
    enemies: List[SceneEnemy] = []

class Adventure(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    summary: str = ""
    scenes: List[Scene] = []

