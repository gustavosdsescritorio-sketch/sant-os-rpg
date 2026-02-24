import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Terminal, Save, Play, BookOpen, Cpu, ChevronRight, Loader2, Image as ImageIcon, Lock, User as UserIcon, LogOut } from 'lucide-react';
import { generateNarrative, generateImage, GameState, ChatMessage } from './services/gemini';
import { saveGame, listSaves, loadSave, SaveFile, login, register, logout, getAuthToken, User } from './services/db';

// --- STYLES & THEME ---
// Using a "SANT-OS" Terminal Theme
const THEME = {
  bg: "bg-zinc-950",
  text: "text-emerald-400",
  accent: "text-amber-400",
  border: "border-emerald-900/50",
  panel: "bg-zinc-900/50",
  font: "font-mono",
};

// --- COMPONENTS ---

const TypewriterText = ({ text, onComplete }: { text: string; onComplete?: () => void }) => {
  const [displayed, setDisplayed] = useState('');
  
  useEffect(() => {
    let i = 0;
    const timer = setInterval(() => {
      if (i < text.length) {
        setDisplayed((prev) => prev + text.charAt(i));
        i++;
      } else {
        clearInterval(timer);
        onComplete?.();
      }
    }, 10); // Speed of typing
    return () => clearInterval(timer);
  }, [text]);

  return <span>{displayed}</span>;
};

// --- SCREENS ---

// 0. LOGIN
const LoginScreen = ({ onLogin }: { onLogin: (user: User) => void }) => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const user = isRegistering 
        ? await register(username, password)
        : await login(username, password);

      if (user) {
        onLogin(user);
      } else {
        setError(isRegistering ? 'Registration failed. Username may be taken.' : 'Invalid credentials.');
      }
    } catch (err) {
      setError('An error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`h-full flex flex-col items-center justify-center ${THEME.text} ${THEME.font} p-8`}>
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md space-y-8"
      >
        <div className="text-center space-y-4">
          <div className="w-20 h-20 bg-emerald-900/20 rounded-full flex items-center justify-center mx-auto border border-emerald-500/30">
            <Lock size={32} />
          </div>
          <h1 className="text-3xl font-bold tracking-tighter">SANT-OS ACCESS</h1>
          <p className="text-emerald-600 tracking-widest text-xs">AUTHENTICATION REQUIRED</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 bg-zinc-900/30 p-8 border border-emerald-900/50 rounded-lg">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-widest text-emerald-600">Username</label>
            <div className="relative">
              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-700" size={16} />
              <input 
                type="text" 
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-zinc-950 border border-emerald-900/50 p-3 pl-10 focus:border-emerald-500 focus:outline-none text-sm"
                placeholder="OPERATOR_ID"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs uppercase tracking-widest text-emerald-600">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-700" size={16} />
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-zinc-950 border border-emerald-900/50 p-3 pl-10 focus:border-emerald-500 focus:outline-none text-sm"
                placeholder="ACCESS_CODE"
                required
              />
            </div>
          </div>

          {error && <div className="text-red-400 text-xs text-center">{error}</div>}

          <button 
            type="submit" 
            disabled={loading}
            className="w-full py-3 bg-emerald-900/30 border border-emerald-500/50 hover:bg-emerald-500 hover:text-black transition-all font-bold tracking-widest flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? <Loader2 className="animate-spin" size={16} /> : (isRegistering ? 'REGISTER IDENTITY' : 'AUTHENTICATE')}
          </button>
        </form>

        <div className="text-center">
          <button 
            onClick={() => { setIsRegistering(!isRegistering); setError(''); }}
            className="text-xs text-emerald-600 hover:text-emerald-400 hover:underline"
          >
            {isRegistering ? 'ALREADY HAVE AN ID? LOGIN' : 'NEW OPERATOR? REGISTER'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// 1. LAUNCHER
const Launcher = ({ onStartNew, onContinue, onLoadLog, onLogout, user }: any) => {
  const [saves, setSaves] = useState<SaveFile[]>([]);
  const [showSaves, setShowSaves] = useState(false);

  useEffect(() => {
    if (showSaves) {
      listSaves().then(setSaves);
    }
  }, [showSaves]);

  return (
    <div className={`h-full flex flex-col items-center justify-center ${THEME.text} ${THEME.font} p-8`}>
      <div className="absolute top-4 right-4 flex items-center gap-4">
        <div className="text-xs text-emerald-700">OPERATOR: <span className="text-emerald-400">{user?.username}</span></div>
        <button onClick={onLogout} className="p-2 hover:text-red-400 transition-colors" title="Logout">
          <LogOut size={16} />
        </button>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-12 text-center space-y-4"
      >
        <div className="w-24 h-24 bg-emerald-900/20 rounded-full flex items-center justify-center mx-auto border border-emerald-500/30 mb-6">
          <Cpu size={48} />
        </div>
        <h1 className="text-4xl md:text-6xl font-bold tracking-tighter">SANT-OS</h1>
        <p className="text-emerald-600 tracking-widest text-sm">OMNI-ENGINE RPG v7.0</p>
        <div className="h-px w-32 bg-emerald-800 mx-auto mt-4" />
      </motion.div>

      <div className="w-full max-w-md space-y-4">
        {!showSaves ? (
          <>
            <MenuButton icon={<Play />} label="NOVO MUNDO" onClick={onStartNew} delay={0.1} />
            <MenuButton icon={<Save />} label="CONTINUAR JOGO" onClick={() => setShowSaves(true)} delay={0.2} />
            <MenuButton icon={<BookOpen />} label="LOG DE MUNDO" onClick={onLoadLog} delay={0.3} />
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm uppercase tracking-widest">Select Save File</h3>
              <button onClick={() => setShowSaves(false)} className="text-xs hover:underline">BACK</button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-2 pr-2 scrollbar-thin scrollbar-thumb-emerald-900">
              {saves.length === 0 && <p className="text-zinc-500 text-center py-4">No data found.</p>}
              {saves.map((save) => (
                <button
                  key={save.id}
                  onClick={() => onContinue(save)}
                  className="w-full text-left p-4 border border-emerald-900/30 hover:bg-emerald-900/10 hover:border-emerald-500/50 transition-all group"
                >
                  <div className="flex justify-between items-center">
                    <span className="font-bold group-hover:text-emerald-300">{save.title}</span>
                    <span className="text-xs text-emerald-700">{new Date(save.updated_at!).toLocaleDateString()}</span>
                  </div>
                  <p className="text-xs text-emerald-600/70 mt-1 truncate">{save.description}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      
      <div className="absolute bottom-8 text-xs text-emerald-800">
        SYSTEM OPERATIONAL // WAITING FOR INPUT
      </div>
    </div>
  );
};

const MenuButton = ({ icon, label, onClick, delay }: any) => (
  <motion.button
    initial={{ opacity: 0, x: -20 }}
    animate={{ opacity: 1, x: 0 }}
    transition={{ delay }}
    onClick={onClick}
    className="w-full flex items-center gap-4 p-4 border border-emerald-900/50 bg-zinc-900/30 hover:bg-emerald-900/20 hover:border-emerald-500 transition-all group text-left"
  >
    <span className="group-hover:text-emerald-300 transition-colors">{icon}</span>
    <span className="font-bold tracking-widest group-hover:translate-x-1 transition-transform">{label}</span>
  </motion.button>
);

// 2. SETUP
const Setup = ({ onStartGame, onBack }: any) => {
  const [formData, setFormData] = useState({
    worldName: '',
    context: '',
    rules: '',
    protagonist: '',
    facts: ''
  });

  const handleChange = (e: any) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div className={`h-full flex flex-col ${THEME.text} ${THEME.font} p-4 md:p-8 max-w-4xl mx-auto overflow-y-auto`}>
      <div className="flex items-center gap-4 mb-8">
        <button onClick={onBack} className="hover:text-white transition-colors"><ChevronRight className="rotate-180" /></button>
        <h2 className="text-2xl font-bold tracking-tight">INITIALIZE NEW WORLD</h2>
      </div>

      <div className="space-y-6">
        <InputGroup label="1. NOME DO MUNDO" name="worldName" value={formData.worldName} onChange={handleChange} placeholder="Ex: Neo-Tokyo 2099" />
        <InputGroup label="2. CONTEXTO GERAL E TOM" name="context" value={formData.context} onChange={handleChange} placeholder="Ex: Cyberpunk sombrio, alta tecnologia, baixa qualidade de vida..." textarea />
        <InputGroup label="3. REGRAS E MECÂNICAS" name="rules" value={formData.rules} onChange={handleChange} placeholder="Ex: Magia é proibida e causa dano físico. Combate é letal." textarea />
        <InputGroup label="4. DADOS DO PROTAGONISTA" name="protagonist" value={formData.protagonist} onChange={handleChange} placeholder="Nome, Classe, Aparência, Motivação..." textarea />
        <InputGroup label="5. FATOS INICIAIS" name="facts" value={formData.facts} onChange={handleChange} placeholder="Personagens conhecidos, locais importantes, inventário inicial..." textarea />
      </div>

      <div className="mt-8 flex justify-end">
        <button
          onClick={() => onStartGame(formData)}
          className="px-8 py-3 bg-emerald-900/30 border border-emerald-500/50 hover:bg-emerald-500 hover:text-black transition-all font-bold tracking-widest flex items-center gap-2"
        >
          <Play size={16} /> INICIAR SIMULAÇÃO
        </button>
      </div>
    </div>
  );
};

const InputGroup = ({ label, name, value, onChange, placeholder, textarea }: any) => (
  <div className="space-y-2">
    <label className="text-xs uppercase tracking-widest text-emerald-600">{label}</label>
    {textarea ? (
      <textarea
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full bg-zinc-900/50 border border-emerald-900/50 p-4 focus:border-emerald-500 focus:outline-none min-h-[100px] text-sm"
      />
    ) : (
      <input
        type="text"
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full bg-zinc-900/50 border border-emerald-900/50 p-4 focus:border-emerald-500 focus:outline-none text-sm"
      />
    )}
  </div>
);

// 3. ENGINE (GAMEPLAY)
const Engine = ({ gameState, onSave, onExit }: { gameState: GameState; onSave: (gs: GameState) => void; onExit: () => void }) => {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<ChatMessage[]>(gameState.history || []);
  const [loading, setLoading] = useState(false);
  const [currentMemory, setCurrentMemory] = useState<any>(gameState.memory ? JSON.parse(gameState.memory) : {});
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Initial greeting if history is empty
  useEffect(() => {
    if (history.length === 0) {
      handleAction("INICIAR JOGO");
    }
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history, loading]);

  const handleAction = async (actionText: string) => {
    if (!actionText.trim()) return;
    
    const newHistory = [...history, { role: 'user', content: actionText, timestamp: Date.now() }];
    // @ts-ignore
    setHistory(newHistory);
    setInput('');
    setLoading(true);

    // Call AI
    const result = await generateNarrative(newHistory, actionText, {
      ...gameState,
      history: newHistory,
      memory: JSON.stringify(currentMemory)
    });

    // Update Memory
    setCurrentMemory(result.memory);

    // Generate Image if prompt exists
    let imageUrl = undefined;
    if (result.visualPrompt) {
      const img = await generateImage(result.visualPrompt);
      if (img) {
        imageUrl = img;
        setCurrentImage(img);
      }
    }

    const assistantMessage: ChatMessage = {
      role: 'model',
      content: result.text,
      timestamp: Date.now(),
      image: imageUrl,
      visualPrompt: result.visualPrompt
    };

    const updatedHistory = [...newHistory, assistantMessage];
    // @ts-ignore
    setHistory(updatedHistory);
    setLoading(false);

    // Auto-save
    onSave({
      ...gameState,
      history: updatedHistory,
      memory: JSON.stringify(result.memory)
    });
  };

  return (
    <div className="h-full flex flex-col md:flex-row overflow-hidden">
      {/* LEFT: MAIN TERMINAL */}
      <div className="flex-1 flex flex-col h-full relative">
        {/* Header */}
        <div className="h-12 border-b border-emerald-900/50 flex items-center justify-between px-4 bg-zinc-950/80 backdrop-blur">
          <div className="flex items-center gap-2 text-xs font-bold tracking-widest">
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
            SANT-OS CONNECTED
          </div>
          <div className="flex gap-2">
            <button onClick={() => onSave({ ...gameState, history, memory: JSON.stringify(currentMemory) })} className="p-2 hover:text-white" title="Force Save"><Save size={16} /></button>
            <button onClick={onExit} className="p-2 hover:text-red-400" title="Exit"><Terminal size={16} /></button>
          </div>
        </div>

        {/* Output Log */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 scrollbar-thin scrollbar-thumb-emerald-900">
          {history.map((msg, idx) => (
            <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-3xl ${msg.role === 'user' ? 'text-right text-emerald-600 italic' : 'text-emerald-300'}`}>
                {msg.role === 'user' ? (
                  <span className="border-b border-emerald-900/50 pb-1">{msg.content}</span>
                ) : (
                  <div className="prose prose-invert prose-emerald max-w-none">
                     {/* We render text directly, could use Markdown component if needed */}
                     <div className="whitespace-pre-wrap leading-relaxed font-serif md:font-mono text-lg md:text-base">
                        {msg.content}
                     </div>
                     {msg.image && (
                       <motion.div 
                         initial={{ opacity: 0, scale: 0.95 }}
                         animate={{ opacity: 1, scale: 1 }}
                         className="mt-6 rounded-lg overflow-hidden border border-emerald-900/50 shadow-2xl"
                       >
                         <img src={msg.image} alt="Generated Scene" className="w-full max-h-96 object-cover" />
                         <div className="bg-black/50 p-2 text-[10px] text-emerald-600 font-mono truncate">
                           PROMPT: {msg.visualPrompt}
                         </div>
                       </motion.div>
                     )}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-emerald-700 animate-pulse">
              <Loader2 className="animate-spin" size={16} />
              <span className="text-xs tracking-widest">PROCESSING NARRATIVE...</span>
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="p-4 bg-zinc-950 border-t border-emerald-900/50">
          <div className="relative max-w-4xl mx-auto">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAction(input)}
              placeholder="O que você faz agora?"
              className="w-full bg-zinc-900/50 border border-emerald-900/50 p-4 pr-12 text-emerald-100 focus:border-emerald-500 focus:outline-none font-mono shadow-inner"
              autoFocus
            />
            <button 
              onClick={() => handleAction(input)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 hover:text-white text-emerald-600 transition-colors"
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT: DATA PANEL (Desktop only or Toggle) */}
      <div className="hidden xl:flex w-80 border-l border-emerald-900/50 bg-zinc-950/50 flex-col text-xs">
        <div className="p-4 border-b border-emerald-900/50 font-bold tracking-widest flex items-center gap-2">
          <Cpu size={14} /> SYSTEM MEMORY
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Current Location */}
          <div className="space-y-1">
            <label className="text-emerald-700 uppercase tracking-wider text-[10px]">Location</label>
            <div className="p-2 bg-emerald-900/10 border border-emerald-900/30 rounded text-emerald-300">
              {currentMemory.location || "UNKNOWN"}
            </div>
          </div>

          {/* Time */}
          <div className="space-y-1">
            <label className="text-emerald-700 uppercase tracking-wider text-[10px]">Chronology</label>
            <div className="p-2 bg-emerald-900/10 border border-emerald-900/30 rounded text-emerald-300">
              {currentMemory.time || "UNKNOWN"}
            </div>
          </div>

          {/* NPCs */}
          <div className="space-y-1">
            <label className="text-emerald-700 uppercase tracking-wider text-[10px]">Active Entities</label>
            <div className="space-y-1">
              {currentMemory.npcs?.map((npc: string, i: number) => (
                <div key={i} className="p-1 px-2 bg-emerald-900/5 border-l-2 border-emerald-700 text-emerald-400">
                  {npc}
                </div>
              )) || <span className="text-zinc-600">None detected</span>}
            </div>
          </div>

          {/* Plots */}
          <div className="space-y-1">
            <label className="text-emerald-700 uppercase tracking-wider text-[10px]">Open Threads</label>
            <div className="space-y-1">
              {currentMemory.plots?.map((plot: string, i: number) => (
                <div key={i} className="p-2 bg-amber-900/10 border border-amber-900/30 text-amber-500/80 rounded">
                  {plot}
                </div>
              )) || <span className="text-zinc-600">None</span>}
            </div>
          </div>
        </div>

        {/* Visual Preview (Last Image) */}
        {currentImage && (
          <div className="p-4 border-t border-emerald-900/50">
            <div className="text-[10px] text-emerald-700 mb-2 uppercase tracking-wider flex items-center gap-2">
              <ImageIcon size={10} /> Visual Buffer
            </div>
            <img src={currentImage} className="w-full rounded border border-emerald-900/30 opacity-50 hover:opacity-100 transition-opacity" />
          </div>
        )}
      </div>
    </div>
  );
};

// 4. LOG VIEWER
const LogViewer = ({ onBack }: any) => {
  const [saves, setSaves] = useState<SaveFile[]>([]);
  const [selectedSave, setSelectedSave] = useState<SaveFile | null>(null);

  useEffect(() => {
    listSaves().then(setSaves);
  }, []);

  return (
    <div className={`h-full flex flex-col ${THEME.text} ${THEME.font} p-8 max-w-6xl mx-auto`}>
      <div className="flex items-center gap-4 mb-8 border-b border-emerald-900/50 pb-4">
        <button onClick={onBack} className="hover:text-white transition-colors"><ChevronRight className="rotate-180" /></button>
        <h2 className="text-2xl font-bold tracking-tight">SYSTEM LOGS</h2>
      </div>

      <div className="flex-1 flex gap-8 overflow-hidden">
        {/* List */}
        <div className="w-1/3 border-r border-emerald-900/50 pr-4 overflow-y-auto space-y-2">
          {saves.map((save) => (
            <button
              key={save.id}
              onClick={() => setSelectedSave(save)}
              className={`w-full text-left p-4 border transition-all ${selectedSave?.id === save.id ? 'bg-emerald-900/30 border-emerald-500' : 'border-emerald-900/30 hover:bg-emerald-900/10'}`}
            >
              <div className="font-bold">{save.title}</div>
              <div className="text-xs text-emerald-600">{new Date(save.updated_at!).toLocaleString()}</div>
            </button>
          ))}
        </div>

        {/* Details */}
        <div className="flex-1 overflow-y-auto p-4 bg-zinc-900/30 border border-emerald-900/30 rounded">
          {selectedSave ? (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-white mb-2">{selectedSave.title}</h3>
                <p className="text-sm text-emerald-600 italic">{selectedSave.description}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-black/40 rounded border border-emerald-900/30">
                  <h4 className="text-xs uppercase tracking-widest text-emerald-500 mb-2">Protagonist</h4>
                  <p className="text-sm">{selectedSave.data.protagonist}</p>
                </div>
                <div className="p-4 bg-black/40 rounded border border-emerald-900/30">
                  <h4 className="text-xs uppercase tracking-widest text-emerald-500 mb-2">World Context</h4>
                  <p className="text-sm">{selectedSave.data.context}</p>
                </div>
              </div>

              <div>
                <h4 className="text-xs uppercase tracking-widest text-emerald-500 mb-2">Memory Dump</h4>
                <pre className="text-xs bg-black/60 p-4 rounded overflow-x-auto border border-emerald-900/30">
                  {JSON.stringify(JSON.parse(selectedSave.data.memory || '{}'), null, 2)}
                </pre>
              </div>

              <div>
                <h4 className="text-xs uppercase tracking-widest text-emerald-500 mb-2">Interaction Log ({selectedSave.data.history?.length || 0} entries)</h4>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-2">
                  {selectedSave.data.history?.map((msg: ChatMessage, i: number) => (
                    <div key={i} className={`text-xs p-2 rounded ${msg.role === 'user' ? 'bg-emerald-900/10 ml-8' : 'bg-black/20 mr-8'}`}>
                      <span className="font-bold opacity-50 block mb-1">{msg.role.toUpperCase()}</span>
                      {msg.content.substring(0, 150)}...
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-emerald-900 italic">
              SELECT A LOG ENTRY TO VIEW DETAILS
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// --- MAIN APP ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [screen, setScreen] = useState<'login' | 'launcher' | 'setup' | 'engine' | 'log'>('login');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [saveId, setSaveId] = useState<number | undefined>(undefined);

  // Check for existing session
  useEffect(() => {
    const userId = getAuthToken();
    if (userId) {
      // In a real app we would verify the token with the server
      // For now we just assume if ID is there, we are logged in (weak security for prototype)
      // But we don't have the username. Let's just set a placeholder or fetch it if we had an endpoint.
      // Since we don't have a /me endpoint, we'll force login if we don't have the user object in state,
      // OR we could store username in localstorage too.
      // Let's just default to login screen to be safe, unless we want to persist.
      // Actually, let's just clear it to force login for security as requested.
      setScreen('login');
    }
  }, []);

  const handleLogin = (loggedInUser: User) => {
    setUser(loggedInUser);
    setScreen('launcher');
  };

  const handleLogout = () => {
    logout();
    setUser(null);
    setScreen('login');
  };

  const handleStartNew = () => setScreen('setup');

  const handleLaunchGame = async (data: any) => {
    const initialState: GameState = {
      ...data,
      history: [],
      memory: JSON.stringify({ location: "Start", time: "Day 1", npcs: [], status: "Healthy", plots: [] })
    };
    
    // Create initial save
    const id = await saveGame({
      title: `SANT-OS_SAVE: ${data.worldName || "Untitled"}`,
      description: "New Game Started",
      data: initialState
    });
    
    if (id) setSaveId(id);
    setGameState(initialState);
    setScreen('engine');
  };

  const handleContinue = (save: SaveFile) => {
    setSaveId(save.id);
    setGameState(save.data);
    setScreen('engine');
  };

  const handleSave = async (currentGs: GameState) => {
    if (saveId) {
      await saveGame({
        id: saveId,
        title: currentGs.worldName,
        description: `Last active: ${new Date().toLocaleTimeString()}`,
        data: currentGs
      });
    }
  };

  return (
    <div className={`w-full h-screen ${THEME.bg} text-white overflow-hidden selection:bg-emerald-500/30`}>
      <AnimatePresence mode="wait">
        {screen === 'login' && (
          <motion.div key="login" className="h-full" exit={{ opacity: 0, scale: 0.95 }}>
            <LoginScreen onLogin={handleLogin} />
          </motion.div>
        )}
        {screen === 'launcher' && user && (
          <motion.div key="launcher" className="h-full" exit={{ opacity: 0, scale: 0.95 }}>
            <Launcher 
              onStartNew={handleStartNew} 
              onContinue={handleContinue} 
              onLoadLog={() => setScreen('log')} 
              onLogout={handleLogout}
              user={user}
            />
          </motion.div>
        )}
        {screen === 'setup' && (
          <motion.div key="setup" className="h-full" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }}>
            <Setup onStartGame={handleLaunchGame} onBack={() => setScreen('launcher')} />
          </motion.div>
        )}
        {screen === 'engine' && gameState && (
          <motion.div key="engine" className="h-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Engine gameState={gameState} onSave={handleSave} onExit={() => setScreen('launcher')} />
          </motion.div>
        )}
        {screen === 'log' && (
          <motion.div key="log" className="h-full" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}>
            <LogViewer onBack={() => setScreen('launcher')} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
