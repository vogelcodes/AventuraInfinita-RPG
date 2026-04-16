import React from 'react';
import { Trash2, Edit, Heart, Zap, Plus } from 'lucide-react';

export default function PlayView({ heroes, onUpdate, onEdit, onCreateNew }) {
    const deleteCharacter = async (id) => {
        if (confirm('Deletar herói?')) {
            await fetch(`/api/heroes/${id}`, { method: 'DELETE' });
            onUpdate();
        }
    };

    return (
        <div className="animate-fade-in">
            {/* Create New Hero Button */}
            <div className="mb-6">
                <button
                    onClick={onCreateNew}
                    className="flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-500 text-white rounded-xl font-bold cursor-pointer transition-colors shadow-lg"
                >
                    <Plus size={20} /> Criar Novo Herói
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {heroes.map(char => (
                    <div key={char.id} className="relative group">
                        <div className="absolute top-2 right-2 z-20 flex gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                            <button onClick={() => onEdit(char)} className="bg-blue-600 text-white p-2 rounded-full cursor-pointer hover:bg-blue-500 shadow-sm"><Edit size={16} /></button>
                            <button onClick={() => deleteCharacter(char.id)} className="bg-red-600 text-white p-2 rounded-full cursor-pointer hover:bg-red-500 shadow-sm"><Trash2 size={16} /></button>
                        </div>
                        <div className="card-container bg-slate-100 rounded-xl overflow-hidden border-4 border-slate-800 text-slate-800 shadow-lg">
                            <div className="bg-slate-800 text-white p-3 relative h-24 overflow-hidden">
                                {char.image_url && <img src={char.image_url} alt={char.name} className="absolute top-0 right-0 w-24 h-24 object-cover opacity-50 mask-image-gradient" />}
                                <div className="relative z-10">
                                    <h3 className="text-xl font-display uppercase tracking-wider pr-16">{char.name}</h3>
                                    <p className="text-xs uppercase text-slate-400 font-bold">{char.role}</p>
                                    <div className="flex gap-3 mt-1">
                                        <span className="text-pink-400 font-bold text-xs flex items-center gap-1"><Heart size={12} fill="currentColor" /> {char.current_hp || char.max_hp}/{char.max_hp}</span>
                                        <span className="text-yellow-400 font-bold text-xs flex items-center gap-1"><Zap size={12} fill="currentColor" /> {char.current_ap || char.max_ap}/{char.max_ap}</span>
                                    </div>
                                </div>
                            </div>
                            <div className="p-4 grid grid-cols-3 gap-2 text-center relative bg-slate-100">
                                <div className="font-bold text-red-600 border border-red-200 bg-red-50 rounded p-1 flex flex-col justify-center">
                                    <span className="text-[10px] uppercase text-slate-400">Des</span>
                                    <span className="text-xl text-black font-black">{char.attributes.destreza}</span>
                                </div>
                                <div className="font-bold text-blue-600 border border-blue-200 bg-blue-50 rounded p-1 flex flex-col justify-center">
                                    <span className="text-[10px] uppercase text-slate-400">Int</span>
                                    <span className="text-xl text-black font-black">{char.attributes.inteligencia}</span>
                                </div>
                                <div className="font-bold text-green-600 border border-green-200 bg-green-50 rounded p-1 flex flex-col justify-center">
                                    <span className="text-[10px] uppercase text-slate-400">Mob</span>
                                    <span className="text-xl text-black font-black">{char.attributes.mobilidade}</span>
                                </div>
                            </div>
                            {char.skills && char.skills.length > 0 && (
                                <div className="px-4 pb-2">
                                    <p className="text-xs font-bold text-slate-500 mb-1">Habilidades:</p>
                                    <div className="flex flex-wrap gap-1">
                                        {char.skills.map((s, i) => {
                                            const skillName = typeof s === 'object' ? s.name : s;
                                            const isSpecial = typeof s === 'object' && s.isSpecial;
                                            return (
                                                <span
                                                    key={i}
                                                    className={`text-[10px] px-2 py-1 rounded font-bold ${isSpecial ? 'bg-yellow-200 text-yellow-700' : 'bg-slate-200 text-slate-700'}`}
                                                >
                                                    {isSpecial && '⚡'}{skillName}
                                                </span>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            {char.universe && (
                                <div className="bg-slate-200 p-2 text-center text-xs font-bold uppercase tracking-widest text-slate-500">
                                    {char.universe}
                                </div>
                            )}
                        </div>
                    </div>
                ))}
                {heroes.length === 0 && <p className="text-slate-500 col-span-full text-center mt-10">Sem heróis. Clique em "Criar Novo Herói".</p>}
            </div>
        </div>
    );
}
