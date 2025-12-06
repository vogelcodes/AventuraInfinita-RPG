import React, { useState, useEffect } from 'react';
import { Save, Plus, Trash2, ArrowLeft, Sparkles, Loader2 } from 'lucide-react';

export default function AdventureEditor({ adventure, onSave, onCancel }) {
    const [formData, setFormData] = useState(adventure || {
        title: '',
        summary: '',
        scenes: []
    });
    const [aiPrompt, setAiPrompt] = useState('');
    const [generating, setGenerating] = useState(false);

    useEffect(() => {
        if (adventure) {
            setFormData(adventure);
        }
    }, [adventure]);

    const generateWithAI = async () => {
        if (!aiPrompt.trim()) return alert("Digite uma descrição para a aventura!");
        setGenerating(true);
        try {
            const res = await fetch('/api/adventures/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ description: aiPrompt })
            });
            const data = await res.json();
            if (data.error) {
                alert("Erro: " + data.error);
            } else {
                setFormData(data);
                setAiPrompt('');
            }
        } catch (e) {
            alert("Erro de conexão com a API.");
        } finally {
            setGenerating(false);
        }
    };

    const addScene = () => {
        setFormData(prev => ({
            ...prev,
            scenes: [...prev.scenes, { id: `scene-${Date.now()}`, title: 'Nova Cena', description: '', enemies: [] }]
        }));
    };

    const updateScene = (index, field, value) => {
        setFormData(prev => ({
            ...prev,
            scenes: prev.scenes.map((s, i) => i === index ? { ...s, [field]: value } : s)
        }));
    };

    const removeScene = (index) => {
        setFormData(prev => ({
            ...prev,
            scenes: prev.scenes.filter((_, i) => i !== index)
        }));
    };

    const addEnemy = (sceneIndex) => {
        setFormData(prev => ({
            ...prev,
            scenes: prev.scenes.map((s, i) => i === sceneIndex ? {
                ...s,
                enemies: [...(s.enemies || []), { name: 'Novo Inimigo', hp: 5, maxHp: 5 }]
            } : s)
        }));
    };

    const updateEnemy = (sceneIndex, enemyIndex, field, value) => {
        setFormData(prev => ({
            ...prev,
            scenes: prev.scenes.map((s, i) => i === sceneIndex ? {
                ...s,
                enemies: s.enemies.map((e, j) => j === enemyIndex ? { ...e, [field]: value } : e)
            } : s)
        }));
    };

    const removeEnemy = (sceneIndex, enemyIndex) => {
        setFormData(prev => ({
            ...prev,
            scenes: prev.scenes.map((s, i) => i === sceneIndex ? {
                ...s,
                enemies: s.enemies.filter((_, j) => j !== enemyIndex)
            } : s)
        }));
    };

    const handleSave = async () => {
        if (!formData.title) return alert("Título obrigatório!");

        try {
            const res = await fetch('/api/adventures', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            if (res.ok) {
                const saved = await res.json();
                onSave(saved);
            } else {
                alert("Erro ao salvar aventura.");
            }
        } catch (e) {
            alert("Erro de conexão.");
        }
    };

    return (
        <div className="animate-fade-in max-w-4xl mx-auto">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl text-cyan-300 font-bold font-display">
                    {adventure ? 'Editar Aventura' : 'Nova Aventura'}
                </h2>
                <button onClick={onCancel} className="text-slate-400 hover:text-white flex items-center gap-1 text-sm">
                    <ArrowLeft size={16} /> Voltar
                </button>
            </div>

            <div className="space-y-6">
                {/* AI Generator */}
                {!adventure && (
                    <div className="bg-gradient-to-r from-purple-900/50 to-cyan-900/50 p-4 rounded-xl border border-purple-700 space-y-3">
                        <h3 className="text-purple-300 font-bold flex items-center gap-2"><Sparkles size={18} /> Gerar com IA (Gemini)</h3>
                        <div className="flex gap-2">
                            <input
                                className="flex-1 bg-slate-900 border border-slate-600 rounded p-3 text-white"
                                placeholder="Descreva sua aventura... ex: Mario precisa salvar a Elsa do Bowser"
                                value={aiPrompt}
                                onChange={e => setAiPrompt(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && generateWithAI()}
                            />
                            <button
                                onClick={generateWithAI}
                                disabled={generating}
                                className="bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded font-bold flex items-center gap-2 disabled:opacity-50"
                            >
                                {generating ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
                                {generating ? 'Gerando...' : 'Gerar'}
                            </button>
                        </div>
                        <p className="text-xs text-slate-400">A IA criará título, resumo, cenas e inimigos automaticamente.</p>
                    </div>
                )}

                {/* Basic Info */}
                <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 space-y-4">
                    <input
                        className="w-full bg-slate-900 border border-slate-600 rounded p-3 text-white text-xl font-bold"
                        placeholder="Título da Aventura"
                        value={formData.title}
                        onChange={e => setFormData({ ...formData, title: e.target.value })}
                    />
                    <textarea
                        className="w-full bg-slate-900 border border-slate-600 rounded p-3 text-white text-sm"
                        placeholder="Resumo/descrição breve..."
                        rows={2}
                        value={formData.summary}
                        onChange={e => setFormData({ ...formData, summary: e.target.value })}
                    />
                </div>

                {/* Scenes */}
                <div className="space-y-4">
                    <div className="flex justify-between items-center">
                        <h3 className="text-yellow-400 font-bold">Cenas</h3>
                        <button onClick={addScene} className="bg-green-600 hover:bg-green-500 text-white px-3 py-1 rounded text-sm font-bold flex items-center gap-1">
                            <Plus size={14} /> Adicionar Cena
                        </button>
                    </div>

                    {formData.scenes.map((scene, si) => (
                        <div key={scene.id || si} className="bg-slate-800 p-4 rounded-xl border border-slate-700 space-y-3">
                            <div className="flex gap-2">
                                <input
                                    className="flex-1 bg-slate-900 border border-slate-600 rounded p-2 text-white font-bold"
                                    placeholder="Nome da Cena"
                                    value={scene.title}
                                    onChange={e => updateScene(si, 'title', e.target.value)}
                                />
                                <button onClick={() => removeScene(si)} className="bg-red-600 hover:bg-red-500 text-white p-2 rounded">
                                    <Trash2 size={16} />
                                </button>
                            </div>
                            <textarea
                                className="w-full bg-slate-900 border border-slate-600 rounded p-2 text-white text-sm"
                                placeholder="Descrição da cena..."
                                rows={2}
                                value={scene.description || ''}
                                onChange={e => updateScene(si, 'description', e.target.value)}
                            />

                            {/* Enemies */}
                            <div className="pl-4 border-l-2 border-red-900 space-y-2">
                                <div className="flex justify-between items-center">
                                    <span className="text-red-400 text-xs font-bold uppercase">Inimigos</span>
                                    <button onClick={() => addEnemy(si)} className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1">
                                        <Plus size={12} /> Adicionar
                                    </button>
                                </div>
                                {(scene.enemies || []).map((enemy, ei) => (
                                    <div key={ei} className="flex gap-2 items-center">
                                        <input
                                            className="flex-1 bg-slate-900 border border-slate-600 rounded p-1 text-white text-sm"
                                            placeholder="Nome"
                                            value={enemy.name}
                                            onChange={e => updateEnemy(si, ei, 'name', e.target.value)}
                                        />
                                        <input
                                            type="number"
                                            className="w-16 bg-slate-900 border border-slate-600 rounded p-1 text-white text-sm text-center"
                                            placeholder="HP"
                                            value={enemy.maxHp || enemy.hp}
                                            onChange={e => {
                                                const val = parseInt(e.target.value) || 1;
                                                updateEnemy(si, ei, 'hp', val);
                                                updateEnemy(si, ei, 'maxHp', val);
                                            }}
                                        />
                                        <button onClick={() => removeEnemy(si, ei)} className="text-red-400 hover:text-red-300">
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                ))}
                                {(!scene.enemies || scene.enemies.length === 0) && (
                                    <p className="text-slate-500 text-xs italic">Nenhum inimigo nesta cena</p>
                                )}
                            </div>
                        </div>
                    ))}

                    {formData.scenes.length === 0 && (
                        <p className="text-slate-500 text-center py-8">Nenhuma cena adicionada. Clique em "Adicionar Cena" para começar.</p>
                    )}
                </div>

                {/* Save */}
                <button onClick={handleSave} className="w-full py-4 bg-blue-600 rounded-xl font-bold text-xl hover:bg-blue-500 text-white flex items-center justify-center gap-2 cursor-pointer shadow-lg">
                    <Save /> SALVAR AVENTURA
                </button>
            </div>
        </div>
    );
}
