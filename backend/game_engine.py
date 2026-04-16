import json
import os
import random
from typing import List, Optional
from models import Hero, Die, ActionResult, ActionType, Adventure

DATA_DIR = "./data"
CHARACTERS_DIR = f"{DATA_DIR}/characters"
ADVENTURES_DIR = f"{DATA_DIR}/adventures"

# Ensure directories exist
os.makedirs(CHARACTERS_DIR, exist_ok=True)
os.makedirs(ADVENTURES_DIR, exist_ok=True)

class GameEngine:
    @staticmethod
    def roll_die(die: Die) -> int:
        return random.randint(1, die.faces)

    @staticmethod
    def check_success(roll: int, difficulty: int = 4) -> bool:
        return roll >= difficulty

    def save_hero(self, hero: Hero):
        file_path = f"{CHARACTERS_DIR}/{hero.id}.json"
        with open(file_path, "w", encoding="utf-8") as f:
            f.write(hero.model_dump_json(indent=2))

    def load_hero(self, hero_id: str) -> Optional[Hero]:
        file_path = f"{CHARACTERS_DIR}/{hero_id}.json"
        if not os.path.exists(file_path):
            return None
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)
            return Hero(**data)

    def list_heroes(self) -> List[Hero]:
        heroes = []
        if not os.path.exists(CHARACTERS_DIR):
            return []
            
        for filename in os.listdir(CHARACTERS_DIR):
            if filename.endswith(".json"):
                with open(f"{CHARACTERS_DIR}/{filename}", "r", encoding="utf-8") as f:
                    try:
                        data = json.load(f)
                        heroes.append(Hero(**data))
                    except:
                        continue
        return heroes

    def delete_hero(self, hero_id: str):
        file_path = f"{CHARACTERS_DIR}/{hero_id}.json"
        if os.path.exists(file_path):
            os.remove(file_path)

    def save_adventure(self, adventure: Adventure):
        file_path = f"{ADVENTURES_DIR}/{adventure.id}.json"
        with open(file_path, "w", encoding="utf-8") as f:
            f.write(adventure.model_dump_json(indent=2))

    def list_adventures(self) -> List[Adventure]:
        adventures = []
        if not os.path.exists(ADVENTURES_DIR):
            return []
            
        for filename in os.listdir(ADVENTURES_DIR):
            if filename.endswith(".json"):
                with open(f"{ADVENTURES_DIR}/{filename}", "r", encoding="utf-8") as f:
                    try:
                        data = json.load(f)
                        adventures.append(Adventure(**data))
                    except:
                        continue
        return adventures

    # Session Management
    def save_session(self, session_data: dict):
        file_path = f"{DATA_DIR}/active_session.json"
        with open(file_path, "w", encoding="utf-8") as f:
            json.dump(session_data, f, indent=2)

    def load_session(self) -> Optional[dict]:
        file_path = f"{DATA_DIR}/active_session.json"
        if not os.path.exists(file_path):
            return None
        with open(file_path, "r", encoding="utf-8") as f:
            return json.load(f)

    def clear_session(self):
        file_path = f"{DATA_DIR}/active_session.json"
        if os.path.exists(file_path):
            os.remove(file_path)

    def list_adventures(self) -> List[Adventure]:
        adventures = []
        if not os.path.exists(ADVENTURES_DIR):
            return []
            
        for filename in os.listdir(ADVENTURES_DIR):
            if filename.endswith(".json"):
                with open(f"{ADVENTURES_DIR}/{filename}", "r", encoding="utf-8") as f:
                    try:
                        data = json.load(f)
                        adventures.append(Adventure(**data))
                    except:
                        continue
        return adventures

    def process_action(self, hero: Hero, action: ActionType, attribute_roll: int, target_difficulty: int = 4) -> ActionResult:
        # This is for manual rolls input by user
        # Logic: 4+ is success. Max die value is critical.
        
        # We need to know which die was rolled to check for critical.
        # But here we only get the integer.
        # In a real app, we might pass the attribute name to know the die face.
        # For now, we assume simple success check.
        
        success = attribute_roll >= target_difficulty
        msg = "Sucesso!" if success else "Falha..."
        
        damage = 0
        if success:
             damage = 1 # Base damage
        
        return ActionResult(
            success=success,
            roll=attribute_roll,
            die=Die.d6, # Placeholder, caller should update
            damage=damage,
            message=msg
        )

engine = GameEngine()
