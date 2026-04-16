import React, { useState, useEffect, useCallback, useRef } from 'react';
import Player from './components/Player';
import Enemy from './components/Enemy';
import Item from './components/Item';

// Adjusted TouchButton to update movement state instead of sending moves directly
const TouchButton = ({ direction, label, setInputState }) => {
    const startMoving = (e) => {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        setInputState(direction, true);
    };

    const stopMoving = (e) => {
        if (e && e.cancelable) e.preventDefault();
        setInputState(direction, false);
    };

    return (
        <button
            className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-full text-2xl active:bg-white/40 touch-none select-none flex items-center justify-center border-2 border-white/30 cursor-pointer transition-transform active:scale-95"
            onPointerDown={startMoving}
            onPointerUp={stopMoving}
            onPointerLeave={stopMoving}
            onContextMenu={(e) => e.preventDefault()}
            style={{
                touchAction: 'none',
                WebkitUserSelect: 'none',
                userSelect: 'none'
            }}
        >
            {label}
        </button>
    );
};

// Helper for timer
const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
};

function App() {
    const [players, setPlayers] = useState({});
    const [items, setItems] = useState({});
    const [isConnected, setIsConnected] = useState(false);
    const [scale, setScale] = useState(1);
    const [myId, setMyId] = useState(null);
    const [timeRemaining, setTimeRemaining] = useState(120);
    const [editingName, setEditingName] = useState(false);
    const [nameInput, setNameInput] = useState('');
    const [diamondRush, setDiamondRush] = useState(false);
    const [enemies, setEnemies] = useState({});
    const [lowQuality, setLowQuality] = useState(true);
    const [trapMessage, setTrapMessage] = useState(null);

    const pendingRestore = useRef(false);
    const savedStateRef = useRef(null);

    const wsRef = useRef(null);
    const mapRef = useRef(null);
    // Track active inputs (keyboard and touch)
    const inputState = useRef({
        up: false,
        down: false,
        left: false,
        right: false
    });
    // Touch-to-move target (in map coordinates 0-800, 0-600)
    const touchTarget = useRef(null);

    // Resize handler
    useEffect(() => {
        const handleResize = () => {
            const width = window.innerWidth;
            const height = window.innerHeight;
            const scaleX = width / 800;
            const scaleY = height / 600;
            setScale(Math.min(scaleX, scaleY));
        };
        window.addEventListener('resize', handleResize);
        handleResize();
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const toggleFullScreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(e => {
                console.error(`Error attempting to enable full-screen mode: ${e.message} (${e.name})`);
            });
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            }
        }
    };

    // WebSocket connection
    useEffect(() => {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.host; // includes port if non-standard
        const wsUrl = `${protocol}//${host}/ws`;

        console.log('Connecting to', wsUrl);
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
            console.log('Connected');
            setIsConnected(true);
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);

                if (data.type === 'init') {
                    setMyId(data.id);
                    // Check for saved state in localStorage
                    const savedState = localStorage.getItem('rpg_player_state');
                    if (savedState) {
                        try {
                            const parsed = JSON.parse(savedState);
                            savedStateRef.current = parsed;
                            pendingRestore.current = true; // Block saves until verified

                            // Send restore command
                            ws.send(JSON.stringify({
                                type: 'restore',
                                state: parsed
                            }));
                            console.log('Restoring state:', parsed);
                        } catch (e) {
                            console.error("Failed to parse saved state", e);
                        }
                    }
                }

                if (data.type === 'state') {
                    setPlayers(data.players);
                    if (data.items) {
                        setItems(data.items);
                    }
                    if (data.timeRemaining !== undefined) {
                        setTimeRemaining(data.timeRemaining);
                    }
                    if (data.diamondRush !== undefined) {
                        setDiamondRush(data.diamondRush);
                    }
                    if (data.enemies !== undefined) {
                        setEnemies(data.enemies);
                    }
                }

                if (data.type === 'trap_triggered') {
                    setTrapMessage(`You fell into ${data.owner_name}'s trap and lost ${data.points_lost} points!`);
                    setTimeout(() => setTrapMessage(null), 3000);
                }
            } catch (e) {
                console.error('Error parsing message', e);
            }
        };

        ws.onclose = () => {
            setIsConnected(false);
        };

        return () => ws.close();
    }, []);

    // Helper to update input state
    const setInput = useCallback((key, active) => {
        inputState.current[key] = active;
    }, []);

    // Send name change to server
    const sendName = useCallback((name) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && name.trim()) {
            wsRef.current.send(JSON.stringify({ type: 'set_name', name: name.trim() }));
        }
        setEditingName(false);
    }, []);

    // Save state to localStorage whenever players change and we have an ID
    useEffect(() => {
        if (myId && players[myId]) {
            const myPlayer = players[myId];

            // Guard: don't overwrite local storage if we are waiting for a restore
            // and the names haven't synced up yet
            if (pendingRestore.current) {
                if (savedStateRef.current && myPlayer.name === savedStateRef.current.name) {
                    pendingRestore.current = false; // Restoration confirmed, allow saving
                } else {
                    return; // Skip saving until synced
                }
            }

            const stateToSave = {
                name: myPlayer.name,
                emoji: myPlayer.emoji,
                score: myPlayer.score,
                wins: myPlayer.wins || 0,
                color: myPlayer.color
            };
            localStorage.setItem('rpg_player_state', JSON.stringify(stateToSave));
        }
    }, [players, myId]);

    // Single Game Loop for Movement
    useEffect(() => {
        const MOVEMENT_SPEED = 10;
        const TICK_RATE = 30; // ms (approx 33fps for logic updates)

        const gameLoop = setInterval(() => {
            if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

            // Touch-to-move takes priority
            if (touchTarget.current) {
                wsRef.current.send(JSON.stringify({
                    type: 'move_to',
                    x: touchTarget.current.x,
                    y: touchTarget.current.y
                }));
                return;
            }

            let dx = 0;
            let dy = 0;

            if (inputState.current.up) dy -= MOVEMENT_SPEED;
            if (inputState.current.down) dy += MOVEMENT_SPEED;
            if (inputState.current.left) dx -= MOVEMENT_SPEED;
            if (inputState.current.right) dx += MOVEMENT_SPEED;

            // Normalize diagonal movement speed
            if (dx !== 0 && dy !== 0) {
                const factor = 1 / Math.sqrt(2); // ~0.707
                dx *= factor;
                dy *= factor;
            }

            if (dx !== 0 || dy !== 0) {
                wsRef.current.send(JSON.stringify({ type: 'move', dx, dy }));
            }
        }, TICK_RATE);

        return () => clearInterval(gameLoop);
    }, []);

    // Keyboard handlers
    useEffect(() => {
        const handleKeyDown = (e) => {
            switch (e.key) {
                case 'ArrowUp': case 'w': setInput('up', true); break;
                case 'ArrowDown': case 's': setInput('down', true); break;
                case 'ArrowLeft': case 'a': setInput('left', true); break;
                case 'ArrowRight': case 'd': setInput('right', true); break;
                case ' ':
                    e.preventDefault();
                    // Use sword if held, otherwise deploy trap
                    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                        wsRef.current.send(JSON.stringify({ type: 'use_item' }));
                    }
                    break;
                case 'l': case 'L':
                    setLowQuality(prev => !prev);
                    break;
            }
        };

        const handleKeyUp = (e) => {
            switch (e.key) {
                case 'ArrowUp': case 'w': setInput('up', false); break;
                case 'ArrowDown': case 's': setInput('down', false); break;
                case 'ArrowLeft': case 'a': setInput('left', false); break;
                case 'ArrowRight': case 'd': setInput('right', false); break;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        };
    }, []);

    // Convert pointer event to map coordinates
    const getMapCoords = useCallback((e) => {
        if (!mapRef.current) return null;
        const rect = mapRef.current.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 800;
        const y = ((e.clientY - rect.top) / rect.height) * 600;
        return { x: Math.max(10, Math.min(790, x)), y: Math.max(10, Math.min(590, y)) };
    }, []);

    const myPlayer = players[myId];
    const hasTrap = myPlayer?.has_trap;
    const hasSword = myPlayer?.has_sword;

    // Deploy trap helper for mobile
    const deployTrap = useCallback(() => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'deploy_trap' }));
        }
    }, []);

    // Use sword helper for mobile
    const useSword = useCallback(() => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'use_sword' }));
        }
    }, []);

    // Smart action: use whatever item is held
    const useItem = useCallback(() => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            if (myPlayer?.has_sword) {
                wsRef.current.send(JSON.stringify({ type: 'use_sword' }));
            } else if (myPlayer?.has_trap) {
                wsRef.current.send(JSON.stringify({ type: 'deploy_trap' }));
            }
        }
    }, [myPlayer]);

    // Handlers for Player component
    const handleNameClick = useCallback(() => {
        setEditingName(true);
        if (players[myId]) setNameInput(players[myId].name);
    }, [players, myId]);

    return (
        <div className="fixed inset-0 bg-green-900 flex items-center justify-center text-white font-sans overflow-hidden touch-none select-none p-0 m-0">

            {/* Controls Header */}
            <div className="absolute top-4 right-4 z-50 flex gap-2">
                <div className="bg-black/50 p-2 rounded text-xs pointer-events-auto cursor-help" title="Low Quality Mode (Press L)">
                    L: {lowQuality ? 'Low FX' : 'High FX'}
                </div>
                <button
                    onClick={toggleFullScreen}
                    className="bg-black/50 p-2 rounded-full text-xl hover:bg-black/70 transition-colors w-12 h-12 flex items-center justify-center border border-white/20"
                    title="Toggle Fullscreen"
                >
                    ⛶
                </button>
            </div>

            {/* Scoreboard */}
            <div className={`absolute top-4 left-4 z-20 bg-black/40 p-4 rounded-xl ${!lowQuality ? 'backdrop-blur-sm' : ''} max-h-48 overflow-y-auto border border-white/10 pointer-events-none origin-top-left`}
                style={{ transform: `scale(${Math.max(0.6, scale)})` }}>
                <h3 className="font-bold text-yellow-300 mb-2">Leaderboard</h3>
                <div className="text-sm font-mono text-center text-white mb-2 bg-yellow-600/50 p-1 rounded">
                    ⏱️ {formatTime(timeRemaining)}
                </div>
                {Object.values(players)
                    .sort((a, b) => b.score - a.score)
                    .map(p => (
                        <div key={p.id} className="text-xs flex justify-between gap-4 mb-1">
                            <span className="flex items-center gap-1">
                                {p.emoji} {p.name}
                                {p.wins > 0 && <span className="text-amber-400">🏆{p.wins}</span>}
                            </span>
                            <span className="font-mono text-yellow-200">{p.score}</span>
                        </div>
                    ))}
            </div>

            <div
                ref={mapRef}
                className={`relative rounded-xl overflow-hidden border-4 origin-center transition-all duration-300 ${diamondRush ? 'border-cyan-400' : 'border-yellow-600'} ${!lowQuality && (diamondRush ? 'shadow-[0_0_40px_rgba(0,255,255,0.4)]' : 'shadow-2xl')}`}
                style={{
                    width: '800px',
                    height: '600px',
                    backgroundImage: !lowQuality
                        ? (diamondRush
                            ? 'radial-gradient(circle, rgba(0,255,255,0.15) 2px, transparent 2px)'
                            : 'radial-gradient(circle, #4ade80 2px, transparent 2px)')
                        : 'none',
                    backgroundSize: '40px 40px',
                    backgroundColor: diamondRush ? '#1a2744' : '#15803d',
                    transform: `scale(${scale})`,
                    touchAction: 'none'
                }}
                onPointerDown={(e) => {
                    const coords = getMapCoords(e);
                    if (coords) touchTarget.current = coords;
                }}
                onPointerMove={(e) => {
                    if (e.buttons > 0) {
                        const coords = getMapCoords(e);
                        if (coords) touchTarget.current = coords;
                    }
                }}
                onPointerUp={() => { touchTarget.current = null; }}
                onPointerLeave={() => { touchTarget.current = null; }}
            >

                {/* Teleport Walls - Left */}
                {!lowQuality && <div className="absolute left-0 top-0 w-2 h-full bg-gradient-to-r from-purple-500/60 to-transparent z-10 pointer-events-none" />}
                <div className="absolute left-0 top-0 w-[2px] h-full bg-purple-300 z-10 pointer-events-none"
                    style={!lowQuality ? { boxShadow: '0 0 10px 3px rgba(168,85,247,0.5)' } : {}}
                />

                {/* Teleport Walls - Right */}
                {!lowQuality && <div className="absolute right-0 top-0 w-2 h-full bg-gradient-to-l from-purple-500/60 to-transparent z-10 pointer-events-none" />}
                <div className="absolute right-0 top-0 w-[2px] h-full bg-purple-300 z-10 pointer-events-none"
                    style={!lowQuality ? { boxShadow: '0 0 10px 3px rgba(168,85,247,0.5)' } : {}}
                />

                {/* Diamond Rush Overlay */}
                {diamondRush && (
                    <div className="absolute inset-0 z-40 pointer-events-none flex items-start justify-center pt-4">
                        <div className={`bg-cyan-500/80 text-white text-lg font-extrabold px-6 py-2 rounded-full animate-bounce shadow-lg ${!lowQuality ? 'backdrop-blur-sm' : ''}`}>
                            💎 DIAMOND RUSH! 💎
                        </div>
                    </div>
                )}

                {/* Enemy Warning */}
                {Object.keys(enemies).length > 0 && !diamondRush && (
                    <div className="absolute inset-0 z-40 pointer-events-none flex items-start justify-center pt-4">
                        <div className={`bg-red-600/80 text-white text-lg font-extrabold px-6 py-2 rounded-full animate-bounce shadow-lg ${!lowQuality ? 'backdrop-blur-sm' : ''}`}>
                            🦹🏻 THIEF ON THE LOOSE! RUN! 🦹🏻
                        </div>
                    </div>
                )}

                {/* Render Items */}
                {Object.values(items).map(item => (
                    <Item key={item.id} item={item} lowQuality={lowQuality} />
                ))}

                {/* Render Enemies */}
                {Object.values(enemies).map(enemy => (
                    <Enemy key={enemy.id} enemy={enemy} lowQuality={lowQuality} />
                ))}

                {/* Render Players */}
                {Object.values(players).map(player => (
                    <Player
                        key={player.id}
                        player={player}
                        isMe={player.id === myId}
                        onNameClick={handleNameClick}
                        lowQuality={lowQuality}
                    />
                ))}

                <div className="absolute bottom-2 right-2 text-green-200 text-xs font-mono pointer-events-none">
                    Use WASD or Arrows to explore • Space to use item
                </div>
            </div>

            {/* Inventory Indicator */}
            {(hasTrap || hasSword) && (
                <div className={`absolute top-4 left-1/2 -translate-x-1/2 z-50 ${hasSword ? 'bg-blue-600/80 border-blue-400' : 'bg-red-600/80 border-red-400'} text-white px-4 py-2 rounded-full font-bold animate-pulse border shadow-lg ${!lowQuality ? 'backdrop-blur-sm' : ''}`}
                    style={{ transform: `translateX(-50%) scale(${Math.max(0.7, scale)})` }}>
                    {hasSword ? '⚔️ SWORD READY! Press Space near thief' : '🪤 TRAP READY! Press Space to deploy'}
                </div>
            )}

            {/* Trap Triggered Notification */}
            {trapMessage && (
                <div className="absolute top-16 left-1/2 -translate-x-1/2 z-[60] animate-bounce"
                    style={{ transform: `translateX(-50%) scale(${Math.max(0.7, scale)})` }}>
                    <div className={`bg-orange-600/90 text-white px-6 py-3 rounded-xl font-bold text-lg border-2 border-orange-400 shadow-2xl ${!lowQuality ? 'backdrop-blur-sm' : ''}`}>
                        🪤 {trapMessage}
                    </div>
                </div>
            )}

            {/* Name Edit Modal */}
            {editingName && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-[100]">
                    <div className="bg-gray-800 p-6 rounded-2xl border border-white/20 shadow-2xl flex flex-col items-center gap-4 pointer-events-auto">
                        <h3 className="text-lg font-bold text-yellow-300">✏️ Enter Your Name</h3>
                        <input
                            type="text"
                            value={nameInput}
                            onChange={(e) => setNameInput(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') sendName(nameInput); if (e.key === 'Escape') setEditingName(false); e.stopPropagation(); }}
                            maxLength={20}
                            autoFocus
                            className="bg-gray-700 text-white px-4 py-2 rounded-lg border border-white/20 outline-none focus:border-yellow-400 text-center w-48"
                            placeholder="Your name..."
                        />
                        <div className="flex gap-2">
                            <button onClick={() => sendName(nameInput)} className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold px-4 py-2 rounded-lg transition-colors">Save</button>
                            <button onClick={() => setEditingName(false)} className="bg-gray-600 hover:bg-gray-500 text-white px-4 py-2 rounded-lg transition-colors">Cancel</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Mobile Action Button (Sword or Trap) */}
            {(hasTrap || hasSword) && (
                <button
                    className={`absolute bottom-8 left-8 z-50 md:hidden w-20 h-20 rounded-full text-3xl active:scale-95 touch-none select-none flex items-center justify-center border-2 animate-pulse shadow-lg cursor-pointer transition-transform ${hasSword ? 'bg-blue-600/80 border-blue-400 active:bg-blue-500' : 'bg-red-600/80 border-red-400 active:bg-red-500'} ${!lowQuality ? 'backdrop-blur-md' : ''}`}
                    onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); hasSword ? useSword() : deployTrap(); }}
                    onContextMenu={(e) => e.preventDefault()}
                    style={{ touchAction: 'none', transform: `scale(${Math.max(0.8, scale)})` }}
                >
                    {hasSword ? '⚔️' : '🪤'}
                </button>
            )}

            {/* Simple message for desktop */}
            <div className="hidden md:block absolute bottom-4 text-green-200 text-sm font-mono opacity-50 pointer-events-none">
                WASD / Arrows to move • Space to use item • Collect items for points! • Press L for Low Quality
            </div>
        </div>
    );
}

export default App;
