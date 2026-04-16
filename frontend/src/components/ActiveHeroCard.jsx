import React, { useState } from 'react';
import { Heart, Zap, Shield, Sword, TrendingUp } from 'lucide-react';

// Determine skill type based on object type or keywords
const getSkillType = (skill) => {
    if (typeof skill === 'object' && skill.type) {
        return skill.type.toLowerCase();
    }
    const name = typeof skill === 'object' ? skill.name : skill;
    const lower = (name || '').toLowerCase();

    // Fallback guessing
    if (lower.includes('cura') || lower.includes('heal') || lower.includes('vida') || lower.includes('restaur')) {
        if (lower.includes('grupo') || lower.includes('todos') || lower.includes('group') || lower.includes('all') || lower.includes('aura')) {
            return 'cure_group';
        }
        return 'cure_self'; // Default to self/target smart logic? Keep it simple
    }
    if (lower.includes('defesa') || lower.includes('escudo') || lower.includes('proteç') || lower.includes('bloque') || lower.includes('esquiv')) {
        return 'defense';
    }
    return 'attack';
};

const SkillButton = ({ skill, hero, onAction }) => {
    const skillName = typeof skill === 'object' ? skill.name : skill;
    const type = getSkillType(skill); // returns 'attack', 'defense', 'boost', 'heal' etc

    // Default configs
    const configs = {
        attack: {
            bg: 'bg-red-100 hover:bg-red-200',
            text: 'text-red-800',
            border: 'border-red-300',
            die: hero.attributes.destreza,
            actionType: 'attack'
        },
        defense: {
            bg: 'bg-green-100 hover:bg-green-200',
            text: 'text-green-800',
            border: 'border-green-300',
            die: hero.attributes.mobilidade,
            actionType: 'dodge' // Defense is usually a reaction, but can be a prepared action
        },
        heal: {
            bg: 'bg-pink-100 hover:bg-pink-200',
            text: 'text-pink-800',
            border: 'border-pink-300',
            die: hero.attributes.inteligencia,
            actionType: 'cure_self' // Default generic cure
        },
        cure: { // Alias for heal
            bg: 'bg-pink-100 hover:bg-pink-200',
            text: 'text-pink-800',
            border: 'border-pink-300',
            die: hero.attributes.inteligencia,
            actionType: 'cure_self'
        },
        cure_self: {
            bg: 'bg-pink-100 hover:bg-pink-200',
            text: 'text-pink-800',
            border: 'border-pink-300',
            die: hero.attributes.inteligencia,
            actionType: 'cure_self'
        },
        cure_group: { // usually special, but handling here
            bg: 'bg-cyan-100 hover:bg-cyan-200',
            text: 'text-cyan-800',
            border: 'border-cyan-300',
            die: hero.attributes.inteligencia,
            actionType: 'cure_group'
        },
        boost: {
            bg: 'bg-orange-100 hover:bg-orange-200',
            text: 'text-orange-800',
            border: 'border-orange-300',
            die: hero.attributes.inteligencia,
            actionType: 'boost'
        }
    };

    const config = configs[type] || configs['attack'];

    return (
        <button
            onClick={() => onAction(config.actionType, config.die)}
            className={`flex-1 ${config.bg} ${config.text} text-xs font-bold rounded py-1 border ${config.border} cursor-pointer uppercase truncate px-1 min-w-[60px]`}
            title={skillName}
        >
            {skillName} ({config.die})
        </button>
    );
};

export default function ActiveHeroCard({ hero, onAction, onStatChange }) {
    const [manualRoll, setManualRoll] = useState("");
    const [editingHp, setEditingHp] = useState(false);
    const [editingAp, setEditingAp] = useState(false);
    const [tempHp, setTempHp] = useState("");
    const [tempAp, setTempAp] = useState("");

    const handleManualAction = (type, attrName, dieType) => {
        if (!manualRoll) return alert("Digite o valor do dado físico!");
        const val = parseInt(manualRoll);
        if (isNaN(val)) return;
        onAction(hero.id, type, dieType, val);
        setManualRoll("");
    };

    const currentHp = hero.current_hp !== undefined ? hero.current_hp : (hero.max_hp || hero.maxHp);
    const maxHp = hero.max_hp || hero.maxHp || 10;
    const currentAp = hero.current_ap !== undefined ? hero.current_ap : (hero.max_ap || hero.maxAp);
    const maxAp = hero.max_ap || hero.maxAp || 3;

    const saveHp = () => {
        const val = parseInt(tempHp);
        if (!isNaN(val) && onStatChange) {
            onStatChange(hero.id, 'current_hp', Math.max(0, Math.min(maxHp, val)));
        }
        setEditingHp(false);
    };

    const saveAp = () => {
        const val = parseInt(tempAp);
        if (!isNaN(val) && onStatChange) {
            onStatChange(hero.id, 'current_ap', Math.max(0, val));
        }
        setEditingAp(false);
    };

    // Separate normal and special skills
    const skills = hero.skills || [];
    const normalSkills = skills.filter(s => typeof s !== 'object' || !s.isSpecial);
    const specialSkills = skills.filter(s => typeof s === 'object' && s.isSpecial);

    return (
        <div className={`bg-slate-100 text-slate-900 rounded-lg p-3 border-l-8 ${currentHp === 0 ? 'border-slate-500 opacity-60' : 'border-blue-600'} shadow-lg transition-all`}>
            <div className="flex justify-between items-start mb-2 gap-3">
                {/* Hero Image */}
                {hero.image_url && (
                    <img
                        src={hero.image_url}
                        alt={hero.name}
                        className="w-14 h-14 rounded-lg object-cover border-2 border-slate-300 flex-shrink-0"
                    />
                )}
                <div className="flex-1 min-w-0">
                    <h4 className="font-black text-lg leading-none font-display uppercase truncate">{hero.name}</h4>
                    <span className="text-xs font-bold text-slate-500 uppercase">{hero.role}</span>
                    {skills.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                            {skills.map((s, i) => {
                                const skillName = typeof s === 'object' ? s.name : s;
                                const isSpecial = typeof s === 'object' && s.isSpecial;
                                return (
                                    <span
                                        key={i}
                                        className={`text-[9px] px-1 rounded font-bold leading-tight ${isSpecial ? 'bg-yellow-200 text-yellow-700' : 'bg-slate-200 text-slate-600'}`}
                                    >
                                        {isSpecial && '⚡'}{skillName}
                                    </span>
                                );
                            })}
                        </div>
                    )}
                </div>
                <div className="text-right flex-shrink-0 space-y-1">
                    {/* Editable HP */}
                    <div className="font-black text-pink-600 flex items-center gap-1 justify-end text-lg">
                        <Heart size={16} fill="currentColor" />
                        {editingHp ? (
                            <input
                                type="number"
                                value={tempHp}
                                onChange={e => setTempHp(e.target.value)}
                                onBlur={saveHp}
                                onKeyDown={e => e.key === 'Enter' && saveHp()}
                                className="w-12 bg-white border border-pink-300 rounded text-center text-sm"
                                autoFocus
                            />
                        ) : (
                            <span
                                onClick={() => { setTempHp(String(currentHp)); setEditingHp(true); }}
                                className="cursor-pointer hover:bg-pink-200 px-1 rounded"
                                title="Clique para editar"
                            >
                                {currentHp}
                            </span>
                        )}
                        /{maxHp}
                    </div>
                    {/* Editable AP */}
                    <div className="font-black text-yellow-600 flex items-center gap-1 justify-end text-xs">
                        <Zap size={12} fill="currentColor" /> AP:
                        {editingAp ? (
                            <input
                                type="number"
                                value={tempAp}
                                onChange={e => setTempAp(e.target.value)}
                                onBlur={saveAp}
                                onKeyDown={e => e.key === 'Enter' && saveAp()}
                                className="w-10 bg-white border border-yellow-300 rounded text-center text-xs"
                                autoFocus
                            />
                        ) : (
                            <span
                                onClick={() => { setTempAp(String(currentAp)); setEditingAp(true); }}
                                className="cursor-pointer hover:bg-yellow-200 px-1 rounded"
                                title="Clique para editar"
                            >
                                {currentAp}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Ações */}
            {currentHp > 0 ? (
                <div className="space-y-2">
                    <div className="flex gap-1 flex-wrap">
                        <input
                            type="number"
                            placeholder="Dado"
                            value={manualRoll}
                            onChange={e => setManualRoll(e.target.value)}
                            className="w-16 bg-white border border-slate-300 rounded px-2 text-center font-bold text-lg"
                        />
                        {/* Show normal skills */}
                        {normalSkills.length > 0 ? (
                            normalSkills.map((skill, idx) => (
                                <SkillButton
                                    key={idx}
                                    skill={skill}
                                    hero={hero}
                                    onAction={(type, die) => handleManualAction(type, typeof skill === 'object' ? skill.name : skill, die)}
                                />
                            ))
                        ) : (
                            <button
                                onClick={() => handleManualAction('attack', 'Destreza', hero.attributes.destreza)}
                                className="flex-1 bg-red-100 hover:bg-red-200 text-red-800 text-xs font-bold rounded py-1 border border-red-300 cursor-pointer"
                            >
                                ATACAR ({hero.attributes.destreza})
                            </button>
                        )}
                    </div>

                    {/* Special Abilities (AP-based) */}
                    {specialSkills.map((skill, idx) => {
                        const skillType = getSkillType(skill);
                        // Determines icon and action
                        let icon = <Zap size={12} />;
                        let action = 'special_attack';

                        if (skillType === 'boost') { icon = <TrendingUp size={12} />; action = 'special_boost'; }
                        else if (skillType.includes('heal') || skillType.includes('cure')) { icon = <Heart size={12} />; action = skillType.includes('group') ? 'special_cure_group' : 'special_cure_self'; }
                        else if (skillType === 'defense') { icon = <Shield size={12} />; action = 'special_defense'; }

                        return (
                            <button
                                key={`special-${idx}`}
                                onClick={() => {
                                    if (currentAp > 0) {
                                        onAction(hero.id, action, skill.name, 99);
                                    } else {
                                        alert("Sem AP!");
                                    }
                                }}
                                className={`w-full text-xs font-bold rounded py-1 border flex items-center justify-center gap-1 uppercase transition-colors ${currentAp > 0
                                    ? 'bg-yellow-100 hover:bg-yellow-200 text-yellow-800 border-yellow-300 cursor-pointer'
                                    : 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
                                    }`}
                            >
                                {icon} {skill.name} (1 AP)
                            </button>
                        );
                    })}

                    {/* Fallback generic special if no special skills defined BUT has AP to burn? Nah, only specific */}
                </div>
            ) : (
                <div className="bg-slate-200 p-2 rounded text-center font-bold text-slate-500 text-sm uppercase tracking-wide">
                    Desmaiado (Precisa de cura)
                </div>
            )}
        </div>
    );
}
