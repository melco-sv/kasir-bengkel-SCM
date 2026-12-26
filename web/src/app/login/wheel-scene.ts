import * as THREE from "three";

/** idle = berputar pelan, busy = sedang memeriksa, go = berhasil masuk, brake = ditolak. */
export type WheelMood = "idle" | "busy" | "go" | "brake";

const GROUND = 0x0f1215;
const SPEED: Record<WheelMood, number> = { idle: 0.55, busy: 7, go: 13, brake: 0 };

const polar = (radius: number, degrees: number) => {
  const angle = THREE.MathUtils.degToRad(degrees);
  return new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
};

/** Studio kecil dengan beberapa panel lampu, supaya logam punya pantulan yang rapi. */
function studio(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x05070a);
  // Panel memudar ke satu sisi, supaya permukaan datar pun punya gradasi.
  const fade = document.createElement("canvas");
  fade.width = fade.height = 128;
  const context = fade.getContext("2d")!;
  const gradient = context.createLinearGradient(0, 128, 128, 0);
  gradient.addColorStop(0, "#fff");
  gradient.addColorStop(0.5, "#555");
  gradient.addColorStop(1, "#000");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(fade);
  const panel = (color: number, power: number, size: [number, number], position: [number, number, number]) => {
    const material = new THREE.MeshBasicMaterial({
      map,
      color: new THREE.Color(color).multiplyScalar(power),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size), material);
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel(0xffe2b0, 2.6, [5, 6], [-6, 0.6, 2.2]);
  panel(0xfff0d8, 14, [0.35, 7], [-4, 3, 5]);
  panel(0xffffff, 5, [7, 0.8], [0, 6, 2]);
  panel(0x8fb6ff, 5, [0.8, 6], [6, 1, -2]);
  panel(0xffd9a0, 2, [5, 0.5], [1, -3, 6]);
  const generator = new THREE.PMREMGenerator(renderer);
  const texture = generator.fromScene(room, 0.03).texture;
  generator.dispose();
  map.dispose();
  room.traverse((item) => {
    if (item instanceof THREE.Mesh) {
      item.geometry.dispose();
      item.material.dispose();
    }
  });
  return texture;
}

/** Alur ban: tapak miring kiri dan kanan, digambar sebagai peta tinggi. */
function treadTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 1024;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, 256, 1024);
  context.strokeStyle = "#000";
  context.lineCap = "round";
  const groove = (width: number, points: number[]) => {
    // Digambar tiga kali supaya sambungan tekstur tidak terlihat.
    for (const shift of [-256, 0, 256]) {
      context.lineWidth = width;
      context.beginPath();
      context.moveTo(points[0] + shift, points[1]);
      context.quadraticCurveTo(points[2] + shift, points[3], points[4] + shift, points[5]);
      context.stroke();
    }
  };
  groove(20, [40, 505, 120, 420, 210, 330]);
  groove(20, [168, 519, 248, 604, 338, 694]);
  groove(12, [150, 420, 200, 360, 240, 300]);
  groove(12, [278, 604, 328, 664, 368, 724]);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(16, 1);
  texture.anisotropy = 8;
  return texture;
}

/** Tulisan timbul di dinding ban. */
function sidewallTexture() {
  const size = 2048;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.translate(size / 2, size / 2);
  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.textBaseline = "middle";
  const write = (text: string, center: number, font: string, step: number) => {
    context.font = font;
    [...text].forEach((letter, index) => {
      context.save();
      context.rotate(center + (index - (text.length - 1) / 2) * step);
      context.translate(0, -size * 0.468);
      context.fillText(letter, 0, 0);
      context.restore();
    });
  };
  const family = getComputedStyle(document.body).fontFamily;
  for (const side of [0, Math.PI]) {
    write("SINAR CAHAYA", side, `800 96px ${family}`, 0.083);
    write("MOTOR", side + Math.PI / 2, `500 60px ${family}`, 0.062);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function build() {
  const metal = (color: number, roughness: number, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
    new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 1, ...extra });
  const bronze = metal(0xa87434, 0.3, { clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const machined = metal(0xd9dde2, 0.2);
  const black = metal(0x1c2024, 0.42, { clearcoat: 0.4 });
  const nickel = metal(0x8d949c, 0.28);
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.74, bumpMap: treadTexture(), bumpScale: 6 });

  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D) => {
    const item = new THREE.Mesh(geometry, material);
    item.castShadow = item.receiveShadow = true;
    parent.add(item);
    return item;
  };
  /** Bentuk putar dengan sumbu roda di arah z. */
  const lathe = (points: [number, number][], segments = 128) =>
    new THREE.LatheGeometry(
      points.map(([radius, z]) => new THREE.Vector2(radius, z)),
      segments,
    ).rotateX(Math.PI / 2);
  const cylinder = (radius: number, length: number, segments = 32) =>
    new THREE.CylinderGeometry(radius, radius, length, segments).rotateX(Math.PI / 2);

  const rig = new THREE.Group();
  const wheel = new THREE.Group();
  rig.add(wheel);

  // Ban
  const tyre: [number, number][] = Array.from({ length: 41 }, (_, index) => {
    const angle = THREE.MathUtils.degToRad(-116 + (232 / 40) * index);
    return [0.8 + 0.2 * Math.cos(angle), 0.19 * Math.sin(angle)];
  });
  mesh(lathe(tyre, 160), rubber, wheel);
  const lettering = new THREE.MeshStandardMaterial({
    map: sidewallTexture(),
    color: 0x8e9195,
    transparent: true,
    roughness: 0.6,
    depthWrite: false,
  });
  const ring = mesh(new THREE.RingGeometry(0.735, 0.86, 128), lettering, wheel);
  ring.castShadow = false;
  ring.position.z = 0.193;

  // Pelek: bibir mengilap di tepi, badan perunggu di dalam
  mesh(lathe([[0.715, 0.172], [0.735, 0.165], [0.735, 0.15], [0.7, 0.142]]), machined, wheel);
  mesh(lathe([[0.7, -0.142], [0.735, -0.15], [0.735, -0.165], [0.715, -0.172]]), machined, wheel);
  mesh(
    lathe([[0.7, 0.145], [0.672, 0.12], [0.655, 0.05], [0.64, 0], [0.655, -0.05], [0.672, -0.12], [0.7, -0.145]]),
    metal(0xb07a35, 0.34, { side: THREE.DoubleSide }),
    wheel,
  );

  // Palang bercabang, lima pasang
  const spoke = new THREE.Shape();
  const [lowOuter, lowInner, highInner, highOuter] = [-16.5, -12.5, 12.5, 16.5].map((angle) => polar(0.672, angle));
  spoke.moveTo(0.11, -0.05);
  spoke.quadraticCurveTo(0.4, -0.042, lowOuter.x, lowOuter.y);
  spoke.lineTo(lowInner.x, lowInner.y);
  spoke.quadraticCurveTo(0.46, -0.03, 0.4, 0);
  spoke.quadraticCurveTo(0.46, 0.03, highInner.x, highInner.y);
  spoke.lineTo(highOuter.x, highOuter.y);
  spoke.quadraticCurveTo(0.4, 0.042, 0.11, 0.05);
  spoke.closePath();
  const spokeGeometry = new THREE.ExtrudeGeometry(spoke, {
    depth: 0.045,
    bevelThickness: 0.022,
    bevelSize: 0.012,
    bevelSegments: 5,
    curveSegments: 24,
  }).translate(0, 0, -0.022);
  machine(spokeGeometry, (angle, radius) => [angle * 1.1, (radius - 0.4) * 0.7]);
  for (let index = 0; index < 5; index++) mesh(spokeGeometry, bronze, wheel).rotation.z = (index * Math.PI * 2) / 5 + 0.3;

  // Tromol dan as
  mesh(lathe([[0, 0.15], [0.085, 0.15], [0.1, 0.13], [0.13, 0.06], [0.145, 0], [0.13, -0.06], [0.1, -0.15], [0, -0.15]], 64), bronze, wheel);
  mesh(cylinder(0.075, 0.42), machined, wheel);

  // Cakram bergelombang dengan lubang bor
  const disc = new THREE.Shape(
    Array.from({ length: 240 }, (_, index) => polar(0.455 + 0.011 * Math.cos((index / 240) * Math.PI * 24), index * 1.5)),
  );
  disc.holes.push(new THREE.Path().absarc(0, 0, 0.33, 0, Math.PI * 2, true));
  for (let index = 0; index < 60; index++) {
    const center = polar([0.36, 0.392, 0.424][index % 3], index * 6);
    disc.holes.push(new THREE.Path().absarc(center.x, center.y, 0.0095, 0, Math.PI * 2, true));
  }
  const discSteel = metal(0xa9afb6, 0.36, { emissive: 0xff2200, emissiveIntensity: 0 });
  mesh(
    machine(
      new THREE.ExtrudeGeometry(disc, { depth: 0.012, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 10 }),
      (angle) => [0.42 * Math.sin(angle * 4), 0],
    ),
    discSteel,
    wheel,
  ).position.z = 0.128;
  const armGeometry = new THREE.ExtrudeGeometry(
    new THREE.Shape([
      new THREE.Vector2(0.08, -0.032),
      new THREE.Vector2(0.345, -0.015),
      new THREE.Vector2(0.345, 0.015),
      new THREE.Vector2(0.08, 0.032),
    ]),
    { depth: 0.012, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 },
  );
  const rivet = cylinder(0.017, 0.034, 20);
  for (let index = 0; index < 8; index++) {
    const angle = (index * Math.PI) / 4;
    const arm = mesh(armGeometry, black, wheel);
    arm.rotation.z = angle;
    arm.position.z = 0.124;
    mesh(rivet, machined, wheel).position.set(Math.cos(angle) * 0.338, Math.sin(angle) * 0.338, 0.135);
  }

  // Garpu depan: tidak ikut berputar
  const rake = THREE.MathUtils.degToRad(-24);
  for (const side of [1, -1]) {
    const fork = new THREE.Group();
    fork.rotation.z = rake;
    fork.position.z = side * 0.275;
    rig.add(fork);
    const tube = (radius: number, from: number, to: number, material: THREE.Material) => {
      mesh(new THREE.CylinderGeometry(radius, radius, to - from, 48), material, fork).position.y = (from + to) / 2;
    };
    tube(0.043, 0.02, 1.4, machined);
    tube(0.056, 0.02, 0.34, black);
    tube(0.066, 1.12, 3.4, black);
    tube(0.071, 1.1, 1.17, bronze);
    mesh(new THREE.SphereGeometry(0.075, 32, 24), black, fork).scale.z = 0.8;
    mesh(cylinder(0.034, 0.16, 6), machined, fork);
  }

  // Kaliper menjepit cakram di belakang garpu
  const caliper = new THREE.Group();
  caliper.rotation.z = THREE.MathUtils.degToRad(36);
  rig.add(caliper);
  const body = new THREE.Shape();
  body.absarc(0, 0, 0.535, -0.36, 0.36, false);
  body.absarc(0, 0, 0.35, 0.32, -0.32, true);
  body.closePath();
  const half = new THREE.ExtrudeGeometry(body, { depth: 0.05, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 5, curveSegments: 24 });
  machine(half, (angle, radius) => [angle * 0.8, (radius - 0.44) * 2.4]);
  mesh(half, nickel, caliper).position.z = 0.17;
  mesh(half, nickel, caliper).position.z = 0.05;
  for (const angle of [-13, 0, 13]) {
    const place = polar(0.445, angle);
    mesh(cylinder(0.038, 0.02), black, caliper).position.set(place.x, place.y, 0.242);
    mesh(cylinder(0.018, 0.03, 6), machined, caliper).position.set(place.x, place.y, 0.246);
  }
  const bracket = mesh(new THREE.BoxGeometry(0.17, 0.05, 0.04), black, rig);
  bracket.position.set(0.27, 0.4, 0.22);
  bracket.rotation.z = rake;

  return { rig, wheel, discSteel };
}

/** Memiringkan arah permukaan datar sedikit, supaya kilaunya bergerak seperti logam bubut. */
function machine(geometry: THREE.BufferGeometry, tilt: (angle: number, radius: number) => [around: number, outward: number]) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const vector = new THREE.Vector3();
  for (let index = 0; index < position.count; index++) {
    if (Math.abs(normal.getZ(index)) < 0.9) continue;
    const x = position.getX(index);
    const y = position.getY(index);
    const radius = Math.hypot(x, y) || 1;
    const [around, outward] = tilt(Math.atan2(y, x), radius);
    vector
      .set((-y * around + x * outward) / radius, (x * around + y * outward) / radius, normal.getZ(index))
      .normalize();
    normal.setXYZ(index, vector.x, vector.y, vector.z);
  }
  return geometry;
}

export function createWheelScene(canvas: HTMLCanvasElement, onReady: () => void) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  let ratio = Math.min(window.devicePixelRatio, touch ? 1.5 : 2);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !touch;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(GROUND);
  scene.fog = new THREE.Fog(GROUND, 6, 11);
  scene.environment = studio(renderer);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 30);

  const { rig, wheel, discSteel } = build();
  const stage = new THREE.Group();
  stage.add(rig);
  scene.add(stage);

  // Pantulan di lantai basah: salinan terbalik di bawah lantai setengah tembus.
  const mirror = rig.clone();
  const mirrorWheel = mirror.children[0];
  mirror.traverse((item) => (item.castShadow = false));
  mirror.scale.y = -1;
  mirror.position.y = -2;
  stage.add(mirror);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 24),
    new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.5, transparent: true, opacity: 0.9, envMapIntensity: 0 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.001;
  floor.receiveShadow = true;
  scene.add(floor);

  const lamp = new THREE.SpotLight(0xffe8c8, 0, 0, 0.5, 0.75, 1.6);
  lamp.castShadow = !touch;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.015;
  lamp.shadow.camera.near = 2;
  lamp.shadow.camera.far = 12;
  lamp.target = stage;
  scene.add(lamp);
  const rim = new THREE.DirectionalLight(0x8fb6ff, 0.5);
  rim.position.set(4, 2, -3);
  scene.add(rim);

  let mood: WheelMood = "idle";
  let speed = SPEED.idle;
  let heat = 0;
  let light = still ? 1 : 0;
  let brakeTime = 0;
  let yaw = 0;
  let pitch = 0;
  const aim = { x: 0, y: 0 };
  let drag: { angle: number; time: number; id: number } | undefined;
  let frame = 0;
  let last = 0;
  let pace = 1 / 60;
  let frames = 0;
  let settled = false;
  let before: { pace: number; ratio: number } | undefined;

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const wide = camera.aspect > 1.05;
    // Layar tegak: roda di atas formulir. Layar lebar: roda besar di kanan.
    camera.position.set(0, wide ? 0.28 : -0.1, wide ? 5.6 : 7.4);
    camera.lookAt(0, wide ? 0.04 : -0.75, 0);
    camera.updateProjectionMatrix();
    const halfWidth = Math.tan(THREE.MathUtils.degToRad(13)) * camera.position.z * camera.aspect;
    stage.position.x = wide ? halfWidth * 0.42 : 0;
    lamp.position.set(stage.position.x - 4.2, 2.3, 4.2);
    if (still) draw(0);
  }

  function draw(delta: number) {
    if (mood === "brake" && (brakeTime += delta) > 1.5) mood = "idle";
    const target = SPEED[mood];
    if (!drag) {
      // Rem jauh lebih cepat daripada putaran yang mereda sendiri.
      const pull = mood === "brake" ? 7 : mood === "idle" ? 0.8 : 2.6;
      speed += (target - speed) * (1 - Math.exp(-pull * delta));
      if (!still) wheel.rotation.z += speed * delta;
    }
    heat += ((mood === "brake" ? 1 : 0) - heat) * (1 - Math.exp(-(mood === "brake" ? 9 : 1.1) * delta));
    light += ((mood === "go" ? 2.1 : 1) - light) * (1 - Math.exp(-3 * delta));
    discSteel.emissiveIntensity = heat * 0.95;
    lamp.intensity = 30 * light;
    scene.environmentIntensity = 0.95 * light;
    yaw += (aim.x * 0.1 - yaw) * (1 - Math.exp(-4 * delta));
    pitch += (aim.y * 0.05 - pitch) * (1 - Math.exp(-4 * delta));
    rig.rotation.set(pitch, -0.58 + yaw, 0);
    mirror.rotation.set(-pitch, -0.58 + yaw, 0);
    mirrorWheel.rotation.z = wheel.rotation.z;
    renderer.render(scene, camera);
  }

  function loop(now: number) {
    frame = requestAnimationFrame(loop);
    const delta = Math.min((now - last) / 1000, 0.05);
    last = now;
    // Perangkat lambat mendapat resolusi lebih rendah, bukan gerakan patah-patah.
    pace += (delta - pace) * 0.05;
    if (++frames === 60) {
      frames = 0;
      if (before && pace > before.pace * 0.85) {
        // Tidak menolong: batasnya layar atau browser, bukan resolusi. Kembalikan dan berhenti mencoba.
        ratio = before.ratio;
        before = undefined;
        settled = true;
        resize();
      } else if (!settled && pace > 0.024 && ratio > 0.75) {
        before = { pace, ratio };
        ratio = Math.max(0.75, ratio * 0.7);
        resize();
      } else {
        settled = true;
      }
    }
    draw(delta);
  }

  function run() {
    cancelAnimationFrame(frame);
    if (still || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }

  /** Sudut pointer terhadap poros roda di layar. */
  function angleAt(event: PointerEvent) {
    const center = stage.position.clone().project(camera);
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left - ((center.x + 1) / 2) * box.width;
    const y = event.clientY - box.top - ((1 - center.y) / 2) * box.height;
    return Math.atan2(-y, x);
  }

  function down(event: PointerEvent) {
    if (still) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { angle: angleAt(event), time: event.timeStamp, id: event.pointerId };
    speed = 0;
  }

  function move(event: PointerEvent) {
    aim.x = (event.clientX / window.innerWidth) * 2 - 1;
    aim.y = (event.clientY / window.innerHeight) * 2 - 1;
    if (!drag || drag.id !== event.pointerId) return;
    const angle = angleAt(event);
    let turn = angle - drag.angle;
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    wheel.rotation.z += turn;
    const seconds = Math.max((event.timeStamp - drag.time) / 1000, 0.004);
    // Kecepatan jari diteruskan ke roda saat dilepas.
    speed = THREE.MathUtils.clamp(speed * 0.6 + (turn / seconds) * 0.4, -16, 16);
    drag = { angle, time: event.timeStamp, id: event.pointerId };
  }

  function up(event: PointerEvent) {
    if (drag && event.timeStamp - drag.time > 90) speed = 0;
    drag = undefined;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  canvas.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  document.addEventListener("visibilitychange", run);
  resize();
  draw(0);
  onReady();
  run();

  return {
    setMood(next: WheelMood) {
      mood = next;
      brakeTime = 0;
      if (still) draw(0);
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      document.removeEventListener("visibilitychange", run);
      scene.traverse((item) => {
        if (!(item instanceof THREE.Mesh)) return;
        item.geometry.dispose();
        for (const value of Object.values(item.material)) if (value instanceof THREE.Texture) value.dispose();
        item.material.dispose();
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
