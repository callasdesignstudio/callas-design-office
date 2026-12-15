import React, { useState, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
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

const DESK_COORDS = [
  { x: -6, z: -4 }, { x: -2, z: -4 }, { x: 2, z: -4 }, { x: 6, z: -4 },
  { x: -6, z: -1 }, { x: -2, z: -1 }, { x: 2, z: -1 }, { x: 6, z: -1 }
];

const ZONES = {
  meeting: { x: -5, z: 5 },
  pantry: { x: 6, z: 5 }
};

const FLOOR_THEMES = {
  grid_dark: { label: 'Cyber Studio', floor: 0x111827, wall: 0x1e293b, grid: 0x334155 },
  cozy_wood: { label: 'Cozy Wood', floor: 0x78350f, wall: 0xfef3c7, grid: 0x92400e },
  pastel_sims: { label: 'Pastel Sims', floor: 0xfce7f3, wall: 0xe0e7ff, grid: 0xfbcfe8 },
  modern_marble: { label: 'Clean Marble', floor: 0xe2e8f0, wall: 0x0f172a, grid: 0xcbd5e1 }
};

const FURNITURE_CATALOG = [
  { type: 'plant', label: '🌿 Monstera Plant', defaultColor: '#10b981' },
  { type: 'sofa', label: '🛋️ Lounge Sofa', defaultColor: '#6366f1' },
  { type: 'lamp', label: '💡 Standing Lamp', defaultColor: '#facc15' },
  { type: 'bookshelf', label: '📚 Bookshelf', defaultColor: '#92400e' },
  { type: 'coffee', label: '☕ Coffee Bar', defaultColor: '#475569' },
  { type: 'easel', label: '🎨 Art Canvas', defaultColor: '#f43f5e' }
];

const SKIN_TONES = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
const HAIR_STYLES = [
  { id: 'short', label: 'Short Crop' },
  { id: 'long', label: 'Long Flowing' },
  { id: 'bun', label: 'Top Bun' },
  { id: 'hijab', label: 'Hijab / Scarf' }
];
const ACCESSORIES = [
  { id: 'none', label: 'None' },
  { id: 'glasses', label: '👓 Glasses' },
  { id: 'headphones', label: '🎧 Headphones' },
  { id: 'cap', label: '🧢 Cap' }
];

function buildFurnitureMesh(item) {
  const group = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({ color: item.color || '#10b981', roughness: 0.5 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });

  if (item.item_type === 'plant') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.45, 16), new THREE.MeshStandardMaterial({ color: 0xd97706 }));
    pot.position.y = 0.225;
    pot.castShadow = true;
    const leaves1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45), mainMat);
    leaves1.position.y = 0.75;
    leaves1.castShadow = true;
    const leaves2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32), mainMat);
    leaves2.position.set(0.18, 1.05, 0.1);
    group.add(pot, leaves1, leaves2);
  } else if (item.item_type === 'sofa') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.38, 0.8), mainMat);
    base.position.y = 0.22;
    base.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 0.2), mainMat);
    back.position.set(0, 0.55, -0.3);
    back.castShadow = true;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.45, 0.8), mainMat);
    armL.position.set(-0.85, 0.35, 0);
    const armR = armL.clone();
    armR.position.x = 0.85;
    group.add(base, back, armL, armR);
  } else if (item.item_type === 'lamp') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.18, 1.8, 12), darkMat);
    pole.position.y = 0.9;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.45, 16, 1, true), new THREE.MeshStandardMaterial({ color: item.color || '#facc15', emissive: item.color || '#facc15', emissiveIntensity: 0.4, side: THREE.DoubleSide }));
    shade.position.y = 1.8;
    const glow = new THREE.PointLight(item.color || '#facc15', 0.8, 5);
    glow.position.y = 1.65;
    group.add(pole, shade, glow);
  } else if (item.item_type === 'bookshelf') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.9, 0.4), woodMat);
    frame.position.y = 0.95;
    frame.castShadow = true;
    group.add(frame);
    [0.45, 0.95, 1.45].forEach((y, idx) => {
      const books = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.26, 0.32), new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? (item.color || '#3b82f6') : '#f43f5e' }));
      books.position.set(0, y, 0.06);
      group.add(books);
    });
  } else if (item.item_type === 'coffee') {
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 0.7), woodMat);
    counter.position.y = 0.425;
    counter.castShadow = true;
    const machine = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.4), darkMat);
    machine.position.set(-0.25, 1.07, 0);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12), mainMat);
    mug.position.set(0.3, 0.92, 0.1);
    group.add(counter, machine, mug);
  } else if (item.item_type === 'easel') {
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.08), woodMat);
    leg1.position.set(-0.3, 0.85, 0);
    leg1.rotation.z = -0.1;
    const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.08), woodMat);
    leg2.position.set(0.3, 0.85, 0);
    leg2.rotation.z = 0.1;
    const canvas = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 0.06), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    canvas.position.set(0, 1.15, 0.06);
    const art = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), mainMat);
    art.position.set(0, 1.15, 0.1);
    group.add(leg1, leg2, canvas, art);
  }

  group.position.set(item.pos_x, 0, item.pos_z);
  group.rotation.y = item.rotation || 0;
  group.userData = { furnitureId: item.id };
  return group;
}

export default function App() {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const floorMeshRef = useRef(null);
  const wallsRef = useRef([]);
  const gridHelperRef = useRef(null);
  const avatarsRef = useRef({});
  const furnitureMeshesRef = useRef({});

  const [staffList, setStaffList] = useState([]);
  const [messages, setMessages] = useState([]);
  const [officeItems, setOfficeItems] = useState([]);
  const [floorTheme, setFloorTheme] = useState('grid_dark');

  const [activeTab, setActiveTab] = useState('office');
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Build Mode state
  const [buildMode, setBuildMode] = useState(false);
  const [selectedFurniture, setSelectedFurniture] = useState('plant');
  const [furnitureColor, setFurnitureColor] = useState('#10b981');
  const [itemRotation, setItemRotation] = useState(0);
  const buildStateRef = useRef({ buildMode: false, selectedFurniture: 'plant', furnitureColor: '#10b981', itemRotation: 0 });

  useEffect(() => {
    buildStateRef.current = { buildMode, selectedFurniture, furnitureColor, itemRotation };
  }, [buildMode, selectedFurniture, furnitureColor, itemRotation]);

  // Hire / Edit Avatar Modal state
  const [showHireModal, setShowHireModal] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState('female');
  const [newRole, setNewRole] = useState(ROLES[0].title);
  const [newOutfit, setNewOutfit] = useState('#3b82f6');
  const [newHair, setNewHair] = useState('#1e293b');
  const [newSkin, setNewSkin] = useState('#f1c27d');
  const [newHairStyle, setNewHairStyle] = useState('short');
  const [newAccessory, setNewAccessory] = useState('none');

  // 1. Setup Three.js 3D Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1020);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(0, 14, 17);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2.1;

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
    dirLight.position.set(10, 18, 10);
    dirLight.castShadow = true;
    scene.add(dirLight);

    // Floor & Grid
    const floorGeo = new THREE.PlaneGeometry(22, 18);
    const floorMat = new THREE.MeshStandardMaterial({ color: FLOOR_THEMES.grid_dark.floor, roughness: 0.8 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    floorMeshRef.current = floor;

    const grid = new THREE.GridHelper(22, 22, 0x334155, 0x1e293b);
    grid.position.y = 0.01;
    scene.add(grid);
    gridHelperRef.current = grid;

    // Back & Side Walls (Sims Cutaway Style)
    const wallMat = new THREE.MeshStandardMaterial({ color: FLOOR_THEMES.grid_dark.wall, roughness: 0.9 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(22, 3.2, 0.3), wallMat);
    backWall.position.set(0, 1.6, -9);
    backWall.receiveShadow = true;
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 18), wallMat);
    leftWall.position.set(-11, 1.6, 0);
    leftWall.receiveShadow = true;
    scene.add(backWall, leftWall);
    wallsRef.current = [backWall, leftWall];

    // Desks
    const deskMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
    DESK_COORDS.forEach((pos) => {
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 1.1), deskMat);
      top.position.set(pos.x, 0.85, pos.z);
      top.castShadow = true;
      const mon = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 0.08), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4 }));
      mon.position.set(pos.x, 1.18, pos.z - 0.25);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.9), legMat);
      legL.position.set(pos.x - 0.9, 0.425, pos.z);
      const legR = legL.clone();
      legR.position.x = pos.x + 0.9;
      scene.add(top, mon, legL, legR);
    });

    // Meeting Table
    const meetTable = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.15, 2.2), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
    meetTable.position.set(ZONES.meeting.x, 0.85, ZONES.meeting.z);
    meetTable.castShadow = true;
    scene.add(meetTable);

    // Pantry Rug
    const pantryRug = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.04, 3.5), new THREE.MeshStandardMaterial({ color: 0x14532d }));
    pantryRug.position.set(ZONES.pantry.x, 0.02, ZONES.pantry.z);
    scene.add(pantryRug);

    // Click to Place / Remove Furniture in Build Mode
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const handleCanvasClick = async (event) => {
      if (!buildStateRef.current.buildMode || !supabase) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      // Check if clicked existing furniture to delete
      const existingGroups = Object.values(furnitureMeshesRef.current);
      const itemHits = raycaster.intersectObjects(existingGroups, true);
      if (itemHits.length > 0) {
        let hitObj = itemHits[0].object;
        while (hitObj && !hitObj.userData?.furnitureId) hitObj = hitObj.parent;
        if (hitObj?.userData?.furnitureId) {
          const delId = hitObj.userData.furnitureId;
          await supabase.from('office_items').delete().eq('id', delId);
          setOfficeItems((prev) => prev.filter((i) => i.id !== delId));
          return;
        }
      }

      // Otherwise place on snapped floor tile
      const floorHits = raycaster.intersectObject(floor);
      if (floorHits.length > 0) {
        const pt = floorHits[0].point;
        const snapX = Math.round(pt.x);
        const snapZ = Math.round(pt.z);
        const newItem = {
          item_type: buildStateRef.current.selectedFurniture,
          pos_x: snapX,
          pos_z: snapZ,
          rotation: buildStateRef.current.itemRotation,
          color: buildStateRef.current.furnitureColor
        };
        const { data } = await supabase.from('office_items').insert([newItem]).select().single();
        if (data) setOfficeItems((prev) => [...prev, data]);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handleCanvasClick);

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    let animId;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      Object.values(avatarsRef.current).forEach((av) => {
        if (av.target) {
          av.group.position.x += (av.target.x - av.group.position.x) * 0.05;
          av.group.position.z += (av.target.z - av.group.position.z) * 0.05;
        }
        av.group.position.y = Math.sin(Date.now() * 0.005 + av.phase) * 0.04;
      });
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handleCanvasClick);
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
  }, []);

  // Apply Floor & Wall Theme changes
  useEffect(() => {
    const theme = FLOOR_THEMES[floorTheme] || FLOOR_THEMES.grid_dark;
    if (floorMeshRef.current) floorMeshRef.current.material.color.setHex(theme.floor);
    wallsRef.current.forEach((w) => w.material.color.setHex(theme.wall));
  }, [floorTheme]);

  // Sync Furniture Meshes in 3D Scene
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const currentIds = new Set(officeItems.map((i) => i.id));
    Object.keys(furnitureMeshesRef.current).forEach((id) => {
      if (!currentIds.has(id)) {
        scene.remove(furnitureMeshesRef.current[id]);
        delete furnitureMeshesRef.current[id];
      }
    });
    officeItems.forEach((item) => {
      if (!furnitureMeshesRef.current[item.id]) {
        const mesh = buildFurnitureMesh(item);
        scene.add(mesh);
        furnitureMeshesRef.current[item.id] = mesh;
      }
    });
  }, [officeItems]);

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
      const { data: settings } = await supabase.from('office_settings').select('*').eq('id', 1).single();
      if (settings?.floor_theme) setFloorTheme(settings.floor_theme);
    };
    fetchAll();

    const channel = supabase
      .channel('office-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff' }, () => fetchAll())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tasks_chat' }, (payload) => {
        setMessages((prev) => (prev.some((x) => x.id === payload.new.id) ? prev : [...prev, payload.new]));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'office_items' }, () => fetchAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'office_settings' }, () => fetchAll())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // 3. Build / Update 3D Sims-Style Avatars
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    Object.keys(avatarsRef.current).forEach((id) => {
      const stillExists = staffList.find((s) => s.id === id);
      if (!stillExists) {
        scene.remove(avatarsRef.current[id].group);
        delete avatarsRef.current[id];
      }
    });

    staffList.forEach((person, idx) => {
      const sig = `${person.name}|${person.outfit_color}|${person.hair_color}|${person.skin_tone}|${person.hair_style}|${person.accessory}`;
      if (avatarsRef.current[person.id] && avatarsRef.current[person.id].sig !== sig) {
        scene.remove(avatarsRef.current[person.id].group);
        delete avatarsRef.current[person.id];
      }

      if (!avatarsRef.current[person.id]) {
        const group = new THREE.Group();

        // Body / Outfit
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.38, 0.95, 16),
          new THREE.MeshStandardMaterial({ color: person.outfit_color || '#3b82f6' })
        );
        body.position.y = 0.55;
        body.castShadow = true;

        // Head with Skin Tone
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 20, 20),
          new THREE.MeshStandardMaterial({ color: person.skin_tone || '#f1c27d' })
        );
        head.position.y = 1.28;
        head.castShadow = true;

        // Hairstyles
        const hairMat = new THREE.MeshStandardMaterial({ color: person.hair_color || '#1e293b' });
        const style = person.hair_style || 'short';
        if (style === 'hijab') {
          const hijab = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 20), hairMat);
          hijab.position.set(0, 1.29, -0.02);
          const drape = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.55, 16), hairMat);
          drape.position.set(0, 0.95, 0);
          group.add(hijab, drape);
        } else {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.295, 20, 20, 0, Math.PI * 2, 0, Math.PI / 1.8), hairMat);
          cap.position.y = 1.3;
          group.add(cap);
          if (style === 'long') {
            const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.55, 0.2), hairMat);
            backHair.position.set(0, 1.05, -0.2);
            group.add(backHair);
          } else if (style === 'bun') {
            const bun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 14), hairMat);
            bun.position.set(0, 1.62, -0.08);
            group.add(bun);
          }
        }

        // Accessories
        const acc = person.accessory || 'none';
        if (acc === 'glasses') {
          const frame = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.08), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
          frame.position.set(0, 1.29, 0.26);
          group.add(frame);
        } else if (acc === 'headphones') {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.03, 8, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0xf43f5e }));
          band.position.set(0, 1.32, 0);
          const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
          earL.rotation.z = Math.PI / 2;
          earL.position.set(-0.31, 1.28, 0);
          const earR = earL.clone();
          earR.position.x = 0.31;
          group.add(band, earL, earR);
        } else if (acc === 'cap') {
          const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.26), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
          visor.position.set(0, 1.44, 0.28);
          group.add(visor);
        }

        // Name Tag Sprite
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.fillRect(10, 10, 236, 44);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(person.name, 128, 40);
        const tex = new THREE.CanvasTexture(canvas);
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
        sprite.position.y = 1.98;
        sprite.scale.set(1.6, 0.4, 1);

        group.add(body, head, sprite);
        const start = DESK_COORDS[idx % DESK_COORDS.length];
        group.position.set(start.x, 0, start.z + 0.8);
        scene.add(group);
        avatarsRef.current[person.id] = { group, target: { x: start.x, z: start.z + 0.8 }, phase: idx * 1.3, sig };
      }

      const desk = DESK_COORDS[idx % DESK_COORDS.length];
      let dest = { x: desk.x, z: desk.z + 0.8 };
      if (person.location === 'meeting' || person.status === 'BUSY') {
        dest = { x: ZONES.meeting.x + (idx - 1) * 1.1, z: ZONES.meeting.z - 1.3 };
      } else if (person.location === 'pantry') {
        dest = { x: ZONES.pantry.x + (idx % 2) * 1.1, z: ZONES.pantry.z };
      }
      avatarsRef.current[person.id].target = dest;
    });
  }, [staffList]);

  const openHireModal = (staff = null) => {
    if (staff) {
      setEditingStaffId(staff.id);
      setNewName(staff.name);
      setNewGender(staff.gender || 'female');
      setNewRole(staff.role);
      setNewOutfit(staff.outfit_color || '#3b82f6');
      setNewHair(staff.hair_color || '#1e293b');
      setNewSkin(staff.skin_tone || '#f1c27d');
      setNewHairStyle(staff.hair_style || 'short');
      setNewAccessory(staff.accessory || 'none');
    } else {
      setEditingStaffId(null);
      setNewName('');
      setNewGender('female');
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
      gender: newGender,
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

  const handleChangeTheme = async (themeKey) => {
    setFloorTheme(themeKey);
    if (supabase) {
      await supabase.from('office_settings').upsert({ id: 1, floor_theme: themeKey });
    }
  };

  const handleClearDecor = async () => {
    if (!supabase) return;
    await supabase.from('office_items').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    setOfficeItems([]);
  };

  const moveAllTo = async (loc) => {
    if (!supabase) return;
    await supabase.from('staff').update({ location: loc }).neq('id', '00000000-0000-0000-0000-000000000000');
    const { data: s } = await supabase.from('staff').select('*').order('created_at', { ascending: true });
    if (s) setStaffList(s);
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

    await supabase.from('staff').update({ status: 'BUSY', location: 'meeting' }).eq('id', assigned.id);
    setStaffList((prev) => prev.map((s) => (s.id === assigned.id ? { ...s, status: 'BUSY', location: 'meeting' } : s)));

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

    await supabase.from('staff').update({ status: 'IDLE', location: 'desk' }).eq('id', assigned.id);
    setStaffList((prev) => prev.map((s) => (s.id === assigned.id ? { ...s, status: 'IDLE', location: 'desk' } : s)));
    setIsSending(false);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-white font-sans select-none">
      <div ref={mountRef} className="w-full h-full" />

      {/* Top Left Agency & Build Controls */}
      <div className="absolute top-4 left-4 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-2xl p-4 w-80 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-lg font-bold tracking-tight text-sky-400">✦ Callas Design 3D</h1>
          <button
            onClick={() => setBuildMode(!buildMode)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition ${buildMode ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/30' : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40'}`}
          >
            {buildMode ? '✓ Done Building' : '🔨 Decorate Office'}
          </button>
        </div>

        {buildMode ? (
          <div className="space-y-3 border-t border-slate-800 pt-3">
            <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2">
              Click any floor tile to place item, or click an existing item to remove it!
            </p>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Office Floor & Wall Theme</label>
              <div className="grid grid-cols-2 gap-1.5">
                {Object.entries(FLOOR_THEMES).map(([key, t]) => (
                  <button
                    key={key}
                    onClick={() => handleChangeTheme(key)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border ${floorTheme === key ? 'bg-sky-600 border-sky-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-300'}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Select Furniture</label>
              <div className="grid grid-cols-2 gap-1.5">
                {FURNITURE_CATALOG.map((item) => (
                  <button
                    key={item.type}
                    onClick={() => { setSelectedFurniture(item.type); setFurnitureColor(item.defaultColor); }}
                    className={`py-1.5 px-2 rounded-lg text-xs text-left border ${selectedFurniture === item.type ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-300'}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label className="text-[11px] text-slate-400 block mb-1">Item Color</label>
                <input type="color" value={furnitureColor} onChange={(e) => setFurnitureColor(e.target.value)} className="w-full h-8 rounded bg-slate-800 cursor-pointer" />
              </div>
              <button
                onClick={() => setItemRotation((r) => r + Math.PI / 2)}
                className="mt-4 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg text-xs border border-slate-700"
              >
                ↻ Rotate
              </button>
              <button
                onClick={handleClearDecor}
                className="mt-4 bg-rose-950/70 hover:bg-rose-900 text-rose-300 px-2.5 py-1.5 rounded-lg text-xs border border-rose-800"
              >
                Clear
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              onClick={() => openHireModal(null)}
              className="w-full bg-sky-600 hover:bg-sky-500 text-white font-semibold py-2 px-3 rounded-xl text-sm mb-2 transition"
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
                <div key={s.id} className="flex items-center justify-between bg-slate-800/80 px-3 py-2 rounded-xl text-xs">
                  <div>
                    <div className="font-bold text-white">{s.name}</div>
                    <div className="text-slate-400 text-[11px]">{s.role}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${s.status === 'BUSY' ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                      {s.status}
                    </span>
                    <button onClick={() => openHireModal(s)} title="Customize Avatar" className="text-sky-400 hover:text-sky-300 px-1">
                      ✏️
                    </button>
                    <button onClick={() => supabase.from('staff').delete().eq('id', s.id)} className="text-slate-500 hover:text-rose-400">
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
      <div className="absolute top-4 right-4 bottom-4 w-96 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-2xl flex flex-col shadow-2xl">
        <div className="flex border-b border-slate-800 p-2 gap-2">
          <button
            onClick={() => setActiveTab('office')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${activeTab === 'office' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}
          >
            🏢 Boss Chat
          </button>
          <button
            onClick={() => setActiveTab('whatsapp')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${activeTab === 'whatsapp' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}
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
                  <div className={`px-3.5 py-2.5 rounded-2xl text-xs max-w-[85%] leading-relaxed whitespace-pre-wrap ${isUser ? (activeTab === 'whatsapp' ? 'bg-emerald-600 text-white' : 'bg-sky-600 text-white') : 'bg-slate-800 text-slate-100 border border-slate-700'}`}>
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
            className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-sky-500"
          />
          <button
            onClick={handleSendMessage}
            disabled={isSending}
            className="bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-4 py-2 rounded-xl text-xs font-bold"
          >
            {isSending ? '...' : 'Send'}
          </button>
        </div>
      </div>

      {/* Sims-Style Avatar Creator / Editor Modal */}
      {showHireModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-[420px] space-y-3.5 shadow-2xl">
            <h2 className="text-lg font-bold text-sky-400">
              {editingStaffId ? '✏️ Customize Staff Avatar' : '✨ Create AI Staff Avatar'}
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
                      className={`w-6 h-6 rounded-full border-2 ${newSkin === tone ? 'border-sky-400 scale-110' : 'border-slate-700'}`}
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
              <button onClick={handleSaveStaff} className="flex-1 bg-sky-600 hover:bg-sky-500 py-2 rounded-xl text-xs font-bold">
                {editingStaffId ? 'Save Look' : 'Spawn Into Office'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
