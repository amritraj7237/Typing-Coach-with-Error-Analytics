(() => {
  "use strict";

  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const mobile = window.matchMedia("(max-width: 760px)");
  const header = document.querySelector(".topbar");
  const menu = header.querySelector(".track-menu");
  const navigation = document.querySelector("#site-navigation");
  const indicator = document.querySelector(".track-transition");
  let routeAnimation;

  function setMenu(open) {
    header.toggleAttribute("data-menu-open", open);
    menu.setAttribute("aria-expanded", String(open));
  }

  menu.hidden = false;
  document.documentElement.classList.add("track-menu-ready");
  menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
  navigation.addEventListener("click", (event) => {
    if (!mobile.matches || !event.target.closest("a")) return;
    const focusWithin = navigation.contains(document.activeElement);
    setMenu(false);
    // A page heading or typing field can take focus after the route changes.
    if (focusWithin) menu.focus({ preventScroll: true });
  });
  mobile.addEventListener("change", () => setMenu(false));
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || menu.getAttribute("aria-expanded") !== "true") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    setMenu(false);
    menu.focus({ preventScroll: true });
  });

  function reveal(view) {
    if (!motion.matches || !indicator.animate) return;
    routeAnimation?.cancel();
    routeAnimation = indicator.animate([
      { transform: "scaleX(.05)", opacity: 0 },
      { transform: "scaleX(.45)", opacity: 1, offset: .43 },
      { transform: "scaleX(1)", opacity: 0 },
    ], { duration: 410, easing: "cubic-bezier(.2,.65,.25,1)" });
    if (view === "home") return;
    const heading = document.querySelector(`#${view}-view h1`);
    heading?.animate([{ opacity: .6, transform: "translateX(-7px)" }, { opacity: 1, transform: "none" }], {
      duration: 260, easing: "cubic-bezier(.2,.65,.25,1)",
    });
  }

  const vertexSource = `
    attribute vec2 a_position;
    varying vec2 v_uv;
    void main() {
      v_uv = a_position * 0.5 + 0.5;
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `;

  const fragmentSource = `
    precision mediump float;
    varying vec2 v_uv;
    uniform sampler2D u_image;
    uniform vec2 u_crop;
    uniform float u_offset;
    uniform vec2 u_pointer;
    uniform float u_strength;
    void main() {
      vec2 delta = (v_uv - u_pointer) * vec2(1.2, 1.0);
      float field = exp(-dot(delta, delta) * 24.0) * u_strength;
      vec2 uv = (v_uv - 0.5) * u_crop + vec2(0.5 + u_offset, 0.5);
      vec2 ripple = vec2(sin(delta.y * 60.0 - delta.x * 11.0), sin(delta.x * 38.0)) * vec2(0.018, 0.006);
      vec3 colour = texture2D(u_image, uv + ripple * field).rgb;
      float streak = pow(0.5 + 0.5 * sin((delta.y - delta.x * 0.28) * 120.0), 11.0);
      colour += vec3(0.88, 1.0, 0.24) * streak * field * 0.18;
      gl_FragColor = vec4(colour, 1.0);
    }
  `;

  function drawScene(canvas, picture, stage) {
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
    if (!gl) return null;

    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error("The hero shader could not compile.");
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error("The hero shader could not link.");
    gl.useProgram(program);

    const position = gl.getAttribLocation(program, "a_position");
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (gl.getError() !== gl.NO_ERROR) throw Error("The hero artwork could not load in WebGL.");

    const crop = gl.getUniformLocation(program, "u_crop");
    const offset = gl.getUniformLocation(program, "u_offset");
    const pointer = gl.getUniformLocation(program, "u_pointer");
    const strength = gl.getUniformLocation(program, "u_strength");
    const media = canvas.parentElement;
    const hero = stage.closest(".home-hero");
    const pictureAspect = picture.naturalWidth / picture.naturalHeight;
    let active = false;
    let usable = true;
    let frame = 0;
    let x = .63, y = .5, targetX = x, targetY = y;
    let effect = 0, goal = 0;

    function requestDraw() {
      if (active && usable && !frame) frame = requestAnimationFrame(draw);
    }

    function draw() {
      frame = 0;
      if (!active || !usable || !media.clientWidth || !media.clientHeight) return;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.round(media.clientWidth * pixelRatio);
      const height = Math.round(media.clientHeight * pixelRatio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
        const aspect = width / height;
        const horizontal = Math.min(1, aspect / pictureAspect);
        gl.uniform2f(crop, horizontal, Math.min(1, pictureAspect / aspect));
        gl.uniform1f(offset, mobile.matches ? .19 * (1 - horizontal) : 0);
      }
      x += (targetX - x) * .18;
      y += (targetY - y) * .18;
      effect += (goal - effect) * .15;
      gl.uniform2f(pointer, x, y);
      gl.uniform1f(strength, effect);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      canvas.hidden = false;
      if (Math.abs(targetX - x) + Math.abs(targetY - y) + Math.abs(goal - effect) > .003) requestDraw();
    }

    hero.addEventListener("pointermove", (event) => {
      if (!active || event.pointerType !== "mouse") return;
      const bounds = stage.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      targetX = (event.clientX - bounds.left) / bounds.width;
      targetY = 1 - (event.clientY - bounds.top) / bounds.height;
      goal = Math.min(1, Math.max(0, (targetX - .23) * 2.6));
      requestDraw();
    });
    hero.addEventListener("pointerleave", () => { goal = 0; requestDraw(); });
    new ResizeObserver(requestDraw).observe(media);
    canvas.addEventListener("webglcontextlost", () => {
      usable = false;
      canvas.hidden = true;
    });

    return (enabled) => {
      active = enabled;
      if (active) requestDraw();
      else {
        effect = goal = 0;
        cancelAnimationFrame(frame);
        frame = 0;
        canvas.hidden = true;
      }
    };
  }

  const canvas = document.querySelector("#track-canvas");
  const picture = document.querySelector("#track-keyboard");
  const stage = canvas.closest(".home-stage");
  let inView = false;
  let scene;
  let preparing = false;

  async function updateScene() {
    if (!inView || !motion.matches) {
      scene?.(false);
      return;
    }
    if (!scene && !preparing) {
      preparing = true;
      try {
        await picture.decode();
        scene = drawScene(canvas, picture, stage);
      } catch {
        canvas.hidden = true;
      }
    }
    scene?.(inView && motion.matches);
  }

  if ("IntersectionObserver" in window && "ResizeObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      void updateScene();
    }, { threshold: .15 }).observe(stage);
    motion.addEventListener("change", () => void updateScene());
  }

  window.KeyTrailTrackMotion = { reveal };
})();
