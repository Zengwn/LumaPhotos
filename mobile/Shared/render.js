// One context per power preference. Always keep a CPU path for large textures and lost contexts.
const renderer = (() => {
  let canvas, gl, program, texture, last, label, mode;
  function init(pref) {
    if (canvas && mode === pref && (!gl || !gl.isContextLost())) return;
    if (gl && !gl.isContextLost())
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas = document.createElement("canvas");
    last = null;
    mode = pref;
    label = "Canvas 2D · 兼容模式";
    gl =
      pref === "cpu"
        ? null
        : canvas.getContext("webgl2", {
            powerPreference: pref,
            preserveDrawingBuffer: true,
            antialias: false,
            depth: false,
          });
    if (!gl) return;
    const g = gl;
    try {
      const ext = g.getExtension("WEBGL_debug_renderer_info");
      const model = g.getParameter(
        ext ? ext.UNMASKED_RENDERER_WEBGL : g.RENDERER,
      );
      label =
        "WebGL 2 · " +
        model +
        (/SwiftShader|llvmpipe|softpipe|software|Microsoft Basic Render/i.test(
          model,
        )
          ? "（软件渲染）"
          : "");
      program = g.createProgram();
      function shader(type, source) {
        const s = g.createShader(type);
        g.shaderSource(s, "#version 300 es\n" + source);
        g.compileShader(s);
        if (!g.getShaderParameter(s, g.COMPILE_STATUS))
          throw Error(g.getShaderInfoLog(s));
        g.attachShader(program, s);
        g.deleteShader(s);
      }
      shader(
        g.VERTEX_SHADER,
        `out vec2 uv;
    void main(){vec2 q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=vec2(q.x,1.-q.y);gl_Position=vec4(q*2.-1.,0.,1.);}`,
      );
      shader(
        g.FRAGMENT_SHADER,
        `precision highp float;in vec2 uv;uniform sampler2D photo;uniform vec3 adj;out vec4 pixel;
    void main(){vec4 c=texture(photo,uv);vec3 v=(c.rgb*adj.x-.5)*adj.y+.5;
    float y=dot(v,vec3(.2126,.7152,.0722));pixel=vec4(mix(vec3(y),v,adj.z),c.a);}`,
      );
      g.linkProgram(program);
      if (!g.getProgramParameter(program, g.LINK_STATUS)) throw Error("link");
      g.useProgram(program);
      texture = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, texture);
      for (const p of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
        g.texParameteri(g.TEXTURE_2D, p, g.CLAMP_TO_EDGE);
      for (const p of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER])
        g.texParameteri(g.TEXTURE_2D, p, g.LINEAR);
    } catch (e) {
      console.warn(e);
      gl = null;
      label = "Canvas 2D · 着色器不可用";
    }
  }
  function draw(img, a, pref) {
    init(pref);
    // ImageBitmaps already contain upright pixels. Upload them unchanged.
    const w = img.naturalWidth || img.width,
      h = img.naturalHeight || img.height;
    const [brightness, contrast, saturation] = a.map((v) => 1 + v / 100);
    if (gl && Math.max(w, h) <= gl.getParameter(gl.MAX_TEXTURE_SIZE)) {
      try {
        if (img !== last) {
          canvas.width = w;
          canvas.height = h;
          gl.viewport(0, 0, w, h);
          if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h)
            throw Error("size");
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            img,
          );
          last = img;
        }
        gl.uniform3f(
          gl.getUniformLocation(program, "adj"),
          brightness,
          contrast,
          saturation,
        );
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (gl.getError() === gl.NO_ERROR && !gl.isContextLost()) return canvas;
      } catch (e) {
        console.warn(e);
      }
      last = null;
    }
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const ctx = out.getContext("2d");
    ctx.filter = filter(a);
    ctx.drawImage(img, 0, 0);
    return out;
  }
  function filter(a) {
    return a
      ? "brightness(" +
          (100 + a[0]) +
          "%) contrast(" +
          (100 + a[1]) +
          "%) saturate(" +
          (100 + a[2]) +
          "%)"
      : "none";
  }
  function release() {
    if (last && gl) {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
      );
      canvas.width = 1;
      canvas.height = 1;
    }
    last = null;
  }
  // Decode once. HTMLImageElement already respects EXIF in the native path.
  // An oriented bitmap makes the same pixel order explicit for WebGL and PNG.
  async function upright(input, orientation) {
    if (!input || !window.createImageBitmap) return null;
    if (input instanceof Blob && !(orientation >= 2 && orientation <= 8)) return null;
    try {
      return await createImageBitmap(input, { imageOrientation: "from-image" });
    } catch {
      return null; // Keep the native image path for unsupported formats.
    }
  }
  return {
    upright,
    draw,
    filter,
    release,
    hardware(pref) {
      init(pref);
      return !!gl && !label.includes("软件渲染");
    },
    info(pref) {
      init(pref);
      return label;
    },
    actual(el) {
      return el === canvas ? label : "Canvas 2D · 兼容模式";
    },
  };
})();
