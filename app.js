(() => {
  const canvas = document.getElementById('planCanvas');
  const ctx = canvas.getContext('2d');
  const GRID = 25; // px
  const METER_PER_GRID = 0.5;

  let rooms = [];
  let selectedId = null;
  let mode = 'draw'; // draw | select
  let drawing = null; // {startX,startY,curX,curY}
  let dragging = null; // {id, offsetX, offsetY}

  // UI
  const btn2d = document.getElementById('btn2d');
  const btn3d = document.getElementById('btn3d');
  const view2d = document.getElementById('view2d');
  const view3d = document.getElementById('view3d');
  const modeDraw = document.getElementById('modeDraw');
  const modeSelect = document.getElementById('modeSelect');
  const roomNameInput = document.getElementById('roomName');
  const roomColorInput = document.getElementById('roomColor');
  const wallHeightInput = document.getElementById('wallHeight');
  const roomCount = document.getElementById('roomCount');
  const selectedName = document.getElementById('selectedName');
  const infoBox = document.getElementById('infoBox');

  function uid() { return 'r_' + Math.random().toString(36).slice(2, 10); }
  function snap(v) { return Math.round(v / GRID) * GRID; }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function getPos(evt) {
    const rect = canvas.getBoundingClientRect();
    const src = evt.touches ? evt.touches[0] : evt;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: clamp((src.clientX - rect.left) * scaleX, 0, canvas.width),
      y: clamp((src.clientY - rect.top) * scaleY, 0, canvas.height),
    };
  }

  function roomRect(r) {
    return { x: r.x, y: r.y, w: r.w, h: r.h };
  }

  function hitTest(x, y) {
    for (let i = rooms.length - 1; i >= 0; i--) {
      const r = rooms[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
    }
    return null;
  }

  function setMode(m) {
    mode = m;
    modeDraw.classList.toggle('active', m === 'draw');
    modeSelect.classList.toggle('active', m === 'select');
    infoBox.innerHTML = m === 'draw'
      ? 'Tip: In <b>Draw Room</b> mode, drag on the grid to create a room.'
      : 'Tip: In <b>Select/Move</b> mode, tap a room to select it, then drag to move.';
  }

  function updateStats() {
    roomCount.textContent = String(rooms.length);
    const sel = rooms.find(r => r.id === selectedId);
    selectedName.textContent = sel ? sel.name : 'None';
  }

  function drawGrid() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += GRID) {
      ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, canvas.height); ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += GRID) {
      ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(canvas.width, y + 0.5); ctx.stroke();
    }

    // bold every 1m (2 grids)
    ctx.strokeStyle = '#334155';
    for (let x = 0; x <= canvas.width; x += GRID * 2) {
      ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, canvas.height); ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += GRID * 2) {
      ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(canvas.width, y + 0.5); ctx.stroke();
    }
  }

  function drawRoom(r, isSelected) {
    ctx.fillStyle = r.color || '#7cc4ff';
    ctx.globalAlpha = 0.35;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.globalAlpha = 1;

    ctx.strokeStyle = isSelected ? '#fbbf24' : '#e2e8f0';
    ctx.lineWidth = isSelected ? 3 : 2;
    ctx.strokeRect(r.x, r.y, r.w, r.h);

    // label
    ctx.fillStyle = '#f8fafc';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    ctx.fillText(r.name || 'Room', cx, cy - 8);

    // dimensions
    const wM = ((r.w / GRID) * METER_PER_GRID).toFixed(1);
    const hM = ((r.h / GRID) * METER_PER_GRID).toFixed(1);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px sans-serif';
    ctx.fillText(`${wM}m x ${hM}m`, cx, cy + 10);
  }

  function render() {
    drawGrid();
    for (const r of rooms) drawRoom(r, r.id === selectedId);

    if (drawing) {
      const x = Math.min(drawing.startX, drawing.curX);
      const y = Math.min(drawing.startY, drawing.curY);
      const w = Math.abs(drawing.curX - drawing.startX);
      const h = Math.abs(drawing.curY - drawing.startY);
      ctx.fillStyle = roomColorInput.value;
      ctx.globalAlpha = 0.2;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#38bdf8';
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
    }
    updateStats();
  }

  function normalizeRect(a, b) {
    const x1 = snap(Math.min(a.x, b.x));
    const y1 = snap(Math.min(a.y, b.y));
    const x2 = snap(Math.max(a.x, b.x));
    const y2 = snap(Math.max(a.y, b.y));
    return { x: x1, y: y1, w: Math.max(GRID, x2 - x1), h: Math.max(GRID, y2 - y1) };
  }

  function onPointerDown(evt) {
    const p = getPos(evt);
    if (mode === 'draw') {
      drawing = { startX: snap(p.x), startY: snap(p.y), curX: snap(p.x), curY: snap(p.y) };
    } else {
      const hit = hitTest(p.x, p.y);
      if (hit) {
        selectedId = hit.id;
        dragging = { id: hit.id, offsetX: p.x - hit.x, offsetY: p.y - hit.y };
      } else {
        selectedId = null;
      }
      render();
    }
    evt.preventDefault();
  }

  function onPointerMove(evt) {
    const p = getPos(evt);
    if (drawing) {
      drawing.curX = snap(p.x);
      drawing.curY = snap(p.y);
      render();
      evt.preventDefault();
    } else if (dragging) {
      const r = rooms.find(x => x.id === dragging.id);
      if (!r) return;
      r.x = snap(clamp(p.x - dragging.offsetX, 0, canvas.width - r.w));
      r.y = snap(clamp(p.y - dragging.offsetY, 0, canvas.height - r.h));
      render();
      evt.preventDefault();
    }
  }

  function onPointerUp(evt) {
    if (drawing) {
      const rect = normalizeRect(
        { x: drawing.startX, y: drawing.startY },
        { x: drawing.curX, y: drawing.curY }
      );
      // ignore tiny accidental taps
      if (rect.w >= GRID && rect.h >= GRID) {
        const room = {
          id: uid(),
          name: (roomNameInput.value || 'Room').trim(),
          x: rect.x, y: rect.y, w: rect.w, h: rect.h,
          color: roomColorInput.value || '#7cc4ff',
        };
        rooms.push(room);
        selectedId = room.id;
      }
      drawing = null;
      render();
    }
    dragging = null;
    evt.preventDefault();
  }

  // Mouse
  canvas.addEventListener('mousedown', onPointerDown);
  window.addEventListener('mousemove', onPointerMove);
  window.addEventListener('mouseup', onPointerUp);
  // Touch
  canvas.addEventListener('touchstart', onPointerDown, { passive: false });
  window.addEventListener('touchmove', onPointerMove, { passive: false });
  window.addEventListener('touchend', onPointerUp, { passive: false });

  // Buttons
  modeDraw.addEventListener('click', () => setMode('draw'));
  modeSelect.addEventListener('click', () => setMode('select'));

  document.getElementById('btnDelete').addEventListener('click', () => {
    if (!selectedId) return;
    rooms = rooms.filter(r => r.id !== selectedId);
    selectedId = null;
    render();
    sync3DIfVisible();
  });

  document.getElementById('btnClear').addEventListener('click', () => {
    if (!rooms.length) return;
    if (!confirm('Clear all rooms?')) return;
    rooms = [];
    selectedId = null;
    render();
    sync3DIfVisible();
  });

  document.getElementById('btnSave').addEventListener('click', () => {
    localStorage.setItem('floorplan_chettriz_v1', JSON.stringify({ rooms, wallHeight: Number(wallHeightInput.value) || 2.8 }));
    alert('Plan saved locally.');
  });

  document.getElementById('btnLoad').addEventListener('click', () => {
    const raw = localStorage.getItem('floorplan_chettriz_v1');
    if (!raw) { alert('No saved plan found.'); return; }
    try {
      const data = JSON.parse(raw);
      rooms = Array.isArray(data.rooms) ? data.rooms : [];
      if (data.wallHeight) wallHeightInput.value = data.wallHeight;
      selectedId = rooms[0]?.id || null;
      render();
      sync3DIfVisible();
      alert('Plan loaded.');
    } catch (e) {
      alert('Failed to load saved plan.');
    }
  });

  document.getElementById('btnExport').addEventListener('click', () => {
    const data = JSON.stringify({ rooms, wallHeight: Number(wallHeightInput.value) || 2.8 }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'floor-plan.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  // ---------- 3D (Three.js) ----------
  let three = null;

  function init3D() {
    if (three) return;
    const container = document.getElementById('threeContainer');
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);

    const camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 0.1, 2000);
    camera.position.set(10, 12, 14);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(20, 30, 10);
    scene.add(dir);

    const floorGeo = new THREE.PlaneGeometry(100, 100);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x111827 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    scene.add(floor);

    const grid = new THREE.GridHelper(100, 100, 0x334155, 0x1f2937);
    scene.add(grid);

    const group = new THREE.Group();
    scene.add(group);

    // simple orbit controls (manual)
    let isDown = false, lastX = 0, lastY = 0;
    let theta = Math.PI / 4, phi = 0.9, radius = 20;
    let target = new THREE.Vector3(0, 0, 0);

    function updateCamera() {
      phi = clamp(phi, 0.2, 1.4);
      radius = clamp(radius, 5, 60);
      camera.position.x = target.x + radius * Math.sin(phi) * Math.cos(theta);
      camera.position.y = target.y + radius * Math.cos(phi);
      camera.position.z = target.z + radius * Math.sin(phi) * Math.sin(theta);
      camera.lookAt(target);
    }
    updateCamera();

    function onDown(e) { isDown = true; const t = e.touches ? e.touches[0] : e; lastX = t.clientX; lastY = t.clientY; }
    function onMove(e) {
      if (!isDown) return;
      const t = e.touches ? e.touches[0] : e;
      const dx = t.clientX - lastX;
      const dy = t.clientY - lastY;
      lastX = t.clientX; lastY = t.clientY;
      theta -= dx * 0.01;
      phi -= dy * 0.01;
      updateCamera();
      if (e.cancelable) e.preventDefault();
    }
    function onUp() { isDown = false; }
    renderer.domElement.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    renderer.domElement.addEventListener('touchstart', onDown, { passive: false });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
    renderer.domElement.addEventListener('wheel', (e) => {
      radius += e.deltaY * 0.02;
      updateCamera();
      e.preventDefault();
    }, { passive: false });

    function onResize() {
      if (view3d.classList.contains('active') === false) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', onResize);

    function animate() {
      requestAnimationFrame(animate);
      renderer.render(scene, camera);
    }
    animate();

    three = { scene, camera, renderer, group, container, updateCamera, onResize, setTarget: (v) => { target.copy(v); updateCamera(); } };
  }

  function rebuild3D() {
    init3D();
    const { group } = three;
    while (group.children.length) {
      const obj = group.children.pop();
      obj.geometry?.dispose?.();
      if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose?.()); else obj.material?.dispose?.();
    }

    const wallH = clamp(Number(wallHeightInput.value) || 2.8, 1, 10);
    const scale = 0.05; // px to 3d units (100px = 5m -> 1 grid(25px)=0.25m? we'll map by meters)
    // Better mapping: meters directly: 1 grid = 0.5m
    const unitPerMeter = 1; // 1 scene unit = 1 meter
    const pxToMeter = METER_PER_GRID / GRID; // 0.02 m per px? no: 25px = 0.5m => 0.02 m/px
    // Actually 0.5/25 = 0.02 m per px. So 100px = 2m. That's small but fine; use 1 unit = 1m.
    const mpp = METER_PER_GRID / GRID; // meters per px

    // center plan
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    for (const r of rooms) {
      const w = r.w * mpp * unitPerMeter;
      const d = r.h * mpp * unitPerMeter;
      const h = wallH;
      const x = (r.x + r.w / 2 - cx) * mpp * unitPerMeter;
      const z = (r.y + r.h / 2 - cy) * mpp * unitPerMeter;

      // floor slab
      const floorGeo = new THREE.BoxGeometry(w, 0.1, d);
      const floorMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(r.color || '#7cc4ff'), transparent: true, opacity: 0.6 });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.position.set(x, 0.05, z);
      group.add(floor);

      // walls (4 thin boxes)
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.85 });
      const t = 0.08; // wall thickness meters
      const walls = [
        { gw: w + t, gh: h, gd: t, px: x, py: h / 2, pz: z - d / 2 },
        { gw: w + t, gh: h, gd: t, px: x, py: h / 2, pz: z + d / 2 },
        { gw: t, gh: h, gd: d + t, px: x - w / 2, py: h / 2, pz: z },
        { gw: t, gh: h, gd: d + t, px: x + w / 2, py: h / 2, pz: z },
      ];
      for (const wdef of walls) {
        const geo = new THREE.BoxGeometry(wdef.gw, wdef.gh, wdef.gd);
        const mesh = new THREE.Mesh(geo, wallMat);
        mesh.position.set(wdef.px, wdef.py, wdef.pz);
        group.add(mesh);
      }
    }

    // adjust camera target/zoom based on plan
    if (rooms.length) {
      three.setTarget(new THREE.Vector3(0, wallH / 2, 0));
    }
    three.onResize();
  }

  function sync3DIfVisible() {
    if (view3d.classList.contains('active')) rebuild3D();
  }

  function show2D() {
    btn2d.classList.add('active'); btn3d.classList.remove('active');
    view2d.classList.add('active'); view3d.classList.remove('active');
  }
  function show3D() {
    btn3d.classList.add('active'); btn2d.classList.remove('active');
    view3d.classList.add('active'); view2d.classList.remove('active');
    rebuild3D();
  }
  btn2d.addEventListener('click', show2D);
  btn3d.addEventListener('click', show3D);
  wallHeightInput.addEventListener('change', sync3DIfVisible);

  // initial sample
  rooms = [
    { id: uid(), name: 'Living Room', x: 100, y: 100, w: 300, h: 200, color: '#7cc4ff' },
    { id: uid(), name: 'Bedroom', x: 425, y: 100, w: 200, h: 200, color: '#86efac' },
    { id: uid(), name: 'Kitchen', x: 100, y: 325, w: 200, h: 150, color: '#fca5a5' },
    { id: uid(), name: 'Bath', x: 325, y: 325, w: 100, h: 150, color: '#fcd34d' },
  ];
  selectedId = rooms[0].id;
  setMode('draw');
  render();
})();
