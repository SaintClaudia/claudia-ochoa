(() => {
  'use strict';
  const image = document.querySelector('.landscape');
  const canvas = document.querySelector('.cloud-motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function framing() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const mobile = Math.min(width, height) <= 600 && Math.max(width, height) <= 1100;
    // Use the long viewport edge as the image height in either phone orientation.
    const referenceHeight = mobile ? Math.max(width, height) : height;
    const scale = Math.max(width / image.naturalWidth, referenceHeight / image.naturalHeight);
    const renderedWidth = image.naturalWidth * scale;
    const renderedHeight = image.naturalHeight * scale;
    const sx = width / renderedWidth, sy = height / renderedHeight;
    const clamp = (value, max) => Math.max(0, Math.min(max, value));
    const ox = mobile ? clamp(.65 - sx * .62, 1 - sx) : (1 - sx) * .64;
    const oy = mobile ? clamp(.30 - sy * .30, 1 - sy) : (1 - sy) * .45;
    return { width, height, renderedWidth, renderedHeight, sx, sy, ox, oy };
  }
  // The still image is framed entirely in CSS, before its first paint.
  // Let it decode and paint before asking the GPU to initialize animation.
  const yieldTask = () => new Promise(resolve => setTimeout(resolve, 0));
  async function initialize() {
    if (reduced.matches) return;
    try { await image.decode(); } catch { return; }
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await yieldTask();
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return;
    const vertex = `
      attribute vec2 position;
      varying vec2 screenUV;
      void main() { screenUV = position * .5 + .5; gl_Position = vec4(position, 0., 1.); }
    `;
    const fragment = `
      precision mediump float;
      uniform sampler2D scene;
      uniform vec2 cropScale;
      uniform vec2 cropOffset;
      uniform float time;
      varying vec2 screenUV;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
      }
      vec3 flowing(vec2 uv, vec2 flow, float phase, float mask) {
        return texture2D(scene, clamp(uv - flow * (phase - .5) * mask, .001, .999)).rgb;
      }
      void main() {
        vec2 uv = vec2(screenUV.x, 1.-screenUV.y) * cropScale + cropOffset;
        vec3 original = texture2D(scene,uv).rgb;
        // Mask in source-image coordinates, so mobile cropping cannot move it.
        float crest = .41 - .085 * smoothstep(.12,.66,uv.x);
        float clouds = smoothstep(crest+.012,crest+.10,uv.y);
        // Protect the statue and skyline.
        float statue = smoothstep(.035,.078,length((uv-vec2(.651,.315))*vec2(1.,.8)));
        float edges = smoothstep(0.,.045,uv.x)*(1.-smoothstep(.955,1.,uv.x))
                      *(1.-smoothstep(.94,1.,uv.y));
        float mask = clouds * statue * edges;
        // Two overlapping advection phases keep cloud texture moving downhill
        // without reversing direction or showing a hard reset.
        float eddy = noise(uv*vec2(12.,9.) + vec2(0.,-time*.035))-.5;
        vec2 flow = vec2(.009 + .012*sin(uv.x*8.) + eddy*.009, .038 + uv.y*.014);
        float phase = fract(time / 12.);
        float other = fract(phase+.5);
        float blend = 1.-abs(phase*2.-1.);
        vec3 moving = mix(flowing(uv,flow,other,mask),flowing(uv,flow,phase,mask),blend);
        gl_FragColor = vec4(mix(original,moving,mask),1.);
      }
    `;
    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    }
    let program;
    try {
      program = gl.createProgram();
      gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
      gl.linkProgram(program);
      // Poll asynchronous compilation where supported instead of blocking paint.
      const parallel = gl.getExtension('KHR_parallel_shader_compile');
      if (parallel) {
        while (!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
          if (gl.isContextLost()) return;
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
      } else {
        await yieldTask();
      }
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    } catch (error) {
      console.warn('Cloud animation unavailable; showing still image.', error);
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniforms = Object.fromEntries(['scene','cropScale','cropOffset','time'].map(name => [name, gl.getUniformLocation(program,name)]));
    let ready = false, lost = false, request = 0, previous = 0, elapsed = 0;
    function resize() {
      const { width, height, sx, sy, ox, oy } = framing();
      const dpr = Math.min(devicePixelRatio || 1, 1.5, 1920 / Math.max(width,height));
      canvas.width = Math.round(width*dpr);
      canvas.height = Math.round(height*dpr);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(uniforms.cropScale,sx,sy);
      gl.uniform2f(uniforms.cropOffset,ox,oy);
    }
    function tick(now) {
      request = 0;
      if (!ready || lost || reduced.matches || document.hidden) return;
      if (previous) elapsed += Math.min((now-previous)/1000,.1);
      previous = now;
      gl.uniform1f(uniforms.time,elapsed);
      gl.drawArrays(gl.TRIANGLES,0,6);
      canvas.classList.add('active');
      request = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(request);
      previous = 0;
      if (reduced.matches || lost) canvas.classList.remove('active');
      if (ready && !lost && !reduced.matches && !document.hidden) request = requestAnimationFrame(tick);
    }
    function start() {
      if (ready || !image.naturalWidth) return;
      try {
        gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        gl.uniform1i(uniforms.scene,0);
        if (gl.getError() !== gl.NO_ERROR) return;
        ready = true;
        resize();
        sync();
      } catch (error) { console.warn('Cloud texture unavailable; showing still image.',error); }
    }
    await yieldTask();
    start();
    window.addEventListener('resize',() => { if (ready && !lost) resize(); });
    reduced.addEventListener('change',sync);
    document.addEventListener('visibilitychange',sync);
    canvas.addEventListener('webglcontextlost',() => { lost = true; sync(); });
  }
  if (reduced.matches) {
    reduced.addEventListener('change', initialize, {once:true});
  } else {
    initialize();
  }
})();
