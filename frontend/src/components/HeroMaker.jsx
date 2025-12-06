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
    const [formData, setFormData] = useState(initialHero ? {
        ...initialHero,
        skills: Array.isArray(initialHero.skills) ? initialHero.skills.join('\n') : initialHero.skills || '',
    } : {
        name: '', role: '', universe: '', image_url: '', visual_prompt: '',
        max_hp: 10, max_ap: 3, skills: '',
        attributes: { destreza: 'd6', inteligencia: 'd6', mobilidade: 'd6' }
    });
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);

    // Reset loop if initialHero changes to null (create mode) or new hero
    React.useEffect(() => {
        if (initialHero) {
            setFormData({
                ...initialHero,
                skills: Array.isArray(initialHero.skills) ? initialHero.skills.join('\n') : initialHero.skills || '',
            });
        } else {
            setFormData({
                name: '', role: '', universe: '', image_url: '', visual_prompt: '',
                max_hp: 10, max_ap: 3, skills: '',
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

        // Convert comma/newline separated skills to array if it's a string
        let skillsArray = [];
        if (formData.skills) {
            skillsArray = formData.skills.split(/[\n,]/).map(s => s.trim()).filter(s => s);
        }

        const payload = {
            ...formData,
            skills: skillsArray,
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
                alert("Herói Criado!");
                setFormData({
                    name: '', role: '', universe: '', image_url: '', visual_prompt: '',
                    max_hp: 10, max_ap: 3, skills: '',
                    attributes: { destreza: 'd6', inteligencia: 'd6', mobilidade: 'd6' }
                });
                onHeroCreated();
            } else {
                alert("Erro ao criar.");
            }
        } catch (e) {
            console.error(e);
            alert("Erro de conexão.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="animate-fade-in bg-slate-800 p-6 rounded-2xl shadow-xl border border-slate-700 max-w-2xl mx-auto">
            <h2 className="text-2xl text-cyan-300 mb-6 font-bold font-display">{initialHero ? "Editar Herói" : "Criar Novo Herói"}</h2>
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

                <textarea className="bg-slate-900 border border-slate-600 rounded p-3 w-full text-white text-sm" rows="2" placeholder="Habilidades (separe por vírgula ou linha nova)" value={formData.skills} onChange={e => setFormData({ ...formData, skills: e.target.value })}></textarea>

                <div className="grid grid-cols-3 gap-2">
                    <SelectAttr label="DES" value={formData.attributes.destreza} onChange={v => setFormData({ ...formData, attributes: { ...formData.attributes, destreza: v } })} color="red" />
                    <SelectAttr label="INT" value={formData.attributes.inteligencia} onChange={v => setFormData({ ...formData, attributes: { ...formData.attributes, inteligencia: v } })} color="blue" />
                    <SelectAttr label="MOB" value={formData.attributes.mobilidade} onChange={v => setFormData({ ...formData, attributes: { ...formData.attributes, mobilidade: v } })} color="green" />
                </div>

                <button onClick={handleSubmit} disabled={loading} className="w-full py-3 bg-blue-600 rounded-xl font-bold hover:bg-blue-500 text-white mt-4 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors shadow-lg">
                    {loading ? <RefreshCw className="animate-spin" /> : <Save />} SALVAR HERÓI
                </button>
            </div>
        </div>
    );
}
