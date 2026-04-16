import React, { useState } from 'react';
import { RefreshCw, Save } from 'lucide-react';

const DICE_OPTIONS = [
    { label: 'Fraco (d4)', value: 'd4', score: 4, color: 'red' },
    { label: 'Médio (d6)', value: 'd6', score: 6, color: 'amber' },
    { label: 'Bom (d8)', value: 'd8', score: 8, color: 'emerald' },
    { label: 'Ótimo (d10)', value: 'd10', score: 10, color: 'blue' },
    { label: 'Épico (d12)', value: 'd12', score: 12, color: 'purple' },
];

const SelectAttr = ({ label, value, onChange, color }) => (
    <div className={`p-2 rounded bg-slate-900 border border-${color}-900`}>
        <label className={`block text-xs font-bold text-${color}-400 mb-1`}>{label}</label>
        <select value={value} onChange={e => onChange(e.target.value)} className="w-full bg-slate-800 text-white p-1 rounded border border-slate-700">
            {DICE_OPTIONS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
        </select>
    </div>
);

export default function HeroMaker({ onHeroCreated, initialHero = null }) {
    // Helper to normalize skills to array of objects
    const normalizeSkills = (skills) => {
        if (!skills) return [];
        if (typeof skills === 'string') {
            return skills.split(/[,\n]/).filter(s => s.trim()).map(s => ({ name: s.trim(), type: 'Attack', isSpecial: false }));
        }
        if (Array.isArray(skills)) {
            return skills.map(s => {
                if (typeof s === 'string') return { name: s, type: 'Attack', isSpecial: false };
                return { ...s, type: s.type || 'Attack', isSpecial: s.isSpecial || s.isSpecialAbility || false };
            });
        }
        return [];
    };

    const [formData, setFormData] = useState(initialHero ? {
        ...initialHero,
        skills: normalizeSkills(initialHero.skills),
    } : {
        name: '', role: '', universe: '', image_url: '', visual_prompt: '',
        max_hp: 10, max_ap: 3, skills: [],
        attributes: { destreza: 'd6', inteligencia: 'd6', mobilidade: 'd6' }
    });
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [showImport, setShowImport] = useState(false);
    const [importText, setImportText] = useState("");

    const handleImportJson = () => {
        try {
            const json = JSON.parse(importText);
            const imported = {
                name: json.name || '',
                role: json.role || '',
                universe: json.universe || '',
                max_hp: json.maxHp || json.max_hp || 10,
                max_ap: json.maxAp || json.max_ap || 3,
                visual_prompt: json.visual_prompt || '',
                image_url: json.image_url || '',
                attributes: {
                    destreza: json.attrDex || json.attributes?.destreza || 'd6',
                    inteligencia: json.attrInt || json.attributes?.inteligencia || 'd6',
                    mobilidade: json.attrMob || json.attributes?.mobilidade || 'd6'
                },
                skills: normalizeSkills(json.skills)
            };
            setFormData(imported);
            setShowImport(false);
            setImportText("");
        } catch (e) {
            alert("Erro ao ler JSON: " + e.message);
        }
    };

    // Reset loop if initialHero changes to null (create mode) or new hero
    React.useEffect(() => {
        if (initialHero) {
            setFormData({
                ...initialHero,
                skills: normalizeSkills(initialHero.skills),
            });
        } else {
            setFormData({
                name: '', role: '', universe: '', image_url: '', visual_prompt: '',
                max_hp: 10, max_ap: 3, skills: [],
                attributes: { destreza: 'd6', inteligencia: 'd6', mobilidade: 'd6' }
            });
        }
    }, [initialHero]);

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploading(true);
        const data = new FormData();
        data.append('file', file);

        try {
            const res = await fetch('/api/upload', {
                method: 'POST',
                body: data
            });
            if (res.ok) {
                const json = await res.json();
                setFormData(prev => ({ ...prev, image_url: json.url }));
            } else {
                alert("Erro no upload");
            }
        } catch (err) {
            console.error(err);
            alert("Erro de conexão no upload");
        } finally {
            setUploading(false);
        }
    };

    const handleSubmit = async () => {
        if (!formData.name) return alert("Nome obrigatório");
        setLoading(true);

        const payload = {
            ...formData,
            skills: formData.skills.map(s => ({ ...s, isSpecialAbility: s.isSpecial })), // Map isSpecial to isSpecialAbility for backend alias if needed, or stick to model
            image_url: formData.image_url || null,
            visual_prompt: formData.visual_prompt || null
        };

        // Remove ID from payload if creating, but keep for PUT logic checks if needed
        const url = initialHero ? `/api/heroes/${initialHero.id}` : '/api/heroes';
        const method = initialHero ? 'PUT' : 'POST';

        try {
            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                alert("Herói Criado/Atualizado!");
                if (!initialHero) {
                    setFormData({
                        name: '', role: '', universe: '', image_url: '', visual_prompt: '',
                        max_hp: 10, max_ap: 3, skills: [],
                        attributes: { destreza: 'd6', inteligencia: 'd6', mobilidade: 'd6' }
                    });
                }
                onHeroCreated();
            } else {
                const err = await res.json();
                alert("Erro ao criar: " + (err.detail || JSON.stringify(err)));
            }
        } catch (e) {
            console.error(e);
            alert("Erro de conexão.");
        } finally {
            setLoading(false);
        }
    };

    const addSkill = () => {
        setFormData(prev => ({
            ...prev,
            skills: [...prev.skills, { name: '', type: 'Attack', isSpecial: false }]
        }));
    };

    const removeSkill = (index) => {
        setFormData(prev => ({
            ...prev,
            skills: prev.skills.filter((_, i) => i !== index)
        }));
    };

    const updateSkill = (index, field, value) => {
        setFormData(prev => {
            const newSkills = [...prev.skills];
            newSkills[index] = { ...newSkills[index], [field]: value };
            return { ...prev, skills: newSkills };
        });
    };

    return (
        <div className="animate-fade-in bg-slate-800 p-6 rounded-2xl shadow-xl border border-slate-700 max-w-2xl mx-auto">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl text-cyan-300 font-bold font-display">{initialHero ? "Editar Herói" : "Criar Novo Herói"}</h2>
                {!initialHero && (
                    <button onClick={() => setShowImport(!showImport)} className="text-xs bg-slate-700 hover:bg-slate-600 px-3 py-1 rounded text-white font-bold transition border border-slate-600">
                        {showImport ? "Cancelar Importação" : "Importar JSON"}
                    </button>
                )}
            </div>

            {showImport && (
                <div className="mb-6 bg-slate-900 p-4 rounded border border-cyan-900">
                    <p className="text-xs text-slate-400 mb-2">Cole o JSON do herói aqui:</p>
                    <textarea
                        className="w-full h-32 bg-slate-800 text-xs text-white p-2 border border-slate-700 rounded font-mono focus:border-cyan-500 outline-none"
                        value={importText}
                        onChange={e => setImportText(e.target.value)}
                        placeholder='{ "name": "Mônica", "skills": [...] }'
                    />
                    <button onClick={handleImportJson} className="mt-2 w-full text-xs bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded font-bold transition">
                        Processar e Carregar
                    </button>
                </div>
            )}
            <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                    <input className="bg-slate-900 border border-slate-600 rounded p-3 w-full text-white" placeholder="Nome (ex: Sonic)" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                    <input className="bg-slate-900 border border-slate-600 rounded p-3 w-full text-white" placeholder="Classe (ex: Corredor)" value={formData.role} onChange={e => setFormData({ ...formData, role: e.target.value })} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <input className="bg-slate-900 border border-slate-600 rounded p-3 w-full text-white" placeholder="Universo (ex: Sega)" value={formData.universe} onChange={e => setFormData({ ...formData, universe: e.target.value })} />
                    <div className="flex gap-2">
                        <div className="w-1/2">
                            <label className="text-[10px] text-slate-400 block mb-1">Max HP</label>
                            <input type="number" className="bg-slate-900 border border-slate-600 rounded p-3 w-full text-white" value={formData.max_hp} onChange={e => setFormData({ ...formData, max_hp: parseInt(e.target.value) })} />
                        </div>
                        <div className="w-1/2">
                            <label className="text-[10px] text-slate-400 block mb-1">Max AP</label>
                            <input type="number" className="bg-slate-900 border border-slate-600 rounded p-3 w-full text-white" value={formData.max_ap} onChange={e => setFormData({ ...formData, max_ap: parseInt(e.target.value) })} />
                        </div>
                    </div>
                </div>

                <div>
                    <label className="block text-xs text-slate-400 mb-1">Imagem do Herói</label>
                    <div className="flex gap-2 items-center">
                        <input type="file" onChange={handleFileUpload} className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer" />
                        {uploading && <RefreshCw className="animate-spin text-white" size={20} />}
                        {formData.image_url && <img src={formData.image_url} alt="Preview" className="h-10 w-10 rounded object-cover border border-slate-600" />}
                    </div>
                </div>

                <input className="bg-slate-900 border border-slate-600 rounded p-3 w-full text-white" placeholder="Visual Prompt (para IA gerar imagem futuro)" value={formData.visual_prompt} onChange={e => setFormData({ ...formData, visual_prompt: e.target.value })} />

                {/* Dynamic Skills List */}
                <div className="space-y-2">
                    <div className="flex justify-between items-center">
                        <label className="block text-xs text-slate-400">Habilidades</label>
                        <button onClick={addSkill} className="text-xs bg-cyan-700 hover:bg-cyan-600 text-white px-2 py-1 rounded font-bold">+ Nova Habilidade</button>
                    </div>

                    {formData.skills.map((skill, idx) => (
                        <div key={idx} className="flex gap-2 items-center bg-slate-900/50 p-2 rounded border border-slate-700">
                            <input
                                className="flex-1 bg-slate-900 border border-slate-600 rounded p-2 text-white text-sm"
                                placeholder="Nome da Habilidade"
                                value={skill.name}
                                onChange={e => updateSkill(idx, 'name', e.target.value)}
                            />
                            <select
                                className="bg-slate-800 text-white text-xs p-2 rounded border border-slate-600"
                                value={skill.type}
                                onChange={e => updateSkill(idx, 'type', e.target.value)}
                            >
                                <option value="Attack">Ataque</option>
                                <option value="Defense">Defesa</option>
                                <option value="Boost">Boost</option>
                                <option value="Heal">Cura</option>
                            </select>
                            <label className="flex items-center gap-1 text-xs text-yellow-400 whitespace-nowrap cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    className="w-4 h-4 accent-yellow-500"
                                    checked={skill.isSpecial}
                                    onChange={e => updateSkill(idx, 'isSpecial', e.target.checked)}
                                />
                                Especial (AP)
                            </label>
                            <button onClick={() => removeSkill(idx)} className="text-red-500 hover:text-red-400 font-bold px-2">X</button>
                        </div>
                    ))}
                    {formData.skills.length === 0 && <p className="text-xs text-slate-600 italic">Nenhuma habilidade adicionada.</p>}
                </div>

                <div className="grid grid-cols-3 gap-2">
                    <SelectAttr label="DES" value={formData.attributes.destreza} onChange={v => setFormData({ ...formData, attributes: { ...formData.attributes, destreza: v } })} color="red" />
                    <SelectAttr label="INT" value={formData.attributes.inteligencia} onChange={v => setFormData({ ...formData, attributes: { ...formData.attributes, inteligencia: v } })} color="blue" />
                    <SelectAttr label="MOB" value={formData.attributes.mobilidade} onChange={v => setFormData({ ...formData, attributes: { ...formData.attributes, mobilidade: v } })} color="green" />
                </div>
            </div>

            <button onClick={handleSubmit} disabled={loading} className="w-full py-3 bg-blue-600 rounded-xl font-bold hover:bg-blue-500 text-white mt-4 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors shadow-lg">
                {loading ? <RefreshCw className="animate-spin" /> : <Save />} SALVAR HERÓI
            </button>
        </div>
    );
}
