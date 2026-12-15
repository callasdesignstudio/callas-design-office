import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { createClient } from '@supabase/supabase-js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  UserPlus, Send, Users, Briefcase, Coffee, MessageSquare,
  Sparkles, Sun, Moon, Trash2, PhoneCall
} from 'lucide-react';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const geminiApiKey = import.meta.env.VITE_GEMINI_API_KEY || '';

const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;
const genAI = geminiApiKey ? new GoogleGenerativeAI(geminiApiKey) : null;

const DESK_SPOTS = [
  new THREE.Vector3(-6.5, 0, -4.5),
  new THREE.Vector3(-2.2, 0, -4.5),
  new THREE.Vector3(2.2, 0, -4.5),
  new THREE.Vector3(6.5, 0, -4.5),
  new THREE.Vector3(-6.5, 0, -0.5),
  new THREE.Vector3(6.5, 0, -0.5),
];

const ROLES = [
  { role: 'Creative Researcher', dept: 'Strategy & Trends' },
  { role: 'Copy & Content Writer', dept: 'Editorial' },
  { role: 'Social Media Planner', dept: 'Social & Visuals' },
  { role: 'Web & UI Developer', dept: 'Tech & Design' },
  { role: 'WhatsApp Client Concierge', dept: 'Client Relations' },
];

export default function App() {
  const mountRef = useRef(null);
  const [staffList, setStaffList] = useState([]);
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [channel, setChannel] = useState('office'); // 'office' or 'whatsapp'
  const [theme, setTheme] = useState('modern'); // 'modern' or 'beach'
  const [showCreator, setShowCreator] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Character Creator State
  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState('female');
  const [newRole, setNewRole] = useState(ROLES[0].role);
  const [newOutfit, setNewOutfit] = useState('#3b82f6');
  const [newHair, setNewHair] = useState('#1e293b');

  // Three.js Refs
  const sceneRef = useRef(null);
  const floorMatRef = useRef(null);
  const meshesRef = useRef({});
  const targetsRef = useRef({});
  const labelsRef = useRef({});

  // Load initial data & subscribe to Supabase Realtime
  useEffect(() => {
    if (!supabase) return;

    const loadData = async () => {
      const { data: sData } = await supabase.from('staff').select('*').order('created_at', { ascending: true });
      if (sData) setStaffList(sData);

      const { data: mData } = await supabase.from('tasks_chat').select('*').order('created_at', { ascending: true }).limit(40);
      if (mData) setMessages(mData);
    };

    loadData();

    const staffSub = supabase
      .channel('staff-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff' }, () => loadData())
      .subscribe();

    const chatSub = supabase
      .channel('chat-changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tasks_chat' }, (payload) => {
        setMessages((prev) => [...prev.slice(-39), payload.new]);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(staffSub);
      supabase.removeChannel(chatSub);
    };
  }, []);

  // Build 3D Office Scene
  useEffect(() => {
    const width = mountRef.current.clientWidth;
    const height = mountRef.current.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090d16');
    scene.fog = new THREE.Fog('#090d16', 24, 52);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 15, 19);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    mountRef.current.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 7;
    controls.maxDistance = 32;

    // Lights
    scene.add(new THREE.AmbientLight('#ffffff', 0.75));
    const dirLight = new THREE.DirectionalLight('#ffffff', 1.1);
    dirLight.position.set(12, 20, 12);
    dirLight.castShadow = true;
    scene.add(dirLight);

    // Main Floor
    const floorMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
    floorMatRef.current = floorMat;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(24, 0.4, 18), floorMat);
    floor.position.y = -0.2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(24, 24, '#334155', '#334155');
    grid.position.y = 0.01;
    scene.add(grid);

    // Office Walls
    const wallMat = new THREE.MeshStandardMaterial({ color: '#334155' });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(24, 3.2, 0.3), wallMat);
    backWall.position.set(0, 1.6, -9);
    scene.add(backWall);

    // Desks (6 Workstations)
    DESK_SPOTS.forEach((spot, idx) => {
      const deskGroup = new THREE.Group();
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.14, 1.3),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0' })
      );
      top.position.y = 0.8;
      top.castShadow = true;
      deskGroup.add(top);

      const monitor = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 0.6, 0.08),
        new THREE.MeshStandardMaterial({ color: '#0f172a' })
      );
      monitor.position.set(0, 1.25, -0.35);
      deskGroup.add(monitor);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.9, 0.5),
        new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? '#38bdf8' : '#a855f7' })
      );
      screen.position.set(0, 1.25, -0.3);
      deskGroup.add(screen);

      deskGroup.position.set(spot.x, 0, spot.z - 0.8);
      scene.add(deskGroup);
    });

    // Glass Meeting Room (Bottom Left)
    const meetCarpet = new THREE.Mesh(
      new THREE.BoxGeometry(8, 0.04, 6),
      new THREE.MeshStandardMaterial({ color: '#1e3a8a' })
    );
    meetCarpet.position.set(-7, 0.02, 5.2);
    scene.add(meetCarpet);

    const meetTable = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.15, 1.9),
      new THREE.MeshStandardMaterial({ color: '#f8fafc' })
    );
    meetTable.position.set(-7, 0.8, 5.2);
    scene.add(meetTable);

    const glassWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 2.5, 6),
      new THREE.MeshPhysicalMaterial({ color: '#38bdf8', transparent: true, opacity: 0.2 })
    );
    glassWall.position.set(-2.9, 1.25, 5.2);
    scene.add(glassWall);

    // Pantry & Coffee Lounge (Bottom Right)
    const pantryFloor = new THREE.Mesh(
      new THREE.BoxGeometry(7.5, 0.04, 6),
      new THREE.MeshStandardMaterial({ color: '#064e3b' })
    );
    pantryFloor.position.set(7.2, 0.02, 5.2);
    scene.add(pantryFloor);

    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.95, 1.1),
      new THREE.MeshStandardMaterial({ color: '#d97706' })
    );
    counter.position.set(7.5, 0.48, 7.4);
    scene.add(counter);

    const fridge = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.3, 1.1),
      new THREE.MeshStandardMaterial({ color: '#f1f5f9' })
    );
    fridge.position.set(10.1, 1.15, 7.2);
    scene.add(fridge);

    // Animation Loop
    const clock = new THREE.Clock();
    let animId;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      Object.keys(meshesRef.current).forEach((id) => {
        const char = meshesRef.current[id];
        const target = targetsRef.current[id];
        if (!char || !target) return;

        const dist = char.position.distanceTo(target);
        if (dist > 0.08) {
          const dir = new THREE.Vector3().subVectors(target, char.position).normalize();
          char.position.addScaledVector(dir, 0.05);
          char.lookAt(target.x, char.position.y, target.z);
          char.userData.legL.rotation.x = Math.sin(t * 12) * 0.5;
          char.userData.legR.rotation.x = -Math.sin(t * 12) * 0.5;
        } else {
          char.userData.legL.rotation.x = 0;
          char.userData.legR.rotation.x = 0;
        }
      });

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!mountRef.current) return;
      camera.aspect = mountRef.current.clientWidth / mountRef.current.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      if (mountRef.current && renderer.domElement) {
        mountRef.current.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Theme Switcher (Modern Office vs Beach Resort)
  useEffect(() => {
    if (!sceneRef.current || !floorMatRef.current) return;
    if (theme === 'beach') {
      sceneRef.current.background = new THREE.Color('#0284c7');
      sceneRef.current.fog = new THREE.Fog('#38bdf8', 25, 55);
      floorMatRef.current.color.set('#fde047'); // Sandy beach floor
    } else {
      sceneRef.current.background = new THREE.Color('#090d16');
      sceneRef.current.fog = new THREE.Fog('#090d16', 24, 52);
      floorMatRef.current.color.set('#1e293b');
    }
  }, [theme]);

  // Helper: Create floating name + status badge sprite above head
  const makeStatusSprite = (name, status) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = status === 'BUSY' ? 'rgba(220, 38, 38, 0.9)' : 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(16, 12, 224, 72, 20);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, 128, 44);

    ctx.fillStyle = status === 'BUSY' ? '#fde047' : '#34d399';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`● ${status}`, 128, 70);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.8, 0.68, 1);
    sprite.position.y = 2.25;
    return sprite;
  };

  // Sync 3D Avatars with Supabase Staff List
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Remove deleted staff meshes
    Object.keys(meshesRef.current).forEach((id) => {
      if (!staffList.find((s) => s.id === id)) {
        scene.remove(meshesRef.current[id]);
        delete meshesRef.current[id];
        delete targetsRef.current[id];
      }
    });

    staffList.forEach((st, idx) => {
      let char = meshesRef.current[st.id];
      if (!char) {
        char = new THREE.Group();

        // Body
        const body = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.28, 0.55, 8, 16),
          new THREE.MeshStandardMaterial({ color: st.outfit_color || '#3b82f6' })
        );
        body.position.y = 0.85;
        body.castShadow = true;
        char.add(body);

        // Head
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.26, 16, 16),
          new THREE.MeshStandardMaterial({ color: '#fed7aa' })
        );
        head.position.y = 1.52;
        char.add(head);

        // Hair (Longer back hair for female, neat cap for male)
        const hairGeo = st.gender === 'female'
          ? new THREE.BoxGeometry(0.54, 0.55, 0.35)
          : new THREE.SphereGeometry(0.27, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2);
        const hair = new THREE.Mesh(
          hairGeo,
          new THREE.MeshStandardMaterial({ color: st.hair_color || '#1e293b' })
        );
        hair.position.set(0, st.gender === 'female' ? 1.45 : 1.55, st.gender === 'female' ? -0.12 : 0);
        char.add(hair);

        // Legs
        const legGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.45);
        const legMat = new THREE.MeshStandardMaterial({ color: '#0f172a' });
        const legL = new THREE.Mesh(legGeo, legMat);
        legL.position.set(-0.12, 0.25, 0);
        const legR = new THREE.Mesh(legGeo, legMat);
        legR.position.set(0.12, 0.25, 0);
        char.add(legL, legR);

        const startSpot = DESK_SPOTS[idx % DESK_SPOTS.length];
        char.position.copy(startSpot);
        char.userData = { legL, legR };

        const label = makeStatusSprite(st.name, st.status);
        char.add(label);
        labelsRef.current[st.id] = label;

        scene.add(char);
        meshesRef.current[st.id] = char;
      } else {
        // Update floating badge if status changed
        char.remove(labelsRef.current[st.id]);
        const newLabel = makeStatusSprite(st.name, st.status);
        char.add(newLabel);
        labelsRef.current[st.id] = newLabel;
      }

      // Set target destination
      const deskSpot = DESK_SPOTS[idx % DESK_SPOTS.length];
      if (st.location === 'meeting') {
        targetsRef.current[st.id] = new THREE.Vector3(-7 + (idx % 3) * 1.2 - 1.2, 0, 4.0);
      } else if (st.location === 'pantry') {
        targetsRef.current[st.id] = new THREE.Vector3(6.5 + (idx % 3) * 1.1, 0, 5.2);
      } else {
        targetsRef.current[st.id] = deskSpot.clone();
      }
    });
  }, [staffList]);

  // Hire New Custom Avatar
  const handleHireStaff = async (e) => {
    e.preventDefault();
    if (!newName.trim() || !supabase) return;
    const roleObj = ROLES.find((r) => r.role === newRole) || ROLES[0];
    await supabase.from('staff').insert([
      {
        name: newName.trim(),
        gender: newGender,
        role: roleObj.role,
        department: roleObj.dept,
        outfit_color: newOutfit,
        hair_color: newHair,
        status: 'IDLE',
        location: 'desk',
        desk_index: staffList.length,
      },
    ]);
    setNewName('');
    setShowCreator(false);
  };

  const handleFireStaff = async (id) => {
    if (!supabase) return;
    await supabase.from('staff').delete().eq('id', id);
  };

  const moveAll = async (loc, status) => {
    if (!supabase) return;
    for (const st of staffList) {
      await supabase.from('staff').update({ location: loc, status }).eq('id', st.id);
    }
  };

  // Send Boss Order or Simulate WhatsApp Message -> AI Responds!
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || isSending || !supabase) return;
    const userMsg = chatInput.trim();
    setChatInput('');
    setIsSending(true);

    // 1. Save message to Supabase
    await supabase.from('tasks_chat').insert([
      {
        sender: channel === 'whatsapp' ? 'WhatsApp Client' : 'Boss (You)',
        channel,
        message: userMsg,
      },
    ]);

    // 2. Pick best AI staff member (WhatsApp Concierge for WhatsApp, or first available staff)
    let chosenStaff =
      channel === 'whatsapp'
        ? staffList.find((s) => s.role.includes('WhatsApp')) || staffList[0]
        : staffList[0];

    if (chosenStaff) {
      // Set staff to BUSY and walk to desk/meeting
      await supabase
        .from('staff')
        .update({ status: 'BUSY', location: channel === 'whatsapp' ? 'desk' : 'meeting', current_task: userMsg })
        .eq('id', chosenStaff.id);

      // 3. Call Gemini AI Brain
      let aiReply = "Keys not connected yet, Boss! Add your VITE_GEMINI_API_KEY in Vercel.";
      if (genAI) {
        try {
          const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
          const teamNames = staffList.map((s) => `${s.name} (${s.role})`).join(', ');
          const prompt = `You are ${chosenStaff.name}, working as ${chosenStaff.role} at Callas Design (a creative & digital agency).
Team members: ${teamNames}.
Channel: ${channel === 'whatsapp' ? 'Incoming WhatsApp message from a client' : 'Direct command from the Boss'}.
Message: "${userMsg}"
Respond concisely, professionally, and warmly in character (under 90 words). If it's a boss task, briefly outline how you and the team will execute it.`;
          const result = await model.generateContent(prompt);
          aiReply = result.response.text();
        } catch (err) {
          aiReply = `Error thinking: ${err.message}`;
        }
      }

      // 4. Save AI reply & set staff back to IDLE
      await supabase.from('tasks_chat').insert([
        {
          sender: `${chosenStaff.name} (${chosenStaff.role})`,
          channel,
          staff_id: chosenStaff.id,
          message: aiReply,
        },
      ]);

      await supabase
        .from('staff')
        .update({ status: 'IDLE', location: 'desk' })
        .eq('id', chosenStaff.id);
    }

    setIsSending(false);
  };

  return (
    <div className="relative w-screen h-screen bg-slate-950 text-white overflow-hidden font-sans">
      {/* 3D Canvas */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Top Left: Callas Design Control Bar */}
      <div className="absolute top-4 left-4 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 p-4 rounded-2xl shadow-2xl w-80">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sky-400 font-bold text-lg">
            <Sparkles className="w-5 h-5" />
            <span>Callas Design 3D</span>
          </div>
          <button
            onClick={() => setTheme(theme === 'modern' ? 'beach' : 'modern')}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 cursor-pointer"
            title="Switch Office Theme"
          >
            {theme === 'modern' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-3">
          <button
            onClick={() => setShowCreator(true)}
            className="col-span-2 flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-xs font-bold py-2 rounded-xl transition cursor-pointer"
          >
            <UserPlus className="w-4 h-4" /> + Hire & Customize Staff
          </button>
          <button
            onClick={() => moveAll('meeting', 'BUSY')}
            className="flex items-center justify-center gap-1 bg-slate-800 hover:bg-slate-700 text-xs py-1.5 rounded-lg cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-sky-400" /> Meeting
          </button>
          <button
            onClick={() => moveAll('pantry', 'IDLE')}
            className="flex items-center justify-center gap-1 bg-slate-800 hover:bg-slate-700 text-xs py-1.5 rounded-lg cursor-pointer"
          >
            <Coffee className="w-3.5 h-3.5 text-amber-400" /> Pantry Break
          </button>
          <button
            onClick={() => moveAll('desk', 'IDLE')}
            className="col-span-2 flex items-center justify-center gap-1 bg-slate-800 hover:bg-slate-700 text-xs py-1.5 rounded-lg cursor-pointer"
          >
            <Briefcase className="w-3.5 h-3.5 text-emerald-400" /> Back to Desks
          </button>
        </div>

        {/* Active Staff List */}
        <div className="mt-3 space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {staffList.length === 0 && (
            <p className="text-xs text-slate-400 text-center py-3">
              Office is empty! Click <b>+ Hire & Customize Staff</b> to create your team.
            </p>
          )}
          {staffList.map((st) => (
            <div key={st.id} className="flex items-center justify-between bg-slate-950/70 px-2.5 py-1.5 rounded-lg border border-slate-800 text-xs">
              <div>
                <span className="font-bold" style={{ color: st.outfit_color }}>{st.name}</span>
                <span className="text-slate-400 block text-[10px]">{st.role}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] px-1.5 py-0.5 rounded ${st.status === 'BUSY' ? 'bg-red-500/20 text-red-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                  {st.status}
                </span>
                <button onClick={() => handleFireStaff(st.id)} className="text-slate-500 hover:text-red-400 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right Side: Boss Command & WhatsApp Automation Console */}
      <div className="absolute top-4 right-4 bottom-4 w-96 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="p-3 border-b border-slate-800 flex items-center justify-between">
          <div className="flex gap-1.5">
            <button
              onClick={() => setChannel('office')}
              className={`flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer ${channel === 'office' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-400'}`}
            >
              <MessageSquare className="w-3.5 h-3.5" /> Boss Chat
            </button>
            <button
              onClick={() => setChannel('whatsapp')}
              className={`flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer ${channel === 'whatsapp' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'}`}
            >
              <PhoneCall className="w-3.5 h-3.5" /> WhatsApp Auto
            </button>
          </div>
          <span className="text-[10px] text-slate-400">{staffList.length} Staff Online</span>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 p-3 overflow-y-auto space-y-2.5 text-xs">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`p-2.5 rounded-xl border ${
                m.channel === 'whatsapp'
                  ? 'bg-emerald-950/50 border-emerald-800/60'
                  : 'bg-slate-950/70 border-slate-800'
              }`}
            >
              <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                <span className="font-bold text-slate-200">{m.sender}</span>
                <span>{m.channel === 'whatsapp' ? '📱 WhatsApp' : '🏢 Office'}</span>
              </div>
              <p className="text-slate-200 whitespace-pre-wrap leading-relaxed">{m.message}</p>
            </div>
          ))}
        </div>

        {/* Input Box */}
        <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-800 flex gap-2">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder={
              channel === 'whatsapp'
                ? 'Simulate incoming client WhatsApp...'
                : 'Give an order to Callas Design...'
            }
            className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            disabled={isSending}
            className="bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-3.5 py-2 rounded-xl cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Modal: Sims-Style Character Creator */}
      {showCreator && (
        <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
          <form
            onSubmit={handleHireStaff}
            className="bg-slate-900 border border-slate-700 p-6 rounded-2xl w-96 shadow-2xl space-y-4"
          >
            <h2 className="text-lg font-bold text-sky-400">Create AI Staff Avatar</h2>

            <div>
              <label className="text-xs text-slate-400 block mb-1">Staff Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Aina, Danish, Bella..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Gender</label>
                <select
                  value={newGender}
                  onChange={(e) => setNewGender(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                >
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                >
                  {ROLES.map((r) => (
                    <option key={r.role} value={r.role}>{r.role}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Outfit Color</label>
                <input
                  type="color"
                  value={newOutfit}
                  onChange={(e) => setNewOutfit(e.target.value)}
                  className="w-full h-9 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Hair Color</label>
                <input
                  type="color"
                  value={newHair}
                  onChange={(e) => setNewHair(e.target.value)}
                  className="w-full h-9 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreator(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold cursor-pointer"
              >
                Spawn Into Office
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
