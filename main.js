/* ═══════════════════════════════════════════════════════
   NPI — FLUID PHARMA 3D ENGINE
   ═══════════════════════════════════════════════════════ */

gsap.registerPlugin(ScrollTrigger);

// ══════════ THREE.JS FLUID PHARMA ══════════
let scene, camera, renderer, bottleGroup;
let objects = [];
let mouse = new THREE.Vector2();
let targetMouse = new THREE.Vector2();
let windowHalfX = window.innerWidth / 2;
let windowHalfY = window.innerHeight / 2;
let mouseVelocity = new THREE.Vector2();
let lastMouse = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

// Colors matching the CSS variables + New Pastel Palette
const COLORS = {
  navy: new THREE.Color(0x003D66),
  light: new THREE.Color(0xF2F2F2),
  gold: new THREE.Color(0xA68D5F),
  white: new THREE.Color(0xF0F0F0),
  teal: new THREE.Color(0x6A9B9E),
  pastelPink: new THREE.Color(0xE9B6BD),
  pastelBlue: new THREE.Color(0xB8CDE0),
  pastelYellow: new THREE.Color(0xE8DEB4),
  pastelLavender: new THREE.Color(0xC8C1D8),
  coral: new THREE.Color(0xD48A72)
};

function createCanvasTexture(draw, size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function createTabletTexture(base = '#ffffff', speck = 'rgba(0,0,0,0.11)') {
  return createCanvasTexture((ctx, size) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      const alpha = Math.random() * 0.2;
      ctx.fillStyle = speck.replace('0.11', alpha.toFixed(2));
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, Math.random() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 256);
}

function createBottleLabelTexture() {
  return createCanvasTexture((ctx, size) => {
    ctx.fillStyle = '#f8fbfb';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#003D66';
    ctx.fillRect(0, 0, size, 74);
    ctx.fillStyle = '#A68D5F';
    ctx.fillRect(0, size - 52, size, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 46px Arial';
    ctx.fillText('NPI', 34, 52);
    ctx.fillStyle = '#003D66';
    ctx.font = '700 30px Arial';
    ctx.fillText('QUALITY', 34, 152);
    ctx.font = '400 20px Arial';
    ctx.fillText('Oral pharmaceutical', 34, 196);
    ctx.fillText('products', 34, 224);
    ctx.fillStyle = 'rgba(0,61,102,0.28)';
    for (let y = 285; y < 420; y += 24) ctx.fillRect(34, y, 300, 4);
  }, 512);
}

function initThreeJS() {
  const canvas = document.getElementById('webgl-canvas');
  if (!canvas || typeof THREE === 'undefined') return;

  scene = new THREE.Scene();
  scene.background = COLORS.teal.clone(); // Clone to prevent GSAP from mutating the original constant
  scene.fog = new THREE.FogExp2(COLORS.teal, 0.004);

  camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 150, 0);
  camera.lookAt(0, 0, 0);

  renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 2.0);
  dirLight.position.set(-80, 50, -40);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 4096;
  dirLight.shadow.mapSize.height = 4096;
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 300;
  dirLight.shadow.camera.left = -150;
  dirLight.shadow.camera.right = 150;
  dirLight.shadow.camera.top = 150;
  dirLight.shadow.camera.bottom = -150;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  const floorGeo = new THREE.PlaneGeometry(1000, 1000);
  const floorMat = new THREE.ShadowMaterial({ opacity: 0.42 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.7;
  floor.receiveShadow = true;
  scene.add(floor);

  const matParams = { roughness: 0.28, metalness: 0.0, clearcoat: 0.55, clearcoatRoughness: 0.24 };
  const tabletMap = createTabletTexture('#f6f5f0');
  const blueMap = createTabletTexture('#dceafa', 'rgba(0,61,102,0.11)');
  const pinkMap = createTabletTexture('#f7c1ca', 'rgba(120,30,50,0.11)');
  const materials = [
    new THREE.MeshPhysicalMaterial({ color: COLORS.white, map: tabletMap, ...matParams }),
    new THREE.MeshPhysicalMaterial({ color: COLORS.pastelPink, map: pinkMap, ...matParams }),
    new THREE.MeshPhysicalMaterial({ color: COLORS.pastelBlue, map: blueMap, ...matParams }),
    new THREE.MeshPhysicalMaterial({ color: COLORS.pastelYellow, map: tabletMap, ...matParams }),
    new THREE.MeshPhysicalMaterial({ color: COLORS.pastelLavender, ...matParams }),
    new THREE.MeshPhysicalMaterial({ color: COLORS.coral, ...matParams })
  ];

  const objCount = 92;
  for (let i = 0; i < objCount; i++) {
    let mesh;
    const rand = Math.random();
    const randMat = materials[Math.floor(Math.random() * materials.length)];
    const randMat2 = materials[Math.floor(Math.random() * materials.length)];

    if (rand < 0.3) {
      // Flat Round Scored Tablet
      mesh = new THREE.Group();
      const halfGeo = new THREE.CylinderGeometry(3, 3, 1.15, 48, 2, false, 0, Math.PI);
      const half1 = new THREE.Mesh(halfGeo, randMat);
      const half2 = new THREE.Mesh(halfGeo, randMat);
      half2.rotation.y = Math.PI;
      half1.position.z = 0.15; // The score gap
      half2.position.z = -0.15;
      const score = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 1.24, 5.6),
        new THREE.MeshPhysicalMaterial({ color: 0xe6e3d8, roughness: 0.62 })
      );
      score.position.y = 0.05;
      mesh.add(half1, half2, score);
      mesh.children.forEach(c => { c.castShadow = true; c.receiveShadow = true; });
    } else if (rand < 0.6) {
      // Oblong Scored Tablet
      mesh = new THREE.Group();
      const halfGeo = new THREE.SphereGeometry(2.5, 48, 20, 0, Math.PI);
      const half1 = new THREE.Mesh(halfGeo, randMat);
      const half2 = new THREE.Mesh(halfGeo, randMat);
      half2.rotation.y = Math.PI;
      half1.position.z = 0.15; // The score gap
      half2.position.z = -0.15;
      const score = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 1.4, 4.5),
        new THREE.MeshPhysicalMaterial({ color: 0xe8e4dc, roughness: 0.66 })
      );
      score.position.y = 0.4;
      mesh.add(half1, half2, score);
      mesh.scale.set(1.8, 0.6, 1);
      mesh.children.forEach(c => { c.castShadow = true; c.receiveShadow = true; });
    } else if (rand < 0.9) {
      // Classic Two-Tone Capsule
      mesh = new THREE.Group();
      
      const capsuleParams = { roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.1 };
      const glossyTop = randMat.clone();
      const glossyBot = randMat2.clone();
      glossyTop.roughness = capsuleParams.roughness;
      glossyTop.clearcoat = capsuleParams.clearcoat;
      glossyTop.clearcoatRoughness = capsuleParams.clearcoatRoughness;
      glossyBot.roughness = capsuleParams.roughness;
      glossyBot.clearcoat = capsuleParams.clearcoat;
      glossyBot.clearcoatRoughness = capsuleParams.clearcoatRoughness;
      const topGeo = new THREE.CylinderGeometry(2, 2, 4, 48);
      topGeo.translate(0, 2, 0);
      const topMesh = new THREE.Mesh(topGeo, glossyTop);
      const topCap = new THREE.Mesh(new THREE.SphereGeometry(2, 48, 18, 0, Math.PI*2, 0, Math.PI/2), glossyTop);
      topCap.position.y = 4;
      
      const botGeo = new THREE.CylinderGeometry(2, 2, 4, 48);
      botGeo.translate(0, -2, 0);
      const botMesh = new THREE.Mesh(botGeo, glossyBot);
      const botCap = new THREE.Mesh(new THREE.SphereGeometry(2, 48, 18, 0, Math.PI*2, Math.PI/2, Math.PI/2), glossyBot);
      botCap.position.y = -4;
      const seam = new THREE.Mesh(
        new THREE.TorusGeometry(2.05, 0.08, 8, 48),
        new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.35, clearcoat: 0.6 })
      );

      mesh.add(topMesh, topCap, botMesh, botCap, seam);
      mesh.rotation.z = Math.PI / 2; // Lie flat
      
      // Allow children to cast shadows
      mesh.children.forEach(c => { c.castShadow = true; c.receiveShadow = true; });
    } else {
      // Small Spherical Pill
      const geo = new THREE.SphereGeometry(2, 48, 20);
      mesh = new THREE.Mesh(geo, randMat);
      mesh.scale.set(1, 0.6, 1);
    }

    if (mesh.type === "Mesh") {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }

    // Random placement on the XZ plane (floor)
    mesh.position.x = (Math.random() - 0.5) * 200;
    mesh.position.y = 0; // Flat on floor
    mesh.position.z = (Math.random() - 0.5) * 100;

    // Random Y-axis rotation (spin on floor)
    mesh.rotation.y = Math.random() * Math.PI;

    mesh.userData = {
      baseX: mesh.position.x,
      baseZ: mesh.position.z,
      velocity: new THREE.Vector3(),
      phase: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.006
    };

    scene.add(mesh);
    objects.push(mesh);
  }

  // Add the Large White Bottle spilling them
  bottleGroup = new THREE.Group();
  const bottleMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8faf8,
    roughness: 0.24,
    metalness: 0.0,
    clearcoat: 0.62,
    clearcoatRoughness: 0.22
  });
  const labelMat = new THREE.MeshBasicMaterial({
    map: createBottleLabelTexture(),
    transparent: true,
    side: THREE.DoubleSide
  });
  const ribbedMat = new THREE.MeshPhysicalMaterial({ color: 0xf7f8f6, roughness: 0.48, clearcoat: 0.35, flatShading: true });
  
  // Body
  const bGeo = new THREE.CylinderGeometry(10.5, 10.5, 30, 80);
  const bMesh = new THREE.Mesh(bGeo, bottleMat);
  bMesh.castShadow = true;
  bMesh.receiveShadow = true;
  bMesh.rotation.z = Math.PI / 2; // Lie down
  bMesh.position.set(0, 10, 0);

  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(10.15, 0.38, 14, 80), bottleMat);
  baseRing.position.set(15.15, 10, 0);
  baseRing.rotation.y = Math.PI / 2;
  baseRing.castShadow = true;
  baseRing.receiveShadow = true;

  const baseDisk = new THREE.Mesh(
    new THREE.CircleGeometry(9.65, 80),
    new THREE.MeshPhysicalMaterial({ color: 0xf1f2ee, roughness: 0.32, clearcoat: 0.45 })
  );
  baseDisk.position.set(15.3, 10, 0);
  baseDisk.rotation.y = Math.PI / 2;
  baseDisk.receiveShadow = true;

  const shoulderGeo = new THREE.SphereGeometry(10.5, 80, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const shoulder = new THREE.Mesh(shoulderGeo, bottleMat);
  shoulder.castShadow = true;
  shoulder.receiveShadow = true;
  shoulder.rotation.z = -Math.PI / 2;
  shoulder.scale.set(1, 0.28, 1);
  shoulder.position.set(-15.1, 10, 0);
  
  // Neck
  const nGeo = new THREE.CylinderGeometry(7.3, 7.3, 5.8, 72);
  const nMesh = new THREE.Mesh(nGeo, bottleMat);
  nMesh.castShadow = true;
  nMesh.receiveShadow = true;
  nMesh.rotation.z = Math.PI / 2;
  nMesh.position.set(-17, 10, 0);
  
  // Lip
  const lipGeo = new THREE.TorusGeometry(7.4, 0.72, 18, 72);
  const lipMesh = new THREE.Mesh(lipGeo, bottleMat);
  lipMesh.castShadow = true;
  lipMesh.receiveShadow = true;
  lipMesh.rotation.y = Math.PI / 2;
  lipMesh.position.set(-20.2, 10, 0);

  const openingMat = new THREE.MeshPhysicalMaterial({ color: 0xd8d8d2, roughness: 0.62, metalness: 0.0 });
  const opening = new THREE.Mesh(new THREE.CircleGeometry(6.45, 72), openingMat);
  opening.position.set(-20.35, 10, 0);
  opening.rotation.y = Math.PI / 2;
  opening.receiveShadow = true;

  const threadMat = new THREE.MeshPhysicalMaterial({ color: 0xf3f3ef, roughness: 0.38, clearcoat: 0.45 });
  const thread1 = new THREE.Mesh(new THREE.TorusGeometry(7.55, 0.16, 10, 72), threadMat);
  const thread2 = new THREE.Mesh(new THREE.TorusGeometry(7.15, 0.14, 10, 72), threadMat);
  thread1.position.set(-18.25, 10, 0);
  thread2.position.set(-19.2, 10, 0);
  thread1.rotation.y = Math.PI / 2;
  thread2.rotation.y = Math.PI / 2;
  thread1.castShadow = thread2.castShadow = true;

  const labelGeo = new THREE.CylinderGeometry(10.65, 10.65, 12.5, 80, 1, true, -1.2, 2.4);
  const label = new THREE.Mesh(labelGeo, labelMat);
  label.position.set(4, 10, 0);
  label.rotation.z = Math.PI / 2;

  // Cap (lying nearby, ribbed)
  const capGroup = new THREE.Group();
  const cGeo = new THREE.CylinderGeometry(8.8, 8.8, 7, 56);
  const cMesh = new THREE.Mesh(cGeo, ribbedMat);
  cMesh.castShadow = true;
  cMesh.receiveShadow = true;
  capGroup.add(cMesh);

  const capTop = new THREE.Mesh(
    new THREE.CylinderGeometry(8.4, 8.4, 0.35, 56),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.32, clearcoat: 0.5 })
  );
  capTop.position.y = 3.68;
  capTop.castShadow = true;
  capTop.receiveShadow = true;
  capGroup.add(capTop);

  const capInner = new THREE.Mesh(
    new THREE.CylinderGeometry(5.8, 5.8, 0.3, 48),
    new THREE.MeshPhysicalMaterial({ color: 0xdedfd9, roughness: 0.7 })
  );
  capInner.position.y = -3.68;
  capInner.receiveShadow = true;
  capGroup.add(capInner);

  for (let i = 0; i < 36; i++) {
    const ridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 7.35, 0.82),
      ribbedMat
    );
    const angle = (i / 36) * Math.PI * 2;
    ridge.position.set(Math.cos(angle) * 8.92, 0, Math.sin(angle) * 8.92);
    ridge.rotation.y = -angle;
    ridge.castShadow = true;
    ridge.receiveShadow = true;
    capGroup.add(ridge);
  }
  capGroup.position.set(-25, 7.8, 24);
  capGroup.rotation.set(Math.PI / 2, 0.18, -0.38);

  bottleGroup.add(bMesh, baseRing, baseDisk, shoulder, nMesh, lipMesh, opening, thread1, thread2, label, capGroup);
  bottleGroup.position.set(50, 0, -25);
  bottleGroup.rotation.y = -0.4;
  bottleGroup.scale.setScalar(1);
  scene.add(bottleGroup);

  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 });
  for (let i = 0; i < 10; i++) {
    const glint = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.22), glintMat);
    glint.position.set((Math.random() - 0.5) * 130, 2.4, (Math.random() - 0.5) * 80);
    glint.rotation.x = -Math.PI / 2;
    glint.rotation.z = Math.random() * Math.PI;
    scene.add(glint);
  }

  document.addEventListener('mousemove', onDocumentMouseMove, false);
  window.addEventListener('resize', onWindowResize, false);

  animateThreeJS();
}

function onDocumentMouseMove(event) {
  const normX = (event.clientX / window.innerWidth) * 2 - 1;
  const normY = -(event.clientY / window.innerHeight) * 2 + 1;
  
  mouseVelocity.x = normX - lastMouse.x;
  mouseVelocity.y = normY - lastMouse.y;
  
  mouse.x = normX;
  mouse.y = normY;
  
  lastMouse.x = normX;
  lastMouse.y = normY;
}

function onWindowResize() {
  windowHalfX = window.innerWidth / 2;
  windowHalfY = window.innerHeight / 2;
  // Keep orthographic/perspective scale correct
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animateThreeJS() {
  requestAnimationFrame(animateThreeJS);
  const time = performance.now() * 0.001;

  // Parallax effect: Frame moves slightly and smoothly with cursor
  const targetCamX = mouse.x * 12; // "Stiff, not much"
  const targetCamZ = -mouse.y * 12;
  
  camera.position.x += (targetCamX - camera.position.x) * 0.06;
  camera.position.z += (targetCamZ - camera.position.z) * 0.06;
  // Look straight down at the new X/Z position to pan, or at origin to slightly orbit
  camera.lookAt(camera.position.x, 0, camera.position.z);

  // Cast ray straight down from camera to intersect floor plane
  raycaster.setFromCamera(mouse, camera);
  const mousePoint = new THREE.Vector3();
  raycaster.ray.intersectPlane(floorPlane, mousePoint);

  if (bottleGroup) {
    bottleGroup.rotation.y = -0.4;
    bottleGroup.rotation.z = 0;
  }

  if (mousePoint) {
    objects.forEach(obj => {
      const data = obj.userData;
      
      // Calculate 2D distance on XZ plane
      const dist = Math.sqrt(
        Math.pow(obj.position.x - mousePoint.x, 2) + 
        Math.pow(obj.position.z - mousePoint.z, 2)
      );
      
      const influenceRadius = 40;
      
      if (dist < influenceRadius) {
        // Smooth drag force following mouse velocity
        const falloff = 1 - (dist / influenceRadius);
        // Map mouse Y (screen vertical) to Z (depth on floor)
        const dragForce = new THREE.Vector3(mouseVelocity.x * 60, 0, -mouseVelocity.y * 60);
        
        data.velocity.add(dragForce.multiplyScalar(falloff * 0.1));
        
        // Spin gently as they drag
        obj.rotation.y += (mouseVelocity.x + mouseVelocity.y) * 0.05;
      }

      // Apply velocity restricted to XZ plane (sliding on floor)
      obj.position.add(data.velocity);
      data.velocity.multiplyScalar(0.85); // High friction

      // Very slow spring back to base position to maintain cluster
      data.baseX += (obj.position.x - data.baseX) * 0.005;
      data.baseZ += (obj.position.z - data.baseZ) * 0.005;
      
      // Gentle floating/breathing effect to look alive even while flat
      obj.position.y = Math.sin(time * 1.3 + data.phase) * 0.32;
      obj.rotation.y += data.spin;
    });
  }

  renderer.render(scene, camera);
}


// Utility: Simple Text Splitter (Lines)
function splitTextIntoLines(selector) {
  document.querySelectorAll(selector).forEach(el => {
    const text = el.innerHTML;
    if (text.includes('<br>')) {
      const lines = text.split('<br>');
      el.innerHTML = '';
      lines.forEach(line => {
        const wrapper = document.createElement('div');
        wrapper.style.overflow = 'hidden';
        wrapper.style.display = 'inline-block';
        wrapper.style.verticalAlign = 'top';
        const inner = document.createElement('span');
        inner.style.display = 'inline-block';
        inner.innerHTML = line;
        inner.classList.add('split-inner');
        wrapper.appendChild(inner);
        el.appendChild(wrapper);
        if (line !== lines[lines.length-1]) el.appendChild(document.createElement('br'));
      });
    } else {
      const wrapper = document.createElement('div');
      wrapper.style.overflow = 'hidden';
      wrapper.style.display = 'inline-block';
      const inner = document.createElement('span');
      inner.style.display = 'inline-block';
      inner.innerHTML = text;
      inner.classList.add('split-inner');
      wrapper.appendChild(inner);
      el.innerHTML = '';
      el.appendChild(wrapper);
    }
  });
}

// ══════════ ENGINE INIT ══════════
document.addEventListener("DOMContentLoaded", () => {
  
  initThreeJS();

  // 1. Lenis Smooth Scroll (Heavy & Cinematic)
  const lenis = new Lenis({
    duration: 1.8,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    direction: 'vertical',
    gestureDirection: 'vertical',
    smooth: true,
  });

  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => { lenis.raf(time * 1000); });
  gsap.ticker.lagSmoothing(0);

  gsap.to('.scroll-progress', {
    width: '100%',
    ease: 'none',
    scrollTrigger: {
      trigger: document.body,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true
    }
  });

  // ══════════ MAGNETIC CURSOR ══════════
  const dot = document.getElementById('cursor-dot');
  let mx = 0, my = 0;
  window.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; });
  (function cursorLoop() {
    if (dot) {
      const currentX = parseFloat(dot.style.left) || mx;
      const currentY = parseFloat(dot.style.top) || my;
      dot.style.left = currentX + (mx - currentX) * 0.2 + 'px';
      dot.style.top = currentY + (my - currentY) * 0.2 + 'px';
    }
    requestAnimationFrame(cursorLoop);
  })();

  document.querySelectorAll('a, button, .magnetic-btn').forEach(el => {
    el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
    el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
  });

  document.querySelectorAll('.leader-card').forEach(card => {
    card.addEventListener('pointermove', event => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      gsap.to(card, { rotationY: x * 7, rotationX: -y * 7, transformPerspective: 900, duration: 0.35, ease: 'power2.out' });
    });
    card.addEventListener('pointerleave', () => {
      gsap.to(card, { rotationY: 0, rotationX: 0, duration: 0.5, ease: 'power3.out' });
    });
  });

  // ══════════ PRELOADER ANIMATION ══════════
  const preloader = document.getElementById('preloader');
  const percentEl = document.querySelector('.preloader-percent');
  const tlLoad = gsap.timeline();

  // Motif spin & fade
  gsap.to('.p-inner', { rotation: 360, transformOrigin: 'center', repeat: -1, ease: 'none', duration: 4 });
  gsap.to('.p-outer', { rotation: -360, transformOrigin: 'center', repeat: -1, ease: 'none', duration: 8 });

  const counter = { val: 0 };

  tlLoad.to('.preloader-motif', { opacity: 1, scale: 1, duration: 1.2, ease: 'power3.out' })
        .to(['.preloader-logo', '.preloader-percent', '.preloader-bar-wrap'], { opacity: 1, y: 0, duration: 0.8, stagger: 0.1, ease: 'power2.out' }, "-=0.6")
        .to(counter, {
          val: 100,
          duration: 2.5,
          ease: 'power3.inOut',
          onUpdate: () => {
            if(percentEl) percentEl.innerText = Math.round(counter.val) + '%';
          }
        }, "-=0.8")
        .to('.preloader-bar', { width: '100%', duration: 2.5, ease: 'power3.inOut' }, "<")
        .to('.preloader-content', { opacity: 0, scale: 1.1, duration: 0.8, ease: 'power2.in' })
        .to('.preloader-bg', { opacity: 0, duration: 1.2, ease: 'power2.inOut' }, "-=0.4")
        .set(preloader, { display: 'none' })
        // Cinematic sequence: Reveal Intro Section AFTER preloader finishes
        .to('.hero-title .stagger-line span', { y: '0%', opacity: 1, duration: 1.5, stagger: 0.15, ease: 'power4.out' }, "-=0.4")
        .to('.hero-bottom', { opacity: 1, y: 0, duration: 1.5, ease: 'power3.out' }, "-=1.0")
        .to('.pill-header', { opacity: 1, y: 0, duration: 1.5, ease: 'power4.out' }, "-=1.2");

  // ══════════ FULLSCREEN MENU ══════════
  const menuOverlay = document.querySelector('.menu-overlay');
  const menuLinks = document.querySelectorAll('.menu-links .stagger-line a');
  
  const tlMenu = gsap.timeline({ paused: true });
  tlMenu.eventCallback('onStart', () => {
    document.body.classList.add('nav-open');
    if (lenis && typeof lenis.stop === 'function') lenis.stop();
  });
  tlMenu.eventCallback('onReverseComplete', () => {
    document.body.classList.remove('nav-open');
    if (lenis && typeof lenis.start === 'function') lenis.start();
  });
  tlMenu.to(menuOverlay, { y: '0%', duration: 0.72, ease: 'power4.inOut', pointerEvents: 'auto' })
        .fromTo(menuLinks, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.62, stagger: 0.065, ease: 'power4.out' }, "-=0.34");

  document.querySelector('.menu-btn').addEventListener('click', () => {
    tlMenu.play();
  });
  
  document.querySelector('.menu-close').addEventListener('click', () => {
    tlMenu.reverse();
  });

  menuLinks.forEach(link => {
    link.addEventListener('click', () => {
      tlMenu.reverse();
    });
  });

  // ══════════ SCROLL ANIMATIONS ══════════
  splitTextIntoLines('.split-lines');

  // 1. Dynamic Background Color Transitions (Syncs ThreeJS and CSS)
  document.querySelectorAll('[data-bgcolor]').forEach(section => {
    ScrollTrigger.create({
      trigger: section,
      start: "top 50%",
      end: "bottom 50%",
      onEnter: () => updateBgColor(section.dataset.bgcolor),
      onEnterBack: () => updateBgColor(section.dataset.bgcolor),
    });
  });

  // Fade out WebGL Canvas after About section
  gsap.to('#webgl-canvas', {
    opacity: 0,
    ease: "power2.inOut",
    scrollTrigger: {
      trigger: ".about-section",
      start: "bottom center",
      end: "bottom top",
      scrub: true
    }
  });

  function updateBgColor(theme) {
    if (!scene) return;
    
    let targetColor;
    if (theme === 'teal') {
      targetColor = COLORS.teal;
    } else if (theme === 'navy') {
      targetColor = COLORS.navy;
    } else {
      targetColor = COLORS.light;
    }
    
    document.body.classList.remove('bg-teal', 'bg-navy', 'bg-light');
    document.body.classList.add(`bg-${theme}`);
    gsap.to(scene.background, { r: targetColor.r, g: targetColor.g, b: targetColor.b, duration: 0.8 });
    if (scene.fog) {
      gsap.to(scene.fog.color, { r: targetColor.r, g: targetColor.g, b: targetColor.b, duration: 0.8 });
    }
  }

  // 2. Standard Stagger Line Reveals
  document.querySelectorAll('.stagger-line span').forEach(span => {
    if (span.closest('.hero-title')) return;
    gsap.to(span, { y: '0%', opacity: 1, duration: 1.5, ease: "power4.out", scrollTrigger: { trigger: span.closest('.section-title, .footer-headline'), start: "top 85%" } });
  });

  // 3. Standard Fade Ups
  gsap.set('.fade-up:not(.pill-header):not(.hero-bottom):not(.leader-card)', { opacity: 0, y: 40 });
  document.querySelectorAll('.fade-up:not(.pill-header):not(.hero-bottom):not(.leader-card)').forEach(el => {
    gsap.to(el, { opacity: 1, y: 0, duration: 1.5, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 85%" } });
  });

  // Leadership Grid Staggered Reveal
  gsap.set('.leader-card', { opacity: 0, y: 40 });
  gsap.to('.leader-card', {
    opacity: 1, 
    y: 0, 
    duration: 1.2, 
    stagger: 0.15, 
    ease: "power3.out", 
    scrollTrigger: { trigger: ".leadership-grid", start: "top 80%" }
  });

  // 4. Image Parallax & Clip-Path Reveals
  document.querySelectorAll('.image-reveal').forEach(mask => {
    gsap.to(mask, { clipPath: "inset(0% 0 0 0)", duration: 2, ease: "power4.inOut", scrollTrigger: { trigger: mask, start: "top 80%" } });
  });

  document.querySelectorAll('.parallax-img').forEach(img => {
    gsap.to(img, { y: '15%', ease: "none", scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
  });

  // 5. Timeline Line Fill
  gsap.fromTo('.timeline-line', 
    { height: 0 }, 
    { height: '100%', ease: "none", scrollTrigger: { trigger: ".timeline-container", start: "top center", end: "bottom center", scrub: true } }
  );

  // ══════════ THE PINNED NARRATIVE SEQUENCE ══════════
  const pinnedSection = document.getElementById('pinned-sequence');
  if (pinnedSection) {
    const words = document.querySelectorAll('.cycle-word');
    const svgInner = document.querySelector('.motif-inner');
    const svgOuter = document.querySelector('.motif-outer');
    
    const tlPin = gsap.timeline({
      scrollTrigger: {
        trigger: ".pinned-sequence",
        start: "top top",
        end: "+=320%",
        pin: ".pinned-container",
        scrub: true,
      }
    });

    const wordDuration = 1.5;
    const totalDur = words.length * wordDuration;

    tlPin.to(svgInner, { rotation: 540, transformOrigin: "center", ease: "none", duration: totalDur }, 0);
    tlPin.to(svgOuter, { rotation: -720, transformOrigin: "center", ease: "none", duration: totalDur }, 0);
    
    words.forEach((word, i) => {
      const startTime = i * wordDuration;
      
      tlPin.fromTo(word, 
        { opacity: 0, y: 50, scale: 0.8, filter: "blur(15px)" },
        { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 0.8, ease: "power3.out" }, 
        startTime
      );
      
      if (i < words.length - 1) {
        tlPin.to(word, { opacity: 0, y: -50, scale: 1.2, filter: "blur(15px)", duration: 0.8, ease: "power2.in" }, startTime + 1.05);
      }
    });
  }

});
