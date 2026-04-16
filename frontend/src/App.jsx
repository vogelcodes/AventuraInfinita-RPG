import React, { useState, useEffect } from 'react';
import { Plus, Dice5, Brain, Printer, BookOpen } from 'lucide-react';
import HeroMaker from './components/HeroMaker';
import PlayView from './components/PlayView';
import GameMasterEngine from './components/GameMasterEngine';
import AdventureEditor from './components/AdventureEditor';

// Generic Nav Button
const NavButton = ({ active, onClick, icon: Icon, label }) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all text-sm whitespace-nowrap cursor-pointer ${active
      ? 'bg-blue-600 text-white shadow-lg scale-105'
      : 'text-slate-400 hover:text-white hover:bg-slate-700'
      }`}
  >
    <Icon size={18} />
    {label}
  </button>
);

function App() {
  const [view, setView] = useState('dm'); // dm, play, adventures, editor
  const [heroes, setHeroes] = useState([]);
  const [editingHero, setEditingHero] = useState(null);
  const [editingAdventure, setEditingAdventure] = useState(null);

  // Load characters from API
  const fetchHeroes = async () => {
    try {
      const res = await fetch('/api/heroes');
      if (res.ok) {
        const data = await res.json();
        setHeroes(data);
      }
    } catch (err) {
      console.error("Failed to fetch heroes:", err);
    }
  };

  useEffect(() => {
    fetchHeroes();
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 text-white font-body">
      <div className="p-4 max-w-7xl mx-auto pb-20">
        {/* Header */}
        {/* Header - Mobile Responsive */}
        <header className="flex flex-col md:flex-row justify-between items-center mb-6 no-print gap-4 border-b border-slate-700 pb-4">
          <div className="flex items-center gap-3 w-full justify-center md:w-auto md:justify-start">
            <h1 className="text-2xl md:text-3xl text-yellow-400 drop-shadow-md tracking-wider font-display text-center">⚔️ Aventura Infinita</h1>
          </div>
          <div className="flex w-full md:w-auto items-center justify-between md:justify-end gap-2">
            <nav className="flex gap-2 bg-slate-800 p-1 rounded-full overflow-x-auto max-w-full no-scrollbar">
              <NavButton active={view === 'dm'} onClick={() => setView('dm')} icon={Brain} label="Mestre" />
              <NavButton active={view === 'play' || view === 'editor'} onClick={() => setView('play')} icon={Dice5} label="Fichas" />
              <NavButton active={view === 'adventures'} onClick={() => { setView('adventures'); setEditingAdventure(null); }} icon={BookOpen} label="Aventuras" />
            </nav>
            <button onClick={() => window.print()} className="no-print p-2 rounded-full bg-slate-700 hover:bg-slate-600 text-white transition-colors cursor-pointer flex-shrink-0" title="Imprimir">
              <Printer size={20} />
            </button>
          </div>
        </header>

        {/* Views */}
        <main>
          {view === 'editor' && <HeroMaker onHeroCreated={() => { fetchHeroes(); setEditingHero(null); setView('play'); }} initialHero={editingHero} />}
          {view === 'play' && <PlayView heroes={heroes} onUpdate={fetchHeroes} onEdit={(hero) => { setEditingHero(hero); setView('editor'); }} onCreateNew={() => { setEditingHero(null); setView('editor'); }} />}
          {view === 'adventures' && <AdventureEditor adventure={editingAdventure} onSave={() => { setEditingAdventure(null); }} onCancel={() => setView('dm')} />}
          {view === 'dm' && <GameMasterEngine heroes={heroes} onEditAdventure={(adv) => { setEditingAdventure(adv); setView('adventures'); }} />}
        </main>
      </div>
    </div>
  );
}

export default App;
