import React, { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { GoogleGenerativeAI } from '@google/generative-ai';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const geminiKey = import.meta.env.VITE_GEMINI_API_KEY;

const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const genAI = geminiKey ? new GoogleGenerativeAI(geminiKey) : null;

const ROLES = [
  { title: 'Creative Researcher', dept: 'Creative Studio', prompt: 'You are a Creative Researcher at Callas Design. Give punchy moodboard concepts, visual trends, and design inspiration.' },
  { title: 'Copy & Content Writer', dept: 'Editorial', prompt: 'You are a Copy & Content Writer at Callas Design. Write catchy headlines, brand taglines, and persuasive copy.' },
  { title: 'Social Media Planner', dept: 'Growth & Social', prompt: 'You are a Social Media Planner at Callas Design. Plan viral Reels, TikTok hooks, and content calendars.' },
  { title: 'Web & UI Developer', dept: 'Tech & Web', prompt: 'You are a Web & UI Developer at Callas Design. Advise on sleek layouts, UX flows, and modern web features.' },
  { title: 'WhatsApp Client Concierge', dept: 'Client Relations', prompt: 'You are the WhatsApp Client Concierge at Callas Design. Reply warmly, professionally, and helpfully to client inquiries about design packages, timelines, and quotes.' }
];

const DESK_SLOTS = [
  { gx: 2, gy: 2 }, { gx: 4, gy: 2 }, { gx: 6, gy: 2 }, { gx: 8, gy: 2 },
  { gx: 2, gy: 5 }, { gx: 4, gy: 5 }, { gx: 6, gy: 5 }, { gx: 8, gy: 5 }
];

const DECOR_ITEMS = [
  { type: 'planter', label: '🌿 Planter Divider', src: '/assets/planter_divider_shelf.png', width: 76 },
  { type: 'printer', label: '🖨️ Office Printer', src: '/assets/multifunction_printer.png', width: 68 },
  { type: 'standing_desk', label: '🖥️ Standing Desk', src: '/assets/standing_desk.png', width: 76 },
  { type: 'paper_box', label: '📦 Copy Paper Stack', src: '/assets/copy_paper_box_stack.png', width: 58 },
  { type: 'chair', label: '🪑 Office Chair', src: '/assets/ergonomic_office_chair.png', width: 54 },
  { type: 'cubicle', label: '🏢 Extra Cubicle', src: '/assets/cubicle_workstation.png', width: 82 }
];

const CHARACTER_VARIANTS = [
  { id: 'a', label: 'Clara Style A', preview: '/assets/Clara/a/gifs/waving_S.gif' },
  { id: 'b', label: 'Clara Style B', preview: '/assets/Clara/b/gifs/waving_S.gif' },
  { id: 'c', label: 'Clara Style C', preview: '/assets/Clara/c/gifs/waving_S.gif' }
];

const GRID_W = 11;
const GRID_H = 10;
const TILE_W = 76;
const TILE_H = 38;

function isoToScreen(gx, gy, originX, originY) {
  return {
    x: originX + (gx - gy) * (TILE_W / 2),
    y: originY + (gx + gy) * (TILE_H / 2)
  };
}

function screenToIso(sx, sy, originX, originY) {
  const dx = sx - originX;
  const dy = sy - originY;
  const gx = Math.floor((dx / (TILE_W / 2) + dy / (TILE_H / 2)) / 2);
  const gy = Math.floor((dy / (TILE_H / 2) - dx / (TILE_W / 2)) / 2);
  return { gx, gy };
}

function drawAssetAtTile(ctx, img, sx, sy, targetW = 76, offsetY = 12) {
  if (!img || !img.complete || img.naturalWidth === 0) return false;
  const ratio = img.naturalHeight / img.naturalWidth;
  const drawW = targetW;
  const drawH = targetW * ratio;
  ctx.drawImage(
    img,
    Math.round(sx - drawW / 2),
    Math.round(sy - drawH + offsetY),
    Math.round(drawW),
    Math.round(drawH)
  );
  return true;
}

export default function App() {
  const canvasRef = useRef(null);
  const assetsRef = useRef({});
  const [stageSize, setStageSize] = useState({ w: window.innerWidth, h: window.innerHeight });

  const [staffList, setStaffList] = useState([]);
  const [messages, setMessages] = useState([]);
  const [officeItems, setOfficeItems] = useState([]);

  const [activeTab, setActiveTab] = useState('office');
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Build Mode
  const [buildMode, setBuildMode] = useState(false);
  const [selectedDecor, setSelectedDecor] = useState('planter');
  const [hoverTile, setHoverTile] = useState(null);

  // Hire / Edit Modal
  const [showHireModal, setShowHireModal] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState(ROLES[0].title);
  const [newVariant, setNewVariant] = useState('a');

  // Track window resize for overlay GIF positioning
  useEffect(() => {
    const onResize = () => setStageSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 1. Preload your exact uploaded PNG room assets from /public/assets/
  useEffect(() => {
    const files = {
      floor: '/assets/floor_office_carpet_tile.png',
      wall_win_l: '/assets/wall_office_window_left.png',
      wall_win_r: '/assets/wall_office_window_right.png',
      wall_plain_l: '/assets/wall_plain_left.png',
      wall_plain_r: '/assets/wall_plain_right.png',
      cubicle: '/assets/cubicle_workstation.png',
      chair: '/assets/ergonomic_office_chair.png',
      planter: '/assets/planter_divider_shelf.png',
      printer: '/assets/multifunction_printer.png',
      standing_desk: '/assets/standing_desk.png',
      paper_box: '/assets/copy_paper_box_stack.png'
    };

    Object.entries(files).forEach(([key, path]) => {
      const img = new Image();
      img.src = path;
      assetsRef.current[key] = img;
    });
  }, []);

  // 2. Load & Realtime Subscribe to Supabase
  useEffect(() => {
    if (!supabase) return;
    const fetchAll = async () => {
      const { data: s } = await supabase.from('staff').select('*').order('created_at', { ascending: true });
      if (s) setStaffList(s);
      const { data: m } = await supabase.from('tasks_chat').select('*').order('created_at', { ascending: true }).limit(40);
      if (m) setMessages(m);
      const { data: items } = await supabase.from('office_items').select('*').order('created_at', { ascending: true });
      if (items) setOfficeItems(items);
    };
    fetchAll();

    const channel = supabase
      .channel('callas-clara-animated')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff' }, () => fetchAll())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tasks_chat' }, (payload) => {
        setMessages((prev) => (prev.some((x) => x.id === payload.new.id) ? prev : [...prev, payload.new]));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'office_items' }, () => fetchAll())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // 3. Render Isometric Office Floor, Walls, Desks & Furniture
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;

    const render = () => {
      canvas.width = canvas.parentElement.clientWidth;
      canvas.height = canvas.parentElement.clientHeight;
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = '#181c24';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const originX = canvas.width * 0.43;
      const originY = canvas.height * 0.25;

      // Floor Tiles
      for (let gx = 0; gx < GRID_W; gx++) {
        for (let gy = 0; gy < GRID_H; gy++) {
          const p = isoToScreen(gx, gy, originX, originY);
          const tileImg = assetsRef.current.floor;
          const isHover = buildMode && hoverTile && hoverTile.gx === gx && hoverTile.gy === gy;

          if (tileImg && tileImg.complete && tileImg.naturalWidth > 0 && !isHover) {
            const ratio = tileImg.naturalHeight / tileImg.naturalWidth;
            const drawH = TILE_W * ratio;
            ctx.drawImage(tileImg, Math.round(p.x - TILE_W / 2), Math.round(p.y + TILE_H - drawH), TILE_W, Math.round(drawH));
          } else {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + TILE_W / 2, p.y + TILE_H / 2);
            ctx.lineTo(p.x, p.y + TILE_H);
            ctx.lineTo(p.x - TILE_W / 2, p.y + TILE_H / 2);
            ctx.closePath();
            ctx.fillStyle = isHover ? '#facc15' : (gx + gy) % 2 === 0 ? '#475569' : '#334155';
            ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,0.25)';
            ctx.stroke();
          }
        }
      }

      // Back Walls
      for (let gx = 0; gx < GRID_W; gx++) {
        const p = isoToScreen(gx, 0, originX, originY);
        const wallImg = gx % 3 === 1 ? assetsRef.current.wall_win_r : assetsRef.current.wall_plain_r;
        drawAssetAtTile(ctx, wallImg, p.x + TILE_W / 4, p.y + TILE_H / 4, TILE_W / 2 + 4, 2);
      }
      for (let gy = 0; gy < GRID_H; gy++) {
        const p = isoToScreen(0, gy, originX, originY);
        const wallImg = gy % 3 === 1 ? assetsRef.current.wall_win_l : assetsRef.current.wall_plain_l;
        drawAssetAtTile(ctx, wallImg, p.x - TILE_W / 4, p.y + TILE_H / 4, TILE_W / 2 + 4, 2);
      }

      // Depth-sorted Desks & Decor
      const renderables = [];

      DESK_SLOTS.forEach((slot) => {
        const deskPos = isoToScreen(slot.gx, slot.gy, originX, originY);
        renderables.push({
          depth: slot.gx + slot.gy,
          draw: () => drawAssetAtTile(ctx, assetsRef.current.cubicle, deskPos.x, deskPos.y + TILE_H / 2, 86, 14)
        });

        const chairPos = isoToScreen(slot.gx, slot.gy + 0.65, originX, originY);
        renderables.push({
          depth: slot.gx + slot.gy + 0.15,
          draw: () => drawAssetAtTile(ctx, assetsRef.current.chair, chairPos.x, chairPos.y + TILE_H / 2, 52, 10)
        });
      });

      officeItems.forEach((item) => {
        const gx = Math.max(0, Math.min(GRID_W - 1, Math.round(item.pos_x)));
        const gy = Math.max(0, Math.min(GRID_H - 1, Math.round(item.pos_z)));
        const pos = isoToScreen(gx, gy, originX, originY);
        const meta = DECOR_ITEMS.find((d) => d.type === item.item_type) || DECOR_ITEMS[0];
        const img = assetsRef.current[item.item_type] || assetsRef.current.planter;
        renderables.push({
          depth: gx + gy + 0.1,
          draw: () => drawAssetAtTile(ctx, img, pos.x, pos.y + TILE_H / 2, meta.width, 12)
        });
      });

      renderables.sort((a, b) => a.depth - b.depth).forEach((r) => r.draw());

      animId = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(animId);
  }, [officeItems, buildMode, hoverTile]);

  const handleCanvasMove = (e) => {
    if (!buildMode || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const originX = rect.width * 0.43;
    const originY = rect.height * 0.25;
    const { gx, gy } = screenToIso(e.clientX - rect.left, e.clientY - rect.top, originX, originY);
    if (gx >= 0 && gx < GRID_W && gy >= 0 && gy < GRID_H) setHoverTile({ gx, gy });
    else setHoverTile(null);
  };

  const handleCanvasClick = async () => {
    if (!buildMode || !hoverTile || !supabase) return;
    const existing = officeItems.find((i) => Math.round(i.pos_x) === hoverTile.gx && Math.round(i.pos_z) === hoverTile.gy);
    if (existing) {
      setOfficeItems((prev) => prev.filter((i) => i.id !== existing.id));
      await supabase.from('office_items').delete().eq('id', existing.id);
    } else {
      const newItem = { item_type: selectedDecor, pos_x: hoverTile.gx, pos_z: hoverTile.gy, rotation: 0, color: '#ffffff' };
      const { data } = await supabase.from('office_items').insert([newItem]).select().single();
      if (data) setOfficeItems((prev) => [...prev, data]);
    }
  };

  const openHireModal = (staff = null) => {
    if (staff) {
      setEditingStaffId(staff.id);
      setNewName(staff.name);
      setNewRole(staff.role);
      setNewVariant(['a', 'b', 'c'].includes(staff.hair_style) ? staff.hair_style : 'a');
    } else {
      setEditingStaffId(null);
      setNewName('');
      setNewRole(ROLES[0].title);
      setNewVariant('a');
    }
    setShowHireModal(true);
  };

  const handleSaveStaff = async () => {
    if (!newName.trim() || !supabase) return;
    const roleObj = ROLES.find((r) => r.title === newRole) || ROLES[0];
    const payload = {
      name: newName.trim(),
      role: roleObj.title,
      department: roleObj.dept,
      hair_style: newVariant
    };

    if (editingStaffId) {
      await supabase.from('staff').update(payload).eq('id', editingStaffId);
    } else {
      await supabase.from('staff').insert([{ ...payload, status: 'IDLE', location: 'desk', desk_index: staffList.length }]);
    }
    const { data: s } = await supabase.from('staff').select('*').order('created_at', { ascending: true });
    if (s) setStaffList(s);
    setShowHireModal(false);
  };

  const handleDeleteStaff = async (id) => {
    setStaffList((prev) => prev.filter((s) => s.id !== id));
    if (supabase) {
      await supabase.from('staff').delete().eq('id', id);
    }
  };

  const moveAllTo = async (loc) => {
    setStaffList((prev) => prev.map((s) => ({ ...s, location: loc })));
    if (supabase) {
      await supabase.from('staff').update({ location: loc }).neq('id', '00000000-0000-0000-0000-000000000000');
    }
  };

  const handleSendMessage = async () => {
    if (!inputText.trim() || isSending || !supabase) return;
    if (staffList.length === 0) {
      alert('Hire at least 1 AI Staff avatar first!');
      return;
    }

    const userMsg = inputText.trim();
    setInputText('');
    setIsSending(true);

    const senderLabel = activeTab === 'whatsapp' ? 'WhatsApp Client' : 'Boss';
    const { data: insertedMsg } = await supabase
      .from('tasks_chat')
      .insert([{ sender: senderLabel, channel: activeTab, message: userMsg }])
      .select()
      .single();
    if (insertedMsg) setMessages((prev) => [...prev, insertedMsg]);

    let assigned = staffList[0];
    if (activeTab === 'whatsapp') {
      assigned = staffList.find((s) => s.role.includes('WhatsApp')) || staffList[0];
    } else {
      const lower = userMsg.toLowerCase();
      if (lower.includes('copy') || lower.includes('write') || lower.includes('caption')) assigned = staffList.find((s) => s.role.includes('Copy')) || assigned;
      else if (lower.includes('social') || lower.includes('tiktok') || lower.includes('ig')) assigned = staffList.find((s) => s.role.includes('Social')) || assigned;
      else if (lower.includes('web') || lower.includes('ui') || lower.includes('site')) assigned = staffList.find((s) => s.role.includes('Web')) || assigned;
    }

    setStaffList((prev) => prev.map((s) => (s.id === assigned.id ? { ...s, status: 'BUSY', location: 'meeting' } : s)));
    await supabase.from('staff').update({ status: 'BUSY', location: 'meeting' }).eq('id', assigned.id);

    let replyText = `On it Boss! I'll handle "${userMsg}" right away.`;
    try {
      if (genAI) {
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        const roleInfo = ROLES.find((r) => r.title === assigned.role) || ROLES[0];
        const prompt = `${roleInfo.prompt} Your name is ${assigned.name}. Keep reply concise, energetic, and practical (under 90 words). Message from ${senderLabel}: "${userMsg}"`;
        const result = await model.generateContent(prompt);
        replyText = result.response.text();
      }
    } catch (err) {
      console.error(err);
    }

    const { data: replyMsg } = await supabase
      .from('tasks_chat')
      .insert([{ sender: `${assigned.name} (${assigned.role})`, channel: activeTab, staff_id: assigned.id, message: replyText }])
      .select()
      .single();
    if (replyMsg) setMessages((prev) => [...prev, replyMsg]);

    setStaffList((prev) => prev.map((s) => (s.id === assigned.id ? { ...s, status: 'IDLE', location: 'desk' } : s)));
    await supabase.from('staff').update({ status: 'IDLE', location: 'desk' }).eq('id', assigned.id);
    setIsSending(false);
  };

  const originX = stageSize.w * 0.43;
  const originY = stageSize.h * 0.25;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-white font-sans select-none">
      <canvas
        ref={canvasRef}
        onMouseMove={handleCanvasMove}
        onClick={handleCanvasClick}
        className={`w-full h-full block ${buildMode ? 'cursor-pointer' : 'cursor-default'}`}
      />

      {/* Animated Clara GIF Characters Layer */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {staffList.map((person, idx) => {
          const slot = DESK_SLOTS[idx % DESK_SLOTS.length];
          let gx = slot.gx;
          let gy = slot.gy + 0.65;
          let actionGif = 'idle_S.gif';

          if (person.status === 'BUSY') {
            gx = 2 + (idx % 4);
            gy = 8;
            actionGif = 'walk_S.gif';
          } else if (person.location === 'meeting') {
            gx = 2 + (idx % 4);
            gy = 8;
            actionGif = 'waving_S.gif';
          } else if (person.location === 'pantry') {
            gx = 8 + (idx % 2);
            gy = 8;
            actionGif = 'drinking_S.gif';
          }

          const variant = ['a', 'b', 'c'].includes(person.hair_style) ? person.hair_style : 'a';
          const gifSrc = `/assets/Clara/${variant}/gifs/${actionGif}`;
          const pos = isoToScreen(gx, gy, originX, originY);

          return (
            <div
              key={person.id}
              style={{
                left: `${pos.x}px`,
                top: `${pos.y + TILE_H / 2}px`,
                zIndex: Math.round((gx + gy) * 10)
              }}
              className="absolute -translate-x-1/2 -translate-y-[82%] flex flex-col items-center transition-all duration-700 ease-in-out"
            >
              {/* Kairosoft Speech Bubble / Nameplate */}
              <div
                className={`mb-1 px-2 py-0.5 rounded-md border-2 border-zinc-900 text-[11px] font-mono font-bold shadow whitespace-nowrap ${
                  person.status === 'BUSY'
                    ? 'bg-amber-200 text-amber-900'
                    : person.location === 'pantry'
                    ? 'bg-emerald-200 text-emerald-900'
                    : 'bg-white text-blue-700'
                }`}
              >
                {person.status === 'BUSY'
                  ? 'Working! 🔥'
                  : person.location === 'pantry'
                  ? 'Coffee break ☕'
                  : person.name}
              </div>

              {/* Animated Pixel Character GIF */}
              <img
                src={gifSrc}
                alt={person.name}
                style={{ imageRendering: 'pixelated' }}
                className="w-16 h-16 object-contain drop-shadow-md"
              />
            </div>
          );
        })}
      </div>

      {/* Top Left Agency & Decor Controls */}
      <div className="absolute top-4 left-4 z-30 bg-slate-900/90 backdrop-blur-md border-2 border-amber-400/50 rounded-2xl p-4 w-80 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-base font-extrabold tracking-tight text-amber-300">✦ Callas Design Pixel</h1>
          <button
            onClick={() => setBuildMode(!buildMode)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition ${buildMode ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-400/40'}`}
          >
            {buildMode ? '✓ Done' : '🔨 Decorate'}
          </button>
        </div>

        {buildMode ? (
          <div className="space-y-3 border-t border-slate-800 pt-3">
            <p className="text-[11px] text-amber-200 bg-amber-500/15 border border-amber-400/30 rounded-lg p-2">
              Click any carpet tile to place furniture, or click an existing item to remove it!
            </p>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Office Furniture & Props</label>
              <div className="space-y-1.5">
                {DECOR_ITEMS.map((item) => (
                  <button
                    key={item.type}
                    onClick={() => setSelectedDecor(item.type)}
                    className={`w-full py-1.5 px-2.5 rounded-lg text-xs flex items-center gap-2.5 border ${selectedDecor === item.type ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold' : 'bg-slate-800 border-slate-700 text-slate-300'}`}
                  >
                    <img src={item.src} alt="" style={{ imageRendering: 'pixelated' }} className="w-7 h-7 object-contain" />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            <button
              onClick={() => openHireModal(null)}
              className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold py-2 px-3 rounded-xl text-sm mb-2 transition"
            >
              + Hire & Customize Staff
            </button>

            <div className="grid grid-cols-2 gap-2 mb-3">
              <button onClick={() => moveAllTo('meeting')} className="bg-slate-800 hover:bg-slate-700 py-1.5 px-2 rounded-lg text-xs">
                👋 Meeting (Wave)
              </button>
              <button onClick={() => moveAllTo('pantry')} className="bg-slate-800 hover:bg-slate-700 py-1.5 px-2 rounded-lg text-xs">
                ☕ Pantry (Drink)
              </button>
              <button onClick={() => moveAllTo('desk')} className="col-span-2 bg-slate-800 hover:bg-slate-700 py-1.5 px-2 rounded-lg text-xs">
                💻 Back to Desks (Idle)
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {staffList.map((s) => {
                const v = ['a', 'b', 'c'].includes(s.hair_style) ? s.hair_style : 'a';
                return (
                  <div key={s.id} className="flex items-center justify-between bg-slate-800/90 px-3 py-2 rounded-xl text-xs">
                    <div className="flex items-center gap-2">
                      <img
                        src={`/assets/Clara/${v}/gifs/idle_S.gif`}
                        alt=""
                        style={{ imageRendering: 'pixelated' }}
                        className="w-7 h-7 object-contain rounded bg-slate-700/60"
                      />
                      <div>
                        <div className="font-bold text-white">{s.name}</div>
                        <div className="text-slate-400 text-[11px]">{s.role}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${s.status === 'BUSY' ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                        {s.status}
                      </span>
                      <button onClick={() => openHireModal(s)} title="Switch Style" className="text-amber-300 hover:text-amber-200 px-1">
                        ✏️
                      </button>
                      <button onClick={() => handleDeleteStaff(s.id)} title="Remove Staff" className="text-slate-400 hover:text-rose-400 px-1 font-bold">
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Right Side Command & WhatsApp Panel */}
      <div className="absolute top-4 right-4 bottom-4 z-30 w-96 bg-slate-900/90 backdrop-blur-md border-2 border-slate-700/80 rounded-2xl flex flex-col shadow-2xl">
        <div className="flex border-b border-slate-800 p-2 gap-2">
          <button
            onClick={() => setActiveTab('office')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${activeTab === 'office' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:bg-slate-800'}`}
          >
            🏢 Boss Chat
          </button>
          <button
            onClick={() => setActiveTab('whatsapp')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${activeTab === 'whatsapp' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:bg-slate-800'}`}
          >
            💬 WhatsApp Auto
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages
            .filter((m) => m.channel === activeTab)
            .map((m) => {
              const isUser = m.sender === 'Boss' || m.sender === 'WhatsApp Client';
              return (
                <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <span className="text-[10px] text-slate-400 mb-1 px-1">{m.sender}</span>
                  <div className={`px-3.5 py-2.5 rounded-2xl text-xs max-w-[85%] leading-relaxed whitespace-pre-wrap ${isUser ? (activeTab === 'whatsapp' ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-slate-950 font-medium') : 'bg-slate-800 text-slate-100 border border-slate-700'}`}>
                    {m.message}
                  </div>
                </div>
              );
            })}
        </div>

        <div className="p-3 border-t border-slate-800 flex gap-2">
          <input
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder={activeTab === 'whatsapp' ? 'Simulate incoming WhatsApp client...' : 'Assign an order to Callas Design...'}
            className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-amber-400"
          />
          <button
            onClick={handleSendMessage}
            disabled={isSending}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-50 px-4 py-2 rounded-xl text-xs font-extrabold"
          >
            {isSending ? '...' : 'Send'}
          </button>
        </div>
      </div>

      {/* Clara Character Variant Picker Modal */}
      {showHireModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-slate-900 border-2 border-amber-400/50 rounded-2xl p-6 w-[400px] space-y-4 shadow-2xl">
            <h2 className="text-lg font-extrabold text-amber-300">
              {editingStaffId ? '✏️ Customize Staff Avatar' : '✨ Hire Animated Staff'}
            </h2>

            <div>
              <label className="text-xs text-slate-400 block mb-1">Staff Name</label>
              <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Lala, Clara, Aina..." className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
            </div>

            <div>
              <label className="text-xs text-slate-400 block mb-1">Role</label>
              <select value={newRole} onChange={(e) => setNewRole(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs">
                {ROLES.map((r) => (
                  <option key={r.title} value={r.title}>{r.title}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs text-slate-400 block mb-1.5">Choose Character Outfit / Style</label>
              <div className="grid grid-cols-3 gap-2.5">
                {CHARACTER_VARIANTS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setNewVariant(v.id)}
                    className={`p-2.5 rounded-xl border-2 flex flex-col items-center gap-1 transition ${newVariant === v.id ? 'bg-amber-500/20 border-amber-400' : 'bg-slate-800 border-slate-700'}`}
                  >
                    <img src={v.preview} alt={v.label} style={{ imageRendering: 'pixelated' }} className="w-14 h-14 object-contain" />
                    <span className="text-[11px] font-bold">{v.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button onClick={() => setShowHireModal(false)} className="flex-1 bg-slate-800 hover:bg-slate-700 py-2 rounded-xl text-xs">Cancel</button>
              <button onClick={handleSaveStaff} className="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 py-2 rounded-xl text-xs font-extrabold">
                {editingStaffId ? 'Save Look' : 'Spawn Into Office'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
