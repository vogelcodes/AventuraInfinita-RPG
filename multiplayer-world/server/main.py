from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import HTMLResponse, JSONResponse
from typing import Dict, List
import json
import random
import uuid
import time
import math
import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

# ─── Game Configuration ───
MAP_W = 800
MAP_H = 600
MAX_ITEMS = 20  # Base number of items on map
ROUND_DURATION = 120  # 2 minute rounds
ITEMS = ["💎", "🪙", "🌟", "🍌", "🧲", "🌀", "🪤", "⚔️"]
WEIGHTS = [15, 45, 30, 5, 2, 1, 3, 3]  # Weighted spawn rates

# ─── Enemy Configuration ───
ENEMY_SPEED = 14           # Base pixels per tick
ENEMY_SPEED_INCREASE = 4  # Extra pixels per tick every 10 seconds
ENEMY_ROB_AMOUNT = 0.5    # Steal 50% of player's score
ENEMY_CATCH_RADIUS = 35   # Pixels
SWORD_ATTACK_RADIUS = 60  # Pixels - range for sword attack

# ─── App Setup ───
app = FastAPI()

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}
        self.player_states: Dict[str, dict] = {}
        self.items: Dict[str, dict] = {}
        self.enemies: Dict[str, dict] = {}
        self.round_end_time = time.time() + ROUND_DURATION
        self.diamond_rush_until = 0
        self.enemy_spawned_this_round = 0  # Track how many enemies spawned this round
        self.generate_items()

    def generate_items(self):
        self.items = {}
        for _ in range(MAX_ITEMS):
            self.spawn_item()

    def spawn_item(self, force=False):
        # Cap items unless forced (e.g. during diamond rush surge)
        if not force and len(self.items) >= MAX_ITEMS:
            return

        item_id = str(uuid.uuid4())
        # During diamond rush, only spawn diamonds
        if time.time() < self.diamond_rush_until:
            item_type = "💎"
        else:
            item_type = random.choices(ITEMS, weights=WEIGHTS, k=1)[0]
        
        self.items[item_id] = {
            "id": item_id,
            "x": random.randint(50, 750),
            "y": random.randint(50, 550),
            "type": item_type
        }

    async def connect(self, websocket: WebSocket) -> str:
        await websocket.accept()
        player_id = str(uuid.uuid4())
        self.active_connections[player_id] = websocket
        
        # Fantasy Resources
        emojis = ["🧙‍♂️", "🧝‍♀️", "🧚", "🧜‍♀️", "🧞‍♂️", "🧟", "🧛‍♀️", "🦄", "🐲", "👾", "🤖", "👽", "🎃", "👺", "🤡", "🤠"]
        adjectives = ["Sparkling", "Mystic", "Crimson", "Shadow", "Golden", "Ancient", "Tiny", "Giant", "Swift", "Brave"]
        nouns = ["Wizard", "Elf", "Sprite", "Knight", "Dragon", "Ghost", "Spirit", "Wanderer", "Guardian", "Bandit"]
        
        random_name = f"{random.choice(adjectives)} {random.choice(nouns)}"
        random_emoji = random.choice(emojis)

        # Initialize player state
        self.player_states[player_id] = {
            "id": player_id,
            "x": random.randint(50, 750),
            "y": random.randint(50, 550),
            "emoji": random_emoji,
            "name": random_name,
            "score": 0,
            "wins": 0,
            "spin_until": 0,
            "magnet_until": 0,
            "has_trap": False,
            "has_sword": False,
            "color": f"#{random.randint(0, 0xFFFFFF):06x}"
        }
        return player_id

    def disconnect(self, player_id: str):
        if player_id in self.active_connections:
            del self.active_connections[player_id]
        if player_id in self.player_states:
            del self.player_states[player_id]

    async def broadcast_state(self):
        # Calculate time remaining
        time_remaining = max(0, self.round_end_time - time.time())
        diamond_rush_remaining = max(0, self.diamond_rush_until - time.time())
        is_diamond_rush = diamond_rush_remaining > 0
        
        # Send per-player state: hide other players' deployed traps
        for pid, connection in self.active_connections.items():
            # Filter items: remove deployed traps owned by OTHER players
            visible_items = {
                iid: item for iid, item in self.items.items()
                if not item.get("owner") or item["owner"] == pid
            }
            state = json.dumps({
                "type": "state", 
                "players": self.player_states,
                "items": visible_items,
                "enemies": self.enemies,
                "timeRemaining": time_remaining,
                "diamondRush": is_diamond_rush
            })
            try:
                await connection.send_text(state)
            except:
                pass

    def spawn_enemy(self):
        """Spawn a villain at a random edge of the map"""
        enemy_id = str(uuid.uuid4())
        # Spawn from a random edge
        edge = random.choice(["top", "bottom", "left", "right"])
        if edge == "top":
            x, y = random.randint(50, MAP_W - 50), 10
        elif edge == "bottom":
            x, y = random.randint(50, MAP_W - 50), MAP_H - 10
        elif edge == "left":
            x, y = 10, random.randint(50, MAP_H - 50)
        else:
            x, y = MAP_W - 10, random.randint(50, MAP_H - 50)
        
        self.enemies[enemy_id] = {
            "id": enemy_id,
            "x": x,
            "y": y,
            "emoji": "🦹🏻",
            "spawn_time": time.time()
        }
        self.enemy_spawned_this_round += 1

    async def update_enemies(self):
        """Move enemies toward nearest player, handle robbery, check traps"""
        if not self.enemies or not self.player_states:
            return
        
        current_time = time.time()
        enemies_to_remove = []
        traps_to_remove = []
        robbed_players = []
        
        for enemy_id, enemy in list(self.enemies.items()):
            # Check if enemy stepped on a deployed trap
            trapped = False
            for item_id, item in list(self.items.items()):
                if item.get("owner") and item["type"] == "🪤":
                    dx = abs(enemy["x"] - item["x"])
                    dy = abs(enemy["y"] - item["y"])
                    if dx < 30 and dy < 30:
                        # Enemy caught in trap!
                        trap_owner_id = item["owner"]
                        if trap_owner_id in self.player_states:
                            self.player_states[trap_owner_id]["score"] += 100
                        enemies_to_remove.append(enemy_id)
                        traps_to_remove.append(item_id)
                        trapped = True
                        break
            if trapped:
                continue
            
            # Calculate current speed (increases over time)
            age = current_time - enemy["spawn_time"]
            current_speed = ENEMY_SPEED + int(age / 10) * ENEMY_SPEED_INCREASE
            
            # Find nearest player
            nearest_player = None
            nearest_dist = float('inf')
            for player in self.player_states.values():
                dx = player["x"] - enemy["x"]
                dy = player["y"] - enemy["y"]
                dist = math.sqrt(dx * dx + dy * dy)
                if dist < nearest_dist:
                    nearest_dist = dist
                    nearest_player = player
            
            if nearest_player is None:
                continue
            
            # Check catch
            if nearest_dist < ENEMY_CATCH_RADIUS:
                # Rob the player!
                stolen = int(nearest_player["score"] * ENEMY_ROB_AMOUNT)
                nearest_player["score"] = max(0, nearest_player["score"] - stolen)
                nearest_player["spin_until"] = current_time + 1.5  # Brief stun
                robbed_players.append(nearest_player["id"])
                enemies_to_remove.append(enemy_id)
                continue
            
            # Move toward nearest player
            dx = nearest_player["x"] - enemy["x"]
            dy = nearest_player["y"] - enemy["y"]
            dist = max(nearest_dist, 1)  # avoid div by zero
            enemy["x"] += (dx / dist) * current_speed
            enemy["y"] += (dy / dist) * current_speed
            
            # Clamp to map
            enemy["x"] = max(5, min(MAP_W - 5, enemy["x"]))
            enemy["y"] = max(5, min(MAP_H - 5, enemy["y"]))
        
        # Remove caught/expired enemies
        for eid in enemies_to_remove:
            if eid in self.enemies:
                del self.enemies[eid]
        
        # Remove consumed traps
        for tid in traps_to_remove:
            if tid in self.items:
                del self.items[tid]
        
        # Return whether any state change happened
        return len(robbed_players) > 0 or len(traps_to_remove) > 0
            
    async def update_player(self, player_id: str, dx: int, dy: int):
        # Check round end
        if time.time() >= self.round_end_time:
            self.end_round()
            
        if player_id in self.player_states:
            player = self.player_states[player_id]
            current_time = time.time()
            
            # Check if player is spinning (stunned)
            if current_time < player.get("spin_until", 0):
                dx = 0
                dy = 0
            
            new_x = player["x"] + dx
            new_y = player["y"] + dy
            
            # Pac-Man teleport: entire left/right edge wraps around
            if new_x < 15:
                new_x = MAP_W - 20
            elif new_x > MAP_W - 15:
                new_x = 20
            
            player["x"] = new_x
            player["y"] = max(0, min(MAP_H, new_y))
            
            # Determine pickup radius
            pickup_radius = 30
            if current_time < player.get("magnet_until", 0):
                pickup_radius = 100
            
            # Check collisions with items
            items_to_remove = []
            collected_types = []
            trigger_diamond_rush = False
            for item_id, item in list(self.items.items()):
                dist_x = abs(player["x"] - item["x"])
                dist_y = abs(player["y"] - item["y"])
                
                if dist_x < pickup_radius and dist_y < pickup_radius:
                    item_type = item["type"]
                    
                    # Skip: owner should never collide with their own deployed trap
                    if item_type == "🪤" and item.get("owner") and item["owner"] == player_id:
                        continue
                    
                    collected_types.append(item_type)
                    
                    if item_type == "🍌":
                        player["score"] = max(0, player["score"] - 20)
                        player["spin_until"] = current_time + 2.0
                    elif item_type == "🧲":
                        player["magnet_until"] = current_time + 10.0
                    elif item_type == "🌀":
                        trigger_diamond_rush = True
                        player["score"] += 10
                    elif item_type == "🪤":
                        if item.get("owner"):
                            # Stepped on someone else's trap!
                            stolen = min(player["score"], 30)
                            player["score"] = max(0, player["score"] - stolen)
                            player["spin_until"] = current_time + 3.0
                            # Transfer stolen points to trap owner
                            trap_owner_id = item["owner"]
                            if trap_owner_id in self.player_states:
                                trap_owner = self.player_states[trap_owner_id]
                                trap_owner["score"] += stolen
                                # Send notification to victim
                                if player_id in self.active_connections:
                                    try:
                                        await self.active_connections[player_id].send_text(
                                            json.dumps({
                                                "type": "trap_triggered",
                                                "owner_name": trap_owner["name"],
                                                "points_lost": stolen
                                            })
                                        )
                                    except:
                                        pass
                        else:
                            # Pickup trap into inventory (drops sword if held)
                            player["has_trap"] = True
                            player["has_sword"] = False
                    elif item_type == "⚔️":
                        # Pickup sword into inventory (drops trap if held)
                        player["has_sword"] = True
                        player["has_trap"] = False
                    else:
                        player["score"] += 10
                        
                    items_to_remove.append(item_id)
            
            # Remove collected items and respawn (except deployed traps)
            for item_id in items_to_remove:
                was_deployed = self.items.get(item_id, {}).get("owner")
                if item_id in self.items:
                    del self.items[item_id]
                if not was_deployed:
                    self.spawn_item()
            
            # Diamond Rush: convert all items + spawn temporary extras (skip deployed traps)
            if trigger_diamond_rush:
                self.diamond_rush_until = current_time + 5.0
                for existing_item in self.items.values():
                    if not existing_item.get("owner"):  # Don't convert deployed traps
                        existing_item["type"] = "💎"
                # Spawn 15 extra diamonds (ignore limit)
                for _ in range(15):
                    self.spawn_item(force=True)
                
                # Immediate sync for all because of major state change
                await self.broadcast_state()
            
            # Immediate sync for status effects (spin/magnet/trap)
            if any(t in ["🍌", "🧲", "🪤"] for t in collected_types):
                await self.broadcast_state()
                
    def end_round(self):
        best_player = None
        max_score = -1
        
        for p in self.player_states.values():
            if p["score"] > max_score:
                max_score = p["score"]
                best_player = p
                
        if best_player and max_score > 0:
            best_player["wins"] = best_player.get("wins", 0) + 1
            
        # Reset scores
        for p in self.player_states.values():
            p["score"] = 0
            
        # Reset timer
        self.round_end_time = time.time() + ROUND_DURATION
        # Clear enemies and reset spawn counter
        self.enemies = {}
        self.enemy_spawned_this_round = 0

manager = ConnectionManager()

# ─── Background Game Loop (enemy AI + timed spawns) ───

async def game_loop():
    """Background task: update enemies, spawn them at scheduled times"""
    while True:
        await asyncio.sleep(0.1)  # 10 ticks per second
        
        if not manager.player_states:
            continue
        
        current_time = time.time()
        elapsed = ROUND_DURATION - max(0, manager.round_end_time - current_time)
        
        # Spawn enemies at ~40s and ~80s into the round
        if manager.enemy_spawned_this_round == 0 and elapsed >= 40:
            manager.spawn_enemy()
        elif manager.enemy_spawned_this_round == 1 and elapsed >= 80:
            manager.spawn_enemy()
        
        # Update enemy positions and check robberies
        if manager.enemies:
            robbery_happened = await manager.update_enemies()
            await manager.broadcast_state()

@asynccontextmanager
async def lifespan(app):
    task = asyncio.create_task(game_loop())
    yield
    task.cancel()

app.router.lifespan_context = lifespan

# ─── Admin REST Endpoints ───

@app.get("/admin")
async def admin_page():
    html_path = Path(__file__).parent / "admin.html"
    return HTMLResponse(html_path.read_text(encoding="utf-8"))

@app.get("/api/state")
async def api_state():
    time_remaining = max(0, manager.round_end_time - time.time())
    return JSONResponse({
        "players": manager.player_states,
        "items": len(manager.items),
        "timeRemaining": time_remaining
    })

@app.post("/api/kick/{player_id}")
async def api_kick(player_id: str):
    if player_id in manager.active_connections:
        ws = manager.active_connections[player_id]
        try:
            await ws.close()
        except:
            pass
    manager.disconnect(player_id)
    await manager.broadcast_state()
    return JSONResponse({"ok": True})

@app.post("/api/edit/{player_id}")
async def api_edit(player_id: str, body: dict = None):
    if player_id not in manager.player_states:
        return JSONResponse({"error": "Player not found"}, status_code=404)
    if body is None:
        body = {}
    player = manager.player_states[player_id]
    if "name" in body:
        player["name"] = body["name"]
    if "score" in body:
        player["score"] = int(body["score"])
    if "wins" in body:
        player["wins"] = int(body["wins"])
    if "emoji" in body:
        player["emoji"] = body["emoji"]
    await manager.broadcast_state()
    return JSONResponse({"ok": True})

@app.post("/api/restart")
async def api_restart():
    """Restart round: reset scores and timer"""
    for p in manager.player_states.values():
        p["score"] = 0
    manager.round_end_time = time.time() + 120
    await manager.broadcast_state()
    return JSONResponse({"ok": True})

@app.post("/api/reset_all")
async def api_reset_all():
    """Full reset: scores, wins, items"""
    for p in manager.player_states.values():
        p["score"] = 0
        p["wins"] = 0
    manager.round_end_time = time.time() + 120
    manager.generate_items()
    await manager.broadcast_state()
    return JSONResponse({"ok": True})

# ─── WebSocket Endpoint ───

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    player_id = await manager.connect(websocket)
    try:
        # Send player ID to client for persistence
        await websocket.send_text(json.dumps({"type": "init", "id": player_id}))
        
        # Send initial state immediately
        await manager.broadcast_state()
        
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message.get("type") == "restore":
                state = message.get("state")
                if state:
                    manager.player_states[player_id].update({
                        "name": state.get("name"),
                        "emoji": state.get("emoji"),
                        "score": state.get("score", 0),
                        "wins": state.get("wins", 0),
                        "color": state.get("color")
                    })
                await manager.broadcast_state()
            
            elif message.get("type") == "set_name":
                name = message.get("name", "").strip()[:20]
                if name and player_id in manager.player_states:
                    manager.player_states[player_id]["name"] = name
                    await manager.broadcast_state()
            
            elif message.get("type") == "move":
                dx = message.get("dx", 0)
                dy = message.get("dy", 0)
                await manager.update_player(player_id, dx, dy)
                await manager.broadcast_state()
            
            elif message.get("type") == "move_to":
                # Tap-to-move: client sends target x,y in map coords
                if player_id in manager.player_states:
                    player = manager.player_states[player_id]
                    tx = message.get("x", player["x"])
                    ty = message.get("y", player["y"])
                    dx = tx - player["x"]
                    dy = ty - player["y"]
                    dist = math.sqrt(dx * dx + dy * dy)
                    if dist > 5:  # Only move if far enough
                        speed = 10
                        factor = min(speed / dist, 1)  # Cap at speed, or arrive
                        await manager.update_player(player_id, dx * factor, dy * factor)
                        await manager.broadcast_state()
            
            elif message.get("type") == "deploy_trap":
                if player_id in manager.player_states:
                    player = manager.player_states[player_id]
                    if player.get("has_trap"):
                        player["has_trap"] = False
                        # Place trap at player's current position
                        trap_id = str(uuid.uuid4())
                        manager.items[trap_id] = {
                            "id": trap_id,
                            "x": player["x"],
                            "y": player["y"],
                            "type": "🪤",
                            "owner": player_id
                        }
                        await manager.broadcast_state()
            
            elif message.get("type") == "use_sword":
                if player_id in manager.player_states:
                    player = manager.player_states[player_id]
                    if player.get("has_sword"):
                        # Find nearest enemy within sword range
                        nearest_eid = None
                        nearest_dist = float('inf')
                        for eid, enemy in manager.enemies.items():
                            dx = abs(player["x"] - enemy["x"])
                            dy = abs(player["y"] - enemy["y"])
                            dist = math.sqrt(dx * dx + dy * dy)
                            if dist < SWORD_ATTACK_RADIUS and dist < nearest_dist:
                                nearest_dist = dist
                                nearest_eid = eid
                        if nearest_eid:
                            # Defeat the enemy!
                            del manager.enemies[nearest_eid]
                            player["has_sword"] = False
                            player["score"] += 50
                            await manager.broadcast_state()
            
            elif message.get("type") == "use_item":
                # Smart dispatch: use whatever item the player has
                if player_id in manager.player_states:
                    player = manager.player_states[player_id]
                    if player.get("has_sword"):
                        # Use sword logic
                        nearest_eid = None
                        nearest_dist = float('inf')
                        for eid, enemy in manager.enemies.items():
                            dx = abs(player["x"] - enemy["x"])
                            dy = abs(player["y"] - enemy["y"])
                            dist = math.sqrt(dx * dx + dy * dy)
                            if dist < SWORD_ATTACK_RADIUS and dist < nearest_dist:
                                nearest_dist = dist
                                nearest_eid = eid
                        if nearest_eid:
                            del manager.enemies[nearest_eid]
                            player["has_sword"] = False
                            player["score"] += 50
                            await manager.broadcast_state()
                    elif player.get("has_trap"):
                        # Deploy trap logic
                        player["has_trap"] = False
                        trap_id = str(uuid.uuid4())
                        manager.items[trap_id] = {
                            "id": trap_id,
                            "x": player["x"],
                            "y": player["y"],
                            "type": "🪤",
                            "owner": player_id
                        }
                        await manager.broadcast_state()
                
    except WebSocketDisconnect:
        manager.disconnect(player_id)
        await manager.broadcast_state()
    except Exception as e:
        print(f"Error: {e}")
        manager.disconnect(player_id)
