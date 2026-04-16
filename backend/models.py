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

class SkillType(str, Enum):
    ATTACK = "Attack"
    DEFENSE = "Defense"
    BOOST = "Boost"
    HEAL = "Heal"
    OTHER = "Other"

# Skill can be a string or object with name/isSpecial
class Skill(BaseModel):
    name: str
    type: SkillType = SkillType.ATTACK
    isSpecial: bool = Field(False, alias="isSpecialAbility")

    class Config:
        populate_by_name = True

from typing import Union, Any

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
    skills: List[Union[str, Skill]] = []

    class Config:
        populate_by_name = True

class HeroCreate(BaseModel):
    name: str
    universe: str
    role: str
    attributes: Optional[Attributes] = None
    # Flat attributes support
    attrDex: Optional[Die] = None
    attrInt: Optional[Die] = None
    attrMob: Optional[Die] = None

    image_url: Optional[str] = None
    visual_prompt: Optional[str] = None
    max_hp: int = Field(10, alias="maxHp")
    max_ap: int = Field(3, alias="maxAp")
    skills: List[Union[str, Skill]] = []

    def __init__(self, **data):
        # Pre-process flat attributes into 'attributes' object if needed
        if 'attributes' not in data and 'attrDex' in data:
            data['attributes'] = {
                'destreza': data.get('attrDex'),
                'inteligencia': data.get('attrInt'),
                'mobilidade': data.get('attrMob')
            }
        
        # Handle case-insensitive/missing max_hp/maxHp
        if 'maxHp' in data: data['max_hp'] = data['maxHp']
        if 'maxAp' in data: data['max_ap'] = data['maxAp']
        
        super().__init__(**data)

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

class GameSession(BaseModel):
    selectedHeroes: List[dict] # Use dict to avoid strict validation issues on re-import
    enemy: dict # { name, hp, maxHp } from frontend
    currentAdventure: Optional[dict] = None
    currentSceneIndex: int = 0
    battleLog: List[dict] = []
    generatedPrompt: str = ""
    timestamp: str

