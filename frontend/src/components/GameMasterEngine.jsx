import React, { useState, useEffect } from 'react';
import { Swords, MessageSquare, Loader2, BookOpen, Upload, Edit, Save, Play } from 'lucide-react';
import ActiveHeroCard from './ActiveHeroCard';


export default function GameMasterEngine({ heroes, onEditAdventure }) {
    const [selectedHeroes, setSelectedHeroes] = useState([]);
    const [gameState, setGameState] = useState('setup'); // setup, import, battle
    const [enemy, setEnemy] = useState({ name: 'Monstro Genérico', hp: 10, maxHp: 10 });
    const [battleLog, setBattleLog] = useState([]);
    const [generatedPrompt, setGeneratedPrompt] = useState("");
    const [llmLoading, setLlmLoading] = useState(false);

    // Adventure State
    const [importText, setImportText] = useState("");
    const [currentAdventure, setCurrentAdventure] = useState(null);
    const [currentSceneIndex, setCurrentSceneIndex] = useState(0);
    const [savedAdventures, setSavedAdventures] = useState([]);
    const [llmProvider, setLlmProvider] = useState("gemini"); // "local" or "gemini"
    const [pendingEnemyAttack, setPendingEnemyAttack] = useState(null); // { targetId, targetName }
    const [savedSession, setSavedSession] = useState(null);

    // Load saved session from backend on mount
    useEffect(() => {
        fetchAdventures();
        fetchSession();
    }, []);

    const fetchSession = async () => {
        try {
            const res = await fetch('/api/session');
            if (res.ok) {
                const data = await res.json();
                if (data && data.selectedHeroes && data.selectedHeroes.length > 0) {
                    console.log("Session loaded:", data);
                    setSavedSession(data);
                }
            }
        } catch (e) {
            console.error("Failed to load session", e);
        }
    };

    // Save session to backend
    const saveSession = async () => {
        const session = {
            selectedHeroes,
            enemy,
            currentAdventure,
            currentSceneIndex,
            battleLog,
            generatedPrompt,
            timestamp: new Date().toISOString()
        };

        try {
            await fetch('/api/session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(session)
            });
            setSavedSession(session);
            alert("Sessão salva com sucesso no servidor!");
        } catch (e) {
            console.error("Failed to save session", e);
            alert("Erro ao salvar sessão!");
        }
    };

    const loadSession = (session) => {
        setSelectedHeroes(session.selectedHeroes);
        setEnemy(session.enemy);
        setCurrentAdventure(session.currentAdventure);
        setCurrentSceneIndex(session.currentSceneIndex);
        setBattleLog(session.battleLog || []);
        setGeneratedPrompt(session.generatedPrompt || "");
        setGameState('battle');
    };

    const clearSession = async () => {
        try {
            await fetch('/api/session', { method: 'DELETE' });
            setSavedSession(null);
        } catch (e) {
            console.error("Failed to clear session", e);
        }
    };

    const fetchAdventures = async () => {
        try {
            const res = await fetch('/api/adventures');
            if (res.ok) setSavedAdventures(await res.json());
        } catch (e) {
            console.error("Failed to load adventures");
        }
    };

    // Setup: Selecionar Heróis
    const toggleHero = (hero) => {
        if (selectedHeroes.find(h => h.id === hero.id)) {
            setSelectedHeroes(selectedHeroes.filter(h => h.id !== hero.id));
        } else {
            // Deep copy and reset HP/AP to max for new adventure
            const h = JSON.parse(JSON.stringify(hero));
            h.current_hp = h.max_hp;
            h.current_ap = h.max_ap;
            setSelectedHeroes([...selectedHeroes, h]);
        }
    };

    const handleImportAdventure = async () => {
        if (!importText) return;
        setLlmLoading(true);
        try {
            const res = await fetch('/api/adventures/import', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: importText })
            });
            const data = await res.json();
            if (data.error) {
                alert("Erro ao importar: " + data.error);
            } else {
                // Save the imported adventure
                const saveRes = await fetch('/api/adventures', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });

                if (saveRes.ok) {
                    const savedAdv = await saveRes.json();
                    setCurrentAdventure(savedAdv);
                    fetchAdventures(); // Refresh list
                    setGameState('setup');
                    setImportText("");
                } else {
                    alert("Erro ao salvar aventura.");
                }
            }
        } catch (e) {
            alert("Erro de conexão");
        } finally {
            setLlmLoading(false);
        }
    };

    const loadScene = (scene) => {
        if (!scene) return;
        // Find first enemy or use generic
        const firstEnemy = scene.enemies && scene.enemies.length > 0 ? scene.enemies[0] : { name: 'Inimigo', hp: 5, maxHp: 5 };
        setEnemy({
            name: firstEnemy.name,
            hp: firstEnemy.hp,
            maxHp: firstEnemy.maxHp || firstEnemy.hp
        });
        generateContextPrompt("NOVA_CENA", `Os heróis entraram em: ${scene.title}. ${scene.description}`);
    };

    const startBattle = () => {
        if (selectedHeroes.length === 0) return alert("Selecione pelo menos um herói!");
        setGameState('battle');
        addLog("⚔️ A Aventura Começou!", "system");

        if (currentAdventure && currentAdventure.scenes && currentAdventure.scenes.length > 0) {
            loadScene(currentAdventure.scenes[0]);
        } else {
            generateContextPrompt("INICIO_COMBATE", "Os heróis encontraram o inimigo.");
        }
    };

    const getDieMax = (dieStr) => parseInt(dieStr.replace('d', ''));

    // Heal a hero, capped at max HP
    const healHero = (id, amount) => {
        setSelectedHeroes(prev => prev.map(h => {
            if (h.id === id) {
                const max = h.max_hp || h.maxHp || 10;
                const current = h.current_hp !== undefined ? h.current_hp : max;
                const newHp = Math.min(max, current + amount);
                const updatedHero = { ...h, current_hp: newHp };
                // Persist to backend
                fetch(`/api/heroes/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(updatedHero)
                }).catch(e => console.error("Failed to persist hero heal", e));
                return updatedHero;
            }
            return h;
        }));
    };

    // Helper to update hero state locally
    const updateHero = (id, updates) => {
        setSelectedHeroes(prev => prev.map(h => h.id === id ? { ...h, ...updates } : h));
    };

    const consumeAp = (hero, amount = 1) => {
        updateHero(hero.id, { current_ap: Math.max(0, (hero.current_ap || 0) - amount) });
    };

    // Batalha: Lógica de Estado
    const handleHeroAction = (heroId, actionType, attribute, rollValue) => {
        const hero = selectedHeroes.find(h => h.id === heroId);
        const bonusDamage = hero?.attackBonus || 0;

        const success = rollValue >= 4;
        const crit = rollValue >= getDieMax(attribute.toString().includes('d') ? attribute : 'd6');
        let damage = 0;
        let logMsg = "";

        if (actionType === 'attack') {
            if (success) {
                damage = (crit ? 2 : 1) + bonusDamage;
                setEnemy(prev => ({ ...prev, hp: Math.max(0, prev.hp - damage) }));
                logMsg = `${getHeroName(heroId)} atacou e causou ${damage} de dano!${crit ? ' CRÍTICO!' : ''}${bonusDamage > 0 ? ' (Boostado!)' : ''}`;
                if (bonusDamage > 0) updateHero(heroId, { attackBonus: 0 });
            } else {
                logMsg = `${getHeroName(heroId)} atacou mas errou!`;
            }
        } else if (actionType === 'dodge') {
            if (success) {
                logMsg = `${getHeroName(heroId)} se defendeu com sucesso!`;
            } else {
                logMsg = `${getHeroName(heroId)} tentou se defender mas falhou.`;
            }
        } else if (actionType === 'boost') {
            if (success) {
                updateHero(heroId, { attackBonus: 1 });
                logMsg = `${getHeroName(heroId)} usou ${attribute} e está mais forte! (+1 Dano)`;
            } else {
                logMsg = `${getHeroName(heroId)} tentou se fortalecer mas falhou.`;
            }
        } else if (actionType === 'cure_self') {
            if (success) {
                const healAmount = crit ? 3 : 2;
                healHero(heroId, healAmount);
                logMsg = `${getHeroName(heroId)} se curou em ${healAmount} HP!${crit ? ' CRÍTICO!' : ''}`;
            } else {
                logMsg = `${getHeroName(heroId)} tentou se curar mas falhou.`;
            }
        } else if (actionType === 'cure_target') {
            const targetHero = selectedHeroes.filter(h => h.current_hp > 0 && h.current_hp < h.max_hp)
                .sort((a, b) => a.current_hp - b.current_hp)[0];
            if (success && targetHero) {
                const healAmount = crit ? 3 : 2;
                healHero(targetHero.id, healAmount);
                logMsg = `${getHeroName(heroId)} curou ${targetHero.name} em ${healAmount} HP!${crit ? ' CRÍTICO!' : ''}`;
            } else if (success) {
                logMsg = `${getHeroName(heroId)} não encontrou aliados feridos para curar.`;
            } else {
                logMsg = `${getHeroName(heroId)} tentou curar um aliado mas falhou.`;
            }
        } else if (actionType === 'cure_group') {
            if (success) {
                const healAmount = crit ? 2 : 1;
                selectedHeroes.forEach(h => healHero(h.id, healAmount));
                logMsg = `${getHeroName(heroId)} curou TODO o grupo em ${healAmount} HP!${crit ? ' CRÍTICO!' : ''}`;
            } else {
                logMsg = `${getHeroName(heroId)} tentou curar o grupo mas falhou.`;
            }
        } else if (actionType === 'skill' || actionType === 'special_attack') {
            consumeAp(hero);
            damage = 2 + bonusDamage;
            setEnemy(prev => ({ ...prev, hp: Math.max(0, prev.hp - damage) }));
            logMsg = `${getHeroName(heroId)} usou ${attribute}! (${damage} dano)${bonusDamage > 0 ? ' (Boostado!)' : ''}`;
            if (bonusDamage > 0) updateHero(heroId, { attackBonus: 0 });
        } else if (actionType === 'special_defense') {
            consumeAp(hero);
            logMsg = `${getHeroName(heroId)} usou ${attribute}! (Defesa aumentada)`;
        } else if (actionType === 'special_boost') {
            consumeAp(hero);
            setSelectedHeroes(prev => prev.map(h => ({ ...h, attackBonus: 1 })));
            logMsg = `${getHeroName(heroId)} usou ${attribute}! TODOS ganharam +1 de Dano!`;
        } else if (actionType === 'special_cure_self') {
            consumeAp(hero);
            const healAmount = 3;
            healHero(heroId, healAmount);
            logMsg = `${getHeroName(heroId)} usou ${attribute}! (+${healAmount} HP)`;
        } else if (actionType === 'special_cure_target') {
            consumeAp(hero);
            const targetHero = selectedHeroes.filter(h => h.current_hp > 0 && h.current_hp < h.max_hp)
                .sort((a, b) => a.current_hp - b.current_hp)[0];
            if (targetHero) {
                const healAmount = 3;
                healHero(targetHero.id, healAmount);
                logMsg = `${getHeroName(heroId)} usou ${attribute} em ${targetHero.name}! (+${healAmount} HP)`;
            } else {
                logMsg = `${getHeroName(heroId)} usou ${attribute} mas não havia aliados feridos.`;
            }
        } else if (actionType === 'special_cure_group') {
            consumeAp(hero);
            const healAmount = 2;
            selectedHeroes.forEach(h => healHero(h.id, healAmount));
            logMsg = `${getHeroName(heroId)} usou ${attribute}! (Grupo +${healAmount} HP)`;
        }

        addLog(logMsg, success ? "success" : "fail");

        const actionData = {
            ator: getHeroName(heroId),
            acao: actionType,
            rolagem: rollValue,
            resultado: success ? "SUCESSO" : "FALHA",
            dano_causado: damage,
            critico: crit
        };
        generateContextPrompt("ACAO_HEROI", JSON.stringify(actionData));
    };

    // Enemy initiates attack - waits for player dodge roll
    const handleEnemyTurn = () => {
        if (selectedHeroes.length === 0) return;

        // Pick random alive hero as target
        const aliveHeroes = selectedHeroes.filter(h => h.current_hp > 0);
        if (aliveHeroes.length === 0) return;

        const target = aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)];

        // Set pending attack - player must roll dodge
        setPendingEnemyAttack({
            targetId: target.id,
            targetName: target.name,
            targetMobilidade: target.attributes.mobilidade
        });

        addLog(`⚔️ ${enemy.name} ataca ${target.name}! Role o dado de esquiva (${target.attributes.mobilidade})`, "warning");
    };

    // Player rolled dodge - resolve the pending attack
    const resolveEnemyAttack = (dodgeRoll) => {
        if (!pendingEnemyAttack) return;

        const { targetId, targetName, targetMobilidade } = pendingEnemyAttack;
        const dieMax = parseInt(targetMobilidade.replace('d', ''));
        const success = dodgeRoll >= 4;
        const crit = dodgeRoll >= dieMax;

        let logMsg = "";
        if (success) {
            logMsg = `${targetName} esquivou do ataque de ${enemy.name}!${crit ? ' ESQUIVA PERFEITA!' : ''}`;
            addLog(logMsg, "success");
        } else {
            updateHeroStat(targetId, 'current_hp', -1);
            logMsg = `${enemy.name} acertou ${targetName}! (-1 HP)`;
            addLog(logMsg, "enemy");
        }

        const actionData = {
            ator: enemy.name,
            alvo: targetName,
            acao: "Ataque",
            esquiva_rolagem: dodgeRoll,
            resultado: success ? "ESQUIVOU" : "ACERTOU",
            dano: success ? 0 : 1
        };
        generateContextPrompt("TURNO_INIMIGO", JSON.stringify(actionData));

        setPendingEnemyAttack(null);
    };

    const updateHeroStat = (id, stat, delta) => {
        setSelectedHeroes(prev => prev.map(h => {
            if (h.id === id) {
                const newVal = Math.max(0, h[stat] + delta);
                const updatedHero = { ...h, [stat]: newVal };

                // Persist to backend (fire and forget)
                fetch(`/api/heroes/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(updatedHero)
                }).catch(e => console.error("Failed to persist hero stats", e));

                return updatedHero;
            }
            return h;
        }));
    };

    const getHeroName = (id) => selectedHeroes.find(h => h.id === id)?.name || "Herói";

    const addLog = (msg, type) => {
        setBattleLog(prev => [{ msg, type, time: new Date().toLocaleTimeString() }, ...prev]);
    };

    const generateContextPrompt = async (eventType, details) => {
        const worldState = {
            herois: selectedHeroes.map(h => ({
                nome: h.name,
                hp: `${h.current_hp}/${h.max_hp}`,
                status: h.current_hp > 0 ? "Ativo" : "Desmaiado"
            })),
            inimigo: {
                nome: enemy.name,
                hp: `${enemy.hp}/${enemy.maxHp}`,
                status: enemy.hp > 0 ? "Vivo" : "Derrotado"
            },
            evento_recente: {
                tipo: eventType,
                detalhes: details
            },
            cena_atual: currentAdventure ? currentAdventure.scenes[currentSceneIndex]?.title : "Batalha Livre"
        };

        const contextJson = JSON.stringify(worldState, null, 2);

        setLlmLoading(true);
        try {
            const res = await fetch('/api/dm/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    system_prompt: "Você é um narrador de RPG para crianças. Narre a cena de forma breve e empolgante baseada no JSON.",
                    user_context: contextJson,
                    provider: llmProvider
                })
            });
            if (res.ok) {
                const data = await res.json();
                setGeneratedPrompt(prev => {
                    const separator = prev ? "\n\n---\n\n" : "";
                    return prev + separator + data.content;
                });
            } else {
                setGeneratedPrompt("Erro ao gerar narrativa via API.");
            }
        } catch (e) {
            setGeneratedPrompt("Erro de conexão com LLM.");
        } finally {
            setLlmLoading(false);
        }
    };

    if (gameState === 'import') {
        return (
            <div className="animate-fade-in max-w-2xl mx-auto">
                <h2 className="text-2xl text-cyan-300 mb-4 font-bold font-display flex items-center gap-2"><BookOpen /> Importar Aventura</h2>
                <p className="text-slate-400 mb-2">Cole o texto da aventura (Markdown) abaixo e a IA irá estruturar para você.</p>
                <textarea
                    className="w-full bg-slate-900 border border-slate-700 rounded p-4 text-white h-64 mb-4 font-mono text-xs"
                    value={importText}
                    onChange={e => setImportText(e.target.value)}
                    placeholder="# Minha Aventura..."
                ></textarea>
                <div className="flex gap-2">
                    <button onClick={() => setGameState('setup')} className="px-4 py-2 text-slate-400 hover:text-white">Cancelar</button>
                    <button onClick={handleImportAdventure} disabled={llmLoading} className="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded font-bold py-2 flex justify-center items-center gap-2">
                        {llmLoading ? <Loader2 className="animate-spin" /> : <Upload size={18} />}
                        IMPORTAR COM IA
                    </button>
                </div>
            </div>
        );
    }

    if (gameState === 'setup') {
        return (
            <div className="animate-fade-in">
                {/* Saved Session - Most Prominent */}
                {savedSession && (
                    <div className="bg-gradient-to-r from-cyan-900/50 to-blue-900/50 border-2 border-cyan-500 p-6 rounded-xl mb-6 shadow-lg">
                        <h3 className="text-cyan-300 font-bold text-xl mb-3 flex items-center gap-2 font-display">
                            <Play size={20} /> Continuar Sessão Anterior
                        </h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                            <div className="bg-slate-900/50 rounded-lg p-3">
                                <p className="text-[10px] text-slate-500 uppercase">Heróis</p>
                                <p className="text-white font-bold">{savedSession.selectedHeroes?.length || 0}</p>
                            </div>
                            <div className="bg-slate-900/50 rounded-lg p-3">
                                <p className="text-[10px] text-slate-500 uppercase">Aventura</p>
                                <p className="text-cyan-400 font-bold text-sm truncate">{savedSession.currentAdventure?.title || 'Aventura Livre'}</p>
                            </div>
                            <div className="bg-slate-900/50 rounded-lg p-3">
                                <p className="text-[10px] text-slate-500 uppercase">Inimigo</p>
                                <p className="text-red-400 font-bold">{savedSession.enemy?.name} ({savedSession.enemy?.hp}/{savedSession.enemy?.maxHp})</p>
                            </div>
                            <div className="bg-slate-900/50 rounded-lg p-3">
                                <p className="text-[10px] text-slate-500 uppercase">Salvo em</p>
                                <p className="text-slate-300 text-sm">{new Date(savedSession.timestamp).toLocaleString('pt-BR')}</p>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => loadSession(savedSession)}
                                className="flex-1 py-3 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg font-bold cursor-pointer transition-colors flex items-center justify-center gap-2 text-lg"
                            >
                                <Play size={20} /> CONTINUAR SESSÃO
                            </button>
                            <button
                                onClick={clearSession}
                                className="px-6 py-3 bg-red-700 hover:bg-red-600 text-white rounded-lg font-bold cursor-pointer transition-colors"
                            >
                                Descartar
                            </button>
                        </div>
                    </div>
                )}

                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-2xl text-cyan-300 font-bold font-display">{savedSession ? 'Ou Iniciar Nova Sessão' : 'Configuração da Sessão'}</h2>
                    <div className="flex gap-2">
                        {savedAdventures.length > 0 && (
                            <select
                                onChange={(e) => {
                                    const adv = savedAdventures.find(a => a.id === e.target.value);
                                    if (adv) setCurrentAdventure(adv);
                                }}
                                className="bg-slate-700 text-white text-xs px-2 py-1 rounded border border-slate-600"
                                value={currentAdventure?.id || ""}
                            >
                                <option value="">-- Carregar Aventura --</option>
                                {savedAdventures.map(adv => (
                                    <option key={adv.id} value={adv.id}>{adv.title}</option>
                                ))}
                            </select>
                        )}
                        <button onClick={() => setGameState('import')} className="text-xs bg-slate-700 hover:bg-slate-600 text-white px-3 py-1 rounded flex items-center gap-1">
                            <BookOpen size={14} /> Importar Nova
                        </button>
                    </div>
                </div>

                {/* LLM Provider Toggle */}
                <div className="bg-slate-800 p-3 rounded-lg border border-slate-700 mb-4 flex items-center justify-between">
                    <span className="text-sm text-slate-400">Narrador IA:</span>
                    <div className="flex bg-slate-900 rounded overflow-hidden border border-slate-600">
                        <button
                            onClick={() => setLlmProvider('local')}
                            className={`px-3 py-1 text-xs font-bold transition ${llmProvider === 'local' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
                        >
                            Local LLM
                        </button>
                        <button
                            onClick={() => setLlmProvider('gemini')}
                            className={`px-3 py-1 text-xs font-bold transition ${llmProvider === 'gemini' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}
                        >
                            Gemini
                        </button>
                    </div>
                </div>

                {currentAdventure && (
                    <div className="bg-cyan-900/30 border border-cyan-700 p-4 rounded-xl mb-6">
                        <div className="flex justify-between items-start mb-2">
                            <div>
                                <h3 className="text-cyan-400 font-bold text-lg">{currentAdventure.title}</h3>
                                <p className="text-sm text-cyan-200">{currentAdventure.summary}</p>
                            </div>
                            {onEditAdventure && (
                                <button onClick={() => onEditAdventure(currentAdventure)} className="bg-blue-600 hover:bg-blue-500 text-white p-2 rounded-full">
                                    <Edit size={14} />
                                </button>
                            )}
                        </div>
                        <div className="flex gap-2 overflow-x-auto pb-2">
                            {currentAdventure.scenes.map((scene, i) => (
                                <div key={i} className="flex-shrink-0 bg-slate-900 p-2 rounded border border-slate-700 w-48">
                                    <h4 className="font-bold text-xs text-white truncate">{scene.title}</h4>
                                    <p className="text-[10px] text-slate-500">{scene.enemies?.length || 0} Inimigos</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 mb-6">
                    <h3 className="text-yellow-400 font-bold mb-2">1. Selecione os Heróis Ativos</h3>
                    <div className="flex flex-wrap gap-2">
                        {heroes.map(char => (
                            <button
                                key={char.id}
                                onClick={() => toggleHero(char)}
                                className={`px-4 py-2 rounded-lg border-2 transition-all flex items-center gap-2 cursor-pointer ${selectedHeroes.find(h => h.id === char.id)
                                    ? 'border-green-500 bg-green-900/30 text-green-300'
                                    : 'border-slate-600 bg-slate-900 text-slate-400'
                                    }`}
                            >
                                {selectedHeroes.find(h => h.id === char.id) && <Swords size={16} />}
                                {char.name}
                            </button>
                        ))}
                    </div>
                </div>

                <button onClick={startBattle} className="w-full py-4 bg-green-600 rounded-xl font-bold text-xl hover:bg-green-500 transition shadow-lg text-white cursor-pointer font-display tracking-widest">
                    INICIAR NOVA AVENTURA
                </button>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in h-auto lg:h-[calc(100vh-140px)]">
            {/* COLUNA 1: BATALHA VISUAL */}
            <div className="lg:col-span-2 flex flex-col gap-4 h-[600px] lg:h-full">

                {/* Scrollable Area */}
                <div className="flex-1 overflow-y-auto pr-2 space-y-4">
                    {/* Scene Selector if Adventure Active */}
                    {currentAdventure && (
                        <div className="flex gap-2 overflow-x-auto bg-slate-800 p-2 rounded-lg border border-slate-700">
                            {currentAdventure.scenes.map((scene, i) => (
                                <button
                                    key={i}
                                    onClick={() => { setCurrentSceneIndex(i); loadScene(scene); }}
                                    className={`px-3 py-1 rounded text-xs whitespace-nowrap font-bold ${currentSceneIndex === i ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-slate-400'}`}
                                >
                                    {scene.title}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Area do Inimigo */}
                    <div className="bg-slate-800 p-4 rounded-xl border-2 border-red-900/50 flex justify-between items-center relative overflow-hidden shadow-lg">
                        <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none text-red-500"><Swords size={120} /></div>
                        <div>
                            <input
                                type="text"
                                value={enemy.name}
                                onChange={e => setEnemy({ ...enemy, name: e.target.value })}
                                className="text-2xl text-red-400 font-bold font-display tracking-wide bg-transparent border-b border-transparent hover:border-red-400 focus:border-red-400 focus:outline-none"
                            />
                            <p className="text-sm text-slate-400 font-bold uppercase">Vilão da Cena</p>
                        </div>
                        <div className="text-right z-10">
                            <div className="flex items-center justify-end gap-1">
                                <input
                                    type="number"
                                    value={enemy.hp}
                                    onChange={e => setEnemy({ ...enemy, hp: Math.max(0, parseInt(e.target.value) || 0) })}
                                    className="w-16 text-4xl font-black text-white font-display bg-transparent border-b border-transparent hover:border-red-400 focus:border-red-400 focus:outline-none text-right"
                                />
                                <span className="text-lg text-red-500 font-sans">/ {enemy.maxHp} HP</span>
                            </div>
                            <div className="w-48 h-4 bg-slate-900 rounded-full mt-2 border border-slate-600 overflow-hidden">
                                <div className="h-full bg-red-600 transition-all duration-500" style={{ width: `${(enemy.hp / enemy.maxHp) * 100}%` }}></div>
                            </div>
                        </div>
                    </div>

                    {/* Cards dos Heróis (Controle) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {selectedHeroes.map(hero => (
                            <ActiveHeroCard
                                key={hero.id}
                                hero={hero}
                                onAction={handleHeroAction}
                                onStatChange={(id, stat, value) => {
                                    setSelectedHeroes(prev => prev.map(h =>
                                        h.id === id ? { ...h, [stat]: value } : h
                                    ));
                                }}
                            />
                        ))}
                    </div>
                </div >

                {/* Controles do Mestre - Fixed at bottom */}
                < div className="bg-slate-800 p-4 rounded-xl border border-slate-600 shadow-lg flex-shrink-0" >
                    <h4 className="text-sm font-bold text-slate-400 uppercase mb-2">Controles do Mestre</h4>

                    {/* Pending Enemy Attack - Dodge Roll UI */}
                    {
                        pendingEnemyAttack ? (
                            <div className="bg-red-900/50 border-2 border-red-500 rounded-lg p-4 mb-3 animate-pulse">
                                <p className="text-yellow-300 font-bold text-lg mb-2">
                                    ⚔️ {enemy.name} ataca {pendingEnemyAttack.targetName}!
                                </p>
                                <p className="text-slate-300 text-sm mb-3">
                                    Role o dado de esquiva ({pendingEnemyAttack.targetMobilidade}) e digite o resultado:
                                </p>
                                <div className="flex gap-2 items-center">
                                    <input
                                        type="number"
                                        id="dodgeRollInput"
                                        placeholder="Resultado do dado"
                                        className="flex-1 bg-slate-900 border-2 border-yellow-500 rounded-lg px-4 py-2 text-white text-lg font-bold text-center"
                                        min="1"
                                        max="12"
                                        onKeyDown={e => {
                                            if (e.key === 'Enter') {
                                                const val = parseInt(e.target.value);
                                                if (!isNaN(val)) {
                                                    resolveEnemyAttack(val);
                                                    e.target.value = '';
                                                }
                                            }
                                        }}
                                    />
                                    <button
                                        onClick={() => {
                                            const input = document.getElementById('dodgeRollInput');
                                            const val = parseInt(input.value);
                                            if (!isNaN(val)) {
                                                resolveEnemyAttack(val);
                                                input.value = '';
                                            }
                                        }}
                                        className="px-6 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg font-bold cursor-pointer transition-colors"
                                    >
                                        Confirmar Esquiva
                                    </button>
                                </div>
                            </div>
                        ) : null
                    }

                    <div className="flex gap-2">
                        <button
                            onClick={handleEnemyTurn}
                            disabled={!!pendingEnemyAttack}
                            className={`px-4 py-2 text-white rounded font-bold flex-1 cursor-pointer transition-colors border ${pendingEnemyAttack
                                ? 'bg-slate-700 border-slate-500 cursor-not-allowed opacity-50'
                                : 'bg-red-700 hover:bg-red-600 border-red-500'}`}
                        >
                            Turno do Inimigo
                        </button>
                        <button
                            onClick={saveSession}
                            className="px-4 py-2 bg-cyan-700 hover:bg-cyan-600 text-white rounded font-bold cursor-pointer transition-colors border border-cyan-500 flex items-center gap-1"
                        >
                            <Save size={14} /> Salvar
                        </button>
                        <button onClick={() => setGameState('setup')} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded font-bold cursor-pointer transition-colors border border-slate-500">
                            Sair
                        </button>
                    </div>
                </div >
            </div >

            {/* COLUNA 2: LLM PROMPT & LOGS */}
            < div className="flex flex-col gap-4 h-full overflow-hidden" >
                {/* Prompt Generator Box - Fixed height */}
                < div className="bg-black/40 p-4 rounded-xl border border-cyan-900/50 flex flex-col h-[200px] shadow-lg flex-shrink-0" >
                    <div className="flex justify-between items-center mb-2">
                        <h4 className="text-cyan-400 font-bold flex items-center gap-2 uppercase tracking-wider text-xs"><MessageSquare size={14} /> Narrativa (IA)</h4>
                        <div className="flex gap-2">
                            {generatedPrompt && <button onClick={() => setGeneratedPrompt("")} className="text-[10px] text-red-400 hover:text-red-300 font-bold uppercase">Limpar</button>}
                            {llmLoading && <Loader2 size={14} className="animate-spin text-cyan-400" />}
                        </div>
                    </div>
                    <textarea
                        readOnly
                        value={generatedPrompt}
                        className="w-full flex-1 bg-slate-900 text-cyan-100 text-sm p-3 rounded border border-slate-700 resize-none focus:outline-none font-body leading-relaxed overflow-y-auto"
                        placeholder="A narrativa da IA aparecerá aqui..."
                    ></textarea>
                </div >

                {/* Log de Batalha - Flexible with scroll */}
                < div className="bg-slate-900 p-4 rounded-xl border border-slate-700 flex flex-col flex-1 overflow-hidden shadow-lg min-h-0" >
                    <h4 className="text-slate-400 font-bold text-xs mb-2 uppercase tracking-widest flex-shrink-0">Histórico</h4>
                    <div className="overflow-y-auto flex-1 space-y-2 pr-2 scrollbar-thin scrollbar-thumb-slate-700">
                        {battleLog.map((log, i) => (
                            <div key={i} className={`text-sm p-2 rounded border-l-4 ${log.type === 'success' ? 'border-green-500 bg-green-900/20 text-green-200' :
                                log.type === 'fail' ? 'border-yellow-500 bg-yellow-900/20 text-yellow-200' :
                                    log.type === 'enemy' ? 'border-red-500 bg-red-900/20 text-red-200' :
                                        'border-blue-500 bg-blue-900/20 text-blue-200'
                                }`}>
                                <span className="text-[10px] text-slate-500 block font-mono mb-1">{log.time}</span>
                                {log.msg}
                            </div>
                        ))}
                    </div>
                </div >
            </div >
        </div >
    );
}
