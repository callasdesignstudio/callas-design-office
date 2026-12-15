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

const FLOOR_THEMES = {
  grid_dark: { label: 'Kairosoft Warm', tileA: '#8b5a2b', tileB: '#7c4d23', wallL: '#e7d8c1', wallR: '#d6c3a5', bg: '#2b2118' },
  cozy_wood: { label: 'Habbo Blue Carpet', tileA: '#3b6e9c', tileB: '#33618a', wallL: '#374151', wallR: '#1f2937', bg: '#111827' },
  pastel_sims: { label: 'Pastel Studio', tileA: '#f5d0fe', tileB: '#f0abfc', wallL: '#e0e7ff', wallR: '#c7d2fe', bg: '#312e81' },
  modern_marble: { label: 'Clean Cream', tileA: '#e5e7eb', tileB: '#d1d5db', wallL: '#f8fafc', wallR: '#e2e8f0', bg: '#1e293b' }
};

const DECOR_ITEMS = [
  { type: 'plant', label: '🌿 Potted Plant', color: '#16a34a' },
  { type: 'vending', label: '🥤 Vending Machine', color: '#dc2626' },
  { type: 'sofa', label: '🛋️ Lounge Sofa', color: '#4f46e5' },
  { type: 'bookshelf', label: '📚 Filing Shelf', color: '#92400e' },
  { type: 'coffee', label: '☕ Espresso Bar', color: '#334155' },
  { type: 'whiteboard', label: '📋 Idea Board', color: '#f8fafc' }
];

const SKIN_TONES = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
const HAIR_STYLES = [
  { id: 'short', label: 'Short Neat' },
  { id: 'long', label: 'Long Hair' },
  { id: 'bun', label: 'Cute Bun' },
  { id: 'hijab', label: 'Hijab' }
];
const ACCESSORIES = [
  { id: 'none', label: 'None' },
  { id: 'glasses', label: '👓 Glasses' },
  { id: 'headphones', label: '🎧 Headphones' },
  { id: 'cap', label: '🧢 Cap' }
];

// Isometric projection helpers
const GRID_W = 11;
const GRID_H = 10;
const TILE_W = 68;
const TILE_H = 34;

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

function drawPixelBox(ctx, x, y, w, d, h, topCol, leftCol, rightCol) {
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#18181b';

  // Top face
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + w / 2, y - h + d / 2);
  ctx.lineTo(x, y - h + d);
  ctx.lineTo(x - w / 2, y - h + d / 2);
  ctx.closePath();
  ctx.fillStyle = topCol;
  ctx.fill();
  ctx.stroke();

  // Left face
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h + d / 2);
  ctx.lineTo(x, y - h + d);
  ctx.lineTo(x, y + d);
  ctx.lineTo(x - w / 2, y + d / 2);
  ctx.closePath();
  ctx.fillStyle = leftCol;
  ctx.fill();
  ctx.stroke();

  // Right face
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - h + d / 2);
  ctx.lineTo(x, y - h + d);
  ctx.lineTo(x, y + d);
  ctx.lineTo(x + w / 2, y + d / 2);
  ctx.closePath();
  ctx.fillStyle = rightCol;
  ctx.fill();
  ctx.stroke();
}

function drawPixelDesk(ctx, sx, sy) {
  // Chair behind desk
  drawPixelBox(ctx, sx - 12, sy - 6, 20, 10, 18, '#64748b', '#475569', '#334155');
  // Wooden Desk
  drawPixelBox(ctx, sx, sy, 48, 24, 16, '#d6a26c', '#b5804b', '#8f5e32');
  // Green Mousepad
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(sx + 2, sy - 11, 10, 5);
  // PC Monitor
  drawPixelBox(ctx, sx - 4, sy - 14, 18, 9, 14, '#e2e8f0', '#94a3b8', '#38bdf8');
}

function drawPixelFurniture(ctx, item, sx, sy) {
  const col = item.color || '#16a34a';
  if (item.item_type === 'plant') {
    drawPixelBox(ctx, sx, sy, 22, 11, 12, '#d97706', '#b45309', '#92400e');
    drawPixelBox(ctx, sx, sy - 11, 28, 14, 16, col, '#15803d', '#166534');
    drawPixelBox(ctx, sx, sy - 24, 20, 10, 12, '#4ade80', col, '#15803d');
  } else if (item.item_type === 'vending') {
    drawPixelBox(ctx, sx, sy, 34, 18, 46, '#ef4444', col, '#991b1b');
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(sx + 2, sy - 34, 12, 22);
  } else if (item.item_type === 'sofa') {
    drawPixelBox(ctx, sx, sy, 52, 24, 14, col, '#3730a3', '#312e81');
    drawPixelBox(ctx, sx - 6, sy - 12, 46, 10, 14, col, '#3730a3', '#312e81');
  } else if (item.item_type === 'bookshelf') {
    drawPixelBox(ctx, sx, sy, 36, 16, 42, '#a16207', '#854d0e', '#713f12');
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(sx + 2, sy - 30, 12, 5);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(sx + 2, sy - 18, 12, 5);
  } else if (item.item_type === 'coffee') {
    drawPixelBox(ctx, sx, sy, 42, 20, 20, '#92400e', '#78350f', '#451a03');
    drawPixelBox(ctx, sx - 4, sy - 20, 18, 10, 14, '#475569', '#334155', '#1e293b');
  } else if (item.item_type === 'whiteboard') {
    drawPixelBox(ctx, sx, sy, 44, 12, 38, '#f8fafc', '#cbd5e1', '#94a3b8');
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(sx - 8, sy - 28, 16, 3);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(sx - 6, sy - 21, 12, 3);
  }
}

function drawChibiStaff(ctx, person, sx, sy, bob) {
  const y = sy + bob;
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#18181b';

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 6, 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(sx - 6, y - 6, 5, 9);
  ctx.strokeRect(sx - 6, y - 6, 5, 9);
  ctx.fillRect(sx + 1, y - 6, 5, 9);
  ctx.strokeRect(sx + 1, y - 6, 5, 9);

  // Chibi Body / Outfit
  ctx.fillStyle = person.outfit_color || '#3b82f6';
  ctx.beginPath();
  ctx.roundRect(sx - 10, y - 22, 20, 17, 4);
  ctx.fill();
  ctx.stroke();

  // Chibi Head
  ctx.fillStyle = person.skin_tone || '#f1c27d';
  ctx.beginPath();
  ctx.roundRect(sx - 11, y - 42, 22, 21, 6);
  ctx.fill();
  ctx.stroke();

  // Hair / Hijab
  const hairCol = person.hair_color || '#1e293b';
  const hStyle = person.hair_style || 'short';
  ctx.fillStyle = hairCol;

  if (hStyle === 'hijab') {
    ctx.beginPath();
    ctx.roundRect(sx - 13, y - 45, 26, 28, 9);
    ctx.fill();
    ctx.stroke();
    // Face cutout
    ctx.fillStyle = person.skin_tone || '#f1c27d';
    ctx.beginPath();
    ctx.roundRect(sx - 8, y - 39, 16, 16, 5);
    ctx.fill();
  } else {
    // Top hair
    ctx.beginPath();
    ctx.roundRect(sx - 12, y - 45, 24, 10, 4);
    ctx.fill();
    ctx.stroke();
    if (hStyle === 'long') {
      ctx.fillRect(sx - 13, y - 38, 4, 16);
      ctx.fillRect(sx + 9, y - 38, 4, 16);
    } else if (hStyle === 'bun') {
      ctx.beginPath();
      ctx.arc(sx, y - 48, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Pixel Eyes
  ctx.fillStyle = '#18181b';
  ctx.fillRect(sx - 5, y - 33, 2.5, 4);
  ctx.fillRect(sx + 3, y - 33, 2.5, 4);

  // Accessories
  const acc = person.accessory || 'none';
  if (acc === 'glasses') {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx - 7, y - 35, 6, 5);
    ctx.strokeRect(sx + 1, y - 35, 6, 5);
  } else if (acc === 'headphones') {
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(sx - 14, y - 37, 3, 9);
    ctx.fillRect(sx + 11, y - 37, 3, 9);
  } else if (acc === 'cap') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(sx - 11, y - 44, 24, 4);
    ctx.strokeRect(sx - 11, y - 44, 24, 4);
  }

  // Kairosoft-style Speech Bubble / Name Tag
  const bubbleText = person.status === 'BUSY' ? 'Working! 🔥' : person.name;
  ctx.font = 'bold 11px monospace';
  const textW = ctx.measureText(bubbleText).width + 14;
  const bx = sx - textW / 2;
  const by = y - 68;

  ctx.fillStyle = person.status === 'BUSY' ? '#fef08a' : '#ffffff';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(bx, by, textW, 18, 5);
  ctx.fill();
  ctx.stroke();

  // Bubble pointer
  ctx.beginPath();
  ctx.moveTo(sx - 4, by + 18);
  ctx.lineTo(sx, by + 23);
  ctx.lineTo(sx + 4, by + 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = person.status === 'BUSY' ? '#b45309' : '#1d4ed8';
  ctx.textAlign = 'center';
  ctx.fillText(bubbleText, sx, by + 13);
}

export default function App() {
  const canvasRef = useRef(null);
  const [staffList, setStaffList] = useState([]);
  const [messages, setMessages] = useState([]);
  const [officeItems, setOfficeItems] = useState([]);
  const [floorTheme, setFloorTheme] = useState('grid_dark');

  const [activeTab, setActiveTab] = useState('office');
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Build Mode
  const [buildMode, setBuildMode] = useState(false);
  const [selectedDecor, setSelectedDecor] = useState('plant');
  const [decorColor, setDecorColor] = useState('#16a34a');
  const [hoverTile, setHoverTile] = useState(null);

  // Hire / Edit Modal
  const [showHireModal, setShowHireModal] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState(ROLES[0].title);
  const [newOutfit, setNewOutfit] = useState('#3b82f6');
  const [newHair, setNewHair] = useState('#1e293b');
  const [newSkin, setNewSkin] = useState('#f1c27d');
  const [newHairStyle, setNewHairStyle] = useState('short');
  const [newAccessory, setNewAccessory] = useState('none');

  // Load & Realtime Subscribe
  useEffect(() => {
    if (!supabase) return;
    const fetchAll = async () => {
      const { data: s } = await supabase.from('staff').select('*').order('created_at', { ascending: true });
      if (s) setStaffList(s);
      const { data: m } = await supabase.from('tasks_chat').select('*').order('created_at', { ascending: true }).limit(40);
      if (m) setMessages(m);
      const { data: items } = await supabase.from('office_items').select('*').order('created_at', { ascending: true });
      if (items) setOfficeItems(items);
      const { data: settings } = await supabase.from('office_settings').select('*').eq('id', 1).single();
      if (settings?.floor_theme) setFloorTheme(settings.floor_theme);
    };
    fetchAll();

    const channel = supabase
      .channel('pixel-office')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff' }, () => fetchAll())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tasks_chat' }, (payload) => {
        setMessages((prev) => (prev.some((x) => x.id === payload.new.id) ? prev : [...prev, payload.new]));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'office_items' }, () => fetchAll())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // Render Isometric Pixel Art Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;

    const render = () => {
      canvas.width = canvas.parentElement.clientWidth;
      canvas.height = canvas.parentElement.clientHeight;
      const theme = FLOOR_THEMES[floorTheme] || FLOOR_THEMES.grid_dark;

      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const originX = canvas.width * 0.42;
      const originY = canvas.height * 0.24;

      // Draw Back Left & Back Right Isometric Walls
      const topCorner = isoToScreen(0, 0, originX, originY);
      const leftCorner = isoToScreen(0, GRID_H, originX, originY);
      const rightCorner = isoToScreen(GRID_W, 0, originX, originY);
      const wallH = 95;

      // Left Wall
      ctx.beginPath();
      ctx.moveTo(topCorner.x, topCorner.y);
      ctx.lineTo(leftCorner.x, leftCorner.y);
      ctx.lineTo(leftCorner.x, leftCorner.y - wallH);
      ctx.lineTo(topCorner.x, topCorner.y - wallH);
      ctx.closePath();
      ctx.fillStyle = theme.wallL;
      ctx.fill();
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Right Wall
      ctx.beginPath();
      ctx.moveTo(topCorner.x, topCorner.y);
      ctx.lineTo(rightCorner.x, rightCorner.y);
      ctx.lineTo(rightCorner.x, rightCorner.y - wallH);
      ctx.lineTo(topCorner.x, topCorner.y - wallH);
      ctx.closePath();
      ctx.fillStyle = theme.wallR;
      ctx.fill();
      ctx.stroke();

      // Wall Windows & AC Unit (Kairosoft detail!)
      const winPos = isoToScreen(3, 0, originX, originY);
      drawPixelBox(ctx, winPos.x, winPos.y - 36, 46, 6, 34, '#bae6fd', '#7dd3fc', '#38bdf8');
      const acPos = isoToScreen(7, 0, originX, originY);
      drawPixelBox(ctx, acPos.x, acPos.y - 56, 38, 12, 14, '#f8fafc', '#e2e8f0', '#cbd5e1');

      // Draw Isometric Floor Tiles
      for (let gx = 0; gx < GRID_W; gx++) {
        for (let gy = 0; gy < GRID_H; gy++) {
          const p = isoToScreen(gx, gy, originX, originY);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + TILE_W / 2, p.y + TILE_H / 2);
          ctx.lineTo(p.x, p.y + TILE_H);
          ctx.lineTo(p.x - TILE_W / 2, p.y + TILE_H / 2);
          ctx.closePath();

          const isHover = buildMode && hoverTile && hoverTile.gx === gx && hoverTile.gy === gy;
          ctx.fillStyle = isHover ? '#facc15' : (gx + gy) % 2 === 0 ? theme.tileA : theme.tileB;
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.18)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Collect depth-sorted objects (Desks, Decor, Staff)
      const renderables = [];

      DESK_SLOTS.forEach((slot, idx) => {
        const pos = isoToScreen(slot.gx, slot.gy, originX, originY);
        renderables.push({
          depth: slot.gx + slot.gy,
          draw: () => drawPixelDesk(ctx, pos.x, pos.y + TILE_H / 2)
        });
      });

      officeItems.forEach((item) => {
        const gx = Math.max(0, Math.min(GRID_W - 1, Math.round(item.pos_x)));
        const gy = Math.max(0, Math.min(GRID_H - 1, Math.round(item.pos_z)));
        const pos = isoToScreen(gx, gy, originX, originY);
        renderables.push({
          depth: gx + gy + 0.1,
          draw: () => drawPixelFurniture(ctx, item, pos.x, pos.y + TILE_H / 2)
        });
      });

      staffList.forEach((person, idx) => {
        const slot = DESK_SLOTS[idx % DESK_SLOTS.length];
        let gx = slot.gx;
        let gy = slot.gy + 0.55;
        if (person.location === 'meeting' || person.status === 'BUSY') {
          gx = 2 + (idx % 4);
          gy = 8;
        } else if (person.location === 'pantry') {
          gx = 8 + (idx % 2);
          gy = 8;
        }
        const pos = isoToScreen(gx, gy, originX, originY);
        const bob = Math.sin(Date.now() * 0.006 + idx) * (person.status === 'BUSY' ? 3 : 1.2);
        renderables.push({
          depth: gx + gy + 0.2,
          draw: () => drawChibiStaff(ctx, person, pos.x, pos.y + TILE_H / 2, bob)
        });
      });

      renderables.sort((a, b) => a.depth - b.depth).forEach((r) => r.draw());

      animId = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(animId);
  }, [staffList, officeItems, floorTheme, buildMode, hoverTile]);

  const handleCanvasMove = (e) => {
    if (!buildMode || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const originX = rect.width * 0.42;
    const originY = rect.height * 0.24;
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
      const newItem = { item_type: selectedDecor, pos_x: hoverTile.gx, pos_z: hoverTile.gy, rotation: 0, color: decorColor };
      const { data } = await supabase.from('office_items').insert([newItem]).select().single();
      if (data) setOfficeItems((prev) => [...prev, data]);
    }
  };

  const openHireModal = (staff = null) => {
    if (staff) {
      setEditingStaffId(staff.id);
      setNewName(staff.name);
      setNewRole(staff.role);
      setNewOutfit(staff.outfit_color || '#3b82f6');
      setNewHair(staff.hair_color || '#1e293b');
      setNewSkin(staff.skin_tone || '#f1c27d');
      setNewHairStyle(staff.hair_style || 'short');
      setNewAccessory(staff.accessory || 'none');
    } else {
      setEditingStaffId(null);
      setNewName('');
      setNewRole(ROLES[0].title);
      setNewOutfit('#3b82f6');
      setNewHair('#1e293b');
      setNewSkin('#f1c27d');
      setNewHairStyle('short');
      setNewAccessory('none');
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
      outfit_color: newOutfit,
      hair_color: newHair,
      skin_tone: newSkin,
      hair_style: newHairStyle,
      accessory: newAccessory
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

  // Fixed Instant Delete Staff!
  const handleDeleteStaff = async (id) => {
    setStaffList((prev) => prev.filter((s) => s.id !== id));
    if (supabase) {
      await supabase.from('staff').delete().eq('id', id);
    }
  };

  const handleChangeTheme = async (themeKey) => {
    setFloorTheme(themeKey);
    if (supabase) {
      await supabase.from('office_settings').upsert({ id: 1, floor_theme: themeKey });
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

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-stone-950 text-white font-sans select-none">
      <canvas
        ref={canvasRef}
        onMouseMove={handleCanvasMove}
        onClick={handleCanvasClick}
        className={`w-full h-full block ${buildMode ? 'cursor-pointer' : 'cursor-default'}`}
      />

      {/* Top Left Agency & Decor Controls */}
      <div className="absolute top-4 left-4 bg-slate-900/90 backdrop-blur-md border-2 border-amber-400/50 rounded-2xl p-4 w-80 shadow-2xl">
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
              Click any floor tile to place item, or click an occupied tile to remove it!
            </p>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Office Theme</label>
              <div className="grid grid-cols-2 gap-1.5">
                {Object.entries(FLOOR_THEMES).map(([key, t]) => (
                  <button
                    key={key}
                    onClick={() => handleChangeTheme(key)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border ${floorTheme === key ? 'bg-amber-500 text-slate-950 font-bold border-amber-300' : 'bg-slate-800 border-slate-700 text-slate-300'}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Furniture & Decor</label>
              <div className="grid grid-cols-2 gap-1.5">
                {DECOR_ITEMS.map((item) => (
                  <button
                    key={item.type}
                    onClick={() => { setSelectedDecor(item.type); setDecorColor(item.color); }}
                    className={`py-1.5 px-2 rounded-lg text-xs text-left border ${selectedDecor === item.type ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-300'}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Item Color</label>
              <input type="color" value={decorColor} onChange={(e) => setDecorColor(e.target.value)} className="w-full h-8 rounded bg-slate-800 cursor-pointer" />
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
                📢 Meeting
              </button>
              <button onClick={() => moveAllTo('pantry')} className="bg-slate-800 hover:bg-slate-700 py-1.5 px-2 rounded-lg text-xs">
                ☕ Pantry Break
              </button>
              <button onClick={() => moveAllTo('desk')} className="col-span-2 bg-slate-800 hover:bg-slate-700 py-1.5 px-2 rounded-lg text-xs">
                💻 Back to Desks
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {staffList.map((s) => (
                <div key={s.id} className="flex items-center justify-between bg-slate-800/90 px-3 py-2 rounded-xl text-xs">
                  <div>
                    <div className="font-bold text-white">{s.name}</div>
                    <div className="text-slate-400 text-[11px]">{s.role}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${s.status === 'BUSY' ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                      {s.status}
                    </span>
                    <button onClick={() => openHireModal(s)} title="Customize Avatar" className="text-amber-300 hover:text-amber-200 px-1">
                      ✏️
                    </button>
                    <button onClick={() => handleDeleteStaff(s.id)} title="Remove Staff" className="text-slate-400 hover:text-rose-400 px-1 font-bold">
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Right Side Command & WhatsApp Panel */}
      <div className="absolute top-4 right-4 bottom-4 w-96 bg-slate-900/90 backdrop-blur-md border-2 border-slate-700/80 rounded-2xl flex flex-col shadow-2xl">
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

      {/* Chibi Avatar Creator / Editor Modal */}
      {showHireModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-slate-900 border-2 border-amber-400/50 rounded-2xl p-6 w-[420px] space-y-3.5 shadow-2xl">
            <h2 className="text-lg font-extrabold text-amber-300">
              {editingStaffId ? '✏️ Customize Chibi Staff' : '✨ Create Pixel Staff Avatar'}
            </h2>

            <div>
              <label className="text-xs text-slate-400 block mb-1">Staff Name</label>
              <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Lala, Aina, Danish..." className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Role</label>
                <select value={newRole} onChange={(e) => setNewRole(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2 py-2 text-xs">
                  {ROLES.map((r) => (
                    <option key={r.title} value={r.title}>{r.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Hairstyle / Hijab</label>
                <select value={newHairStyle} onChange={(e) => setNewHairStyle(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2 py-2 text-xs">
                  {HAIR_STYLES.map((h) => (
                    <option key={h.id} value={h.id}>{h.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Skin Tone</label>
                <div className="flex gap-1.5 pt-1">
                  {SKIN_TONES.map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setNewSkin(tone)}
                      style={{ backgroundColor: tone }}
                      className={`w-6 h-6 rounded-full border-2 ${newSkin === tone ? 'border-amber-400 scale-110' : 'border-slate-700'}`}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Accessory</label>
                <select value={newAccessory} onChange={(e) => setNewAccessory(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2 py-2 text-xs">
                  {ACCESSORIES.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Outfit Color</label>
                <input type="color" value={newOutfit} onChange={(e) => setNewOutfit(e.target.value)} className="w-full h-9 rounded-lg bg-slate-800 cursor-pointer" />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Hair / Hijab Color</label>
                <input type="color" value={newHair} onChange={(e) => setNewHair(e.target.value)} className="w-full h-9 rounded-lg bg-slate-800 cursor-pointer" />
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
