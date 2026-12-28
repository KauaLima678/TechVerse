(() => {
  const canvas = document.querySelector(".hero__canvas");
  const hero = document.querySelector(".hero");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const scene = { intro: 1, scroll: 0 };
  window.heroScene = scene;

  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance"
  });

  if (!gl) {
    canvas.remove();
    return;
  }

  const vertexSource = `#version 300 es
  void main() {
    vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  }`;

  const fragmentSource = `#version 300 es
  precision highp float;

  uniform vec2 uRes;
  uniform vec2 uMouse;
  uniform float uTime;
  uniform float uIntro;
  uniform float uScroll;
  out vec4 outColor;

  const float TAU = 6.2831853;
  const vec3 BG = vec3(0.043, 0.043, 0.059);
  const vec3 VIOLET = vec3(0.486, 0.361, 1.0);
  const vec3 CYAN = vec3(0.0, 0.831, 1.0);

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amp * noise(p);
      p = mat2(1.6, 1.2, -1.2, 1.6) * p;
      amp *= 0.5;
    }
    return value;
  }

  float stars(vec2 uv, float scale, float density) {
    vec2 g = uv * scale;
    vec2 id = floor(g);
    float seed = hash(id);
    if (seed > density) return 0.0;
    vec2 offset = 0.2 + 0.6 * vec2(hash(id + 17.0), hash(id + 43.0));
    float dist = length(fract(g) - offset);
    float twinkle = 0.6 + 0.4 * sin(uTime * (0.4 + hash(id + 7.0)) + seed * 900.0);
    return smoothstep(0.075, 0.0, dist) * twinkle * (0.3 + 0.7 * hash(id + 91.0));
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    float aspect = uRes.x / uRes.y;
    float wide = smoothstep(0.8, 1.5, aspect);
    float reveal = uIntro;

    float radius = mix(0.27, 0.36, wide) * mix(0.88, 1.0, reveal);
    vec2 center = mix(vec2(aspect * 0.28, -0.3), vec2(aspect * 0.5 - 0.42, 0.0), wide);
    center += uMouse * 0.018;
    center.y += uScroll * 0.22 - (1.0 - reveal) * 0.12;

    vec2 p = (uv - center) / radius;
    float d = length(p);
    float px = 1.0 / (uRes.y * radius);
    float body = 1.0 - smoothstep(1.0 - 1.5 * px, 1.0 + 0.5 * px, d);

    vec3 light = normalize(vec3(-0.62, 0.62, 0.12));
    float facing = dot(p / max(d, 0.001), normalize(light.xy));
    float lit = smoothstep(-0.55, 1.0, facing);

    vec3 col = BG;

    float cloud = fbm(uv * 2.2 + vec2(uTime * 0.012, -uTime * 0.008));
    col += VIOLET * cloud * cloud * exp(-d * 0.75) * 0.5;
    col += CYAN * smoothstep(0.45, 0.85, cloud) * exp(-d * 1.1) * 0.12;

    vec2 drift = uv - uMouse * 0.006;
    float starField = stars(drift, 26.0, 0.16) + stars(drift + 9.0, 46.0, 0.12) * 0.6;
    col += vec3(0.8, 0.86, 1.0) * starField * (1.0 - body) * 0.75;

    float halo = max(d - 1.0, 0.0);
    vec3 rimColor = mix(VIOLET, mix(CYAN, vec3(1.0), 0.25), smoothstep(0.55, 1.0, facing));
    col += rimColor * lit * (exp(-halo * 15.0) * 0.75 + exp(-halo * 4.0) * 0.24) * (1.0 - body);

    float z = sqrt(max(1.0 - d * d, 0.0));
    if (body > 0.0) {
      vec3 n = vec3(p, z);
      float lat = n.y * 0.95 + n.x * 0.31;
      float lon = atan(n.x * 0.95 - n.y * 0.31, n.z + 0.001);
      vec2 flow = vec2(lon * 0.9 + uTime * 0.025, lat * 4.5);
      float bands = fbm(flow + fbm(flow * 0.8) * 1.3);
      float diffuse = max(dot(n, light), 0.0);
      float fresnel = pow(1.0 - z, 2.6);
      vec3 surface = vec3(0.018, 0.018, 0.032);
      surface += mix(VIOLET * 0.45, CYAN * 0.6, bands) * bands * pow(diffuse, 1.5) * 1.1;
      surface += rimColor * fresnel * lit * 1.35;
      col = mix(col, surface, body);
    }

    vec3 normal = normalize(vec3(-0.24 + uMouse.x * 0.03, 0.92, 0.27 - uMouse.y * 0.03));
    float planeZ = -dot(normal.xy, p) / normal.z;
    vec3 q = vec3(p, planeZ);
    float r = length(q);
    float fw = max(fwidth(r), 0.0001);
    vec3 axisU = normalize(cross(vec3(0.0, 0.0, 1.0), normal));
    vec3 axisV = cross(normal, axisU);
    float theta = atan(dot(q, axisV), dot(q, axisU));
    float visible = planeZ < z ? 1.0 - body : 1.0;

    float legible = mix(0.5, smoothstep(-0.42, 0.12, uv.x / aspect), wide);
    vec3 rings = vec3(0.0);

    float disc = smoothstep(1.3, 1.6, r) * smoothstep(2.75, 1.8, r);
    rings += mix(VIOLET, CYAN, noise(vec2(r * 5.0, 2.0))) * disc * (0.25 + 0.75 * noise(vec2(r * 34.0, 7.0))) * 0.13 * visible;

    for (int i = 0; i < 4; i++) {
      float k = float(i);
      float ringRadius = 1.42 + k * 0.33 + k * k * 0.035;
      float line = 1.0 - smoothstep(0.4, 1.6, abs(r - ringRadius) / fw);
      float head = uTime * (0.34 - k * 0.055) + k * 2.1 + reveal * 1.6;
      float behind = mod(head - theta, TAU);
      float trail = exp(-behind * 1.5);
      vec3 tint = mix(CYAN, VIOLET, k / 3.0);
      rings += tint * line * (0.13 + trail * 0.95) * visible;

      vec3 satellite = ringRadius * (cos(head) * axisU + sin(head) * axisV);
      float hidden = satellite.z < 0.0 ? 1.0 - body : 1.0;
      float dist = length(p - satellite.xy);
      float glow = exp(-dist * 75.0) * 1.7 + exp(-dist * 17.0) * 0.32;
      rings += mix(tint, vec3(1.0), 0.55) * glow * hidden;
    }

    col += rings * legible * reveal;

    float shade = mix(0.62, mix(0.35, 1.0, smoothstep(-0.5, 0.05, uv.x / aspect)), wide);
    col = mix(BG, col, shade * smoothstep(-0.5, -0.24, uv.y) * reveal);
    col = col / (1.0 + max(col - 0.7, 0.0) * 0.6);
    col += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;
    outColor = vec4(col, 1.0);
  }`;

  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };

  const program = gl.createProgram();
  const shaders = [compile(gl.VERTEX_SHADER, vertexSource), compile(gl.FRAGMENT_SHADER, fragmentSource)];
  shaders.forEach((shader) => gl.attachShader(program, shader));
  gl.linkProgram(program);

  const parallelCompile = gl.getExtension("KHR_parallel_shader_compile");
  let uniforms = {};

  const MIN_QUALITY = 0.55;
  const SLOW_FRAME = 24;
  const mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let quality = 1;
  let time = 8;
  let last = 0;
  let frame = 0;
  let samples = 0;
  let elapsed = 0;
  let onScreen = true;
  let ready = false;

  const draw = () => {
    if (!ready) return;
    gl.uniform2f(uniforms.uRes, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uMouse, mouse.x, mouse.y);
    gl.uniform1f(uniforms.uTime, time);
    gl.uniform1f(uniforms.uIntro, scene.intro);
    gl.uniform1f(uniforms.uScroll, scene.scroll);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5) * quality;
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    draw();
  };

  const adaptQuality = (delta) => {
    elapsed += delta;
    samples += 1;
    if (samples < 60) return;
    if (elapsed / samples > SLOW_FRAME && quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, quality * 0.8);
      resize();
    }
    samples = 0;
    elapsed = 0;
  };

  const tick = (now) => {
    const delta = last ? Math.min(now - last, 100) : 16;
    last = now;
    time += delta / 1000;
    const follow = 1 - Math.exp(-delta / 260);
    mouse.x += (mouse.targetX - mouse.x) * follow;
    mouse.y += (mouse.targetY - mouse.y) * follow;
    adaptQuality(delta);
    draw();
    frame = requestAnimationFrame(tick);
  };

  const update = () => {
    const shouldRun = ready && onScreen && !document.hidden && !reduceMotion.matches;
    if (shouldRun && !frame) {
      last = 0;
      frame = requestAnimationFrame(tick);
    } else if (!shouldRun && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    if (reduceMotion.matches) draw();
  };

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    update();
  }).observe(hero);
  document.addEventListener("visibilitychange", update);
  reduceMotion.addEventListener("change", update);

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    mouse.targetX = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.targetY = 1 - (event.clientY / window.innerHeight) * 2;
  }, { passive: true });

  canvas.addEventListener("webglcontextlost", () => {
    onScreen = false;
    update();
    canvas.remove();
  });

  const start = () => {
    if (gl.isContextLost()) return;

    if (parallelCompile && !gl.getProgramParameter(program, parallelCompile.COMPLETION_STATUS_KHR)) {
      setTimeout(start, 30);
      return;
    }

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(shaders.map((shader) => gl.getShaderInfoLog(shader)).join("\n"));
      canvas.remove();
      return;
    }

    gl.useProgram(program);
    gl.bindVertexArray(gl.createVertexArray());
    uniforms = Object.fromEntries(
      ["uRes", "uMouse", "uTime", "uIntro", "uScroll"].map((name) => [name, gl.getUniformLocation(program, name)])
    );
    ready = true;
    canvas.classList.add("is-ready");
    resize();
    update();
  };

  start();
})();
