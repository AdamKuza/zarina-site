import { programs } from './gl-shaders.js';
import { scene, petals, mesh } from './model.js';

function pipeline(gl, sources) {
  const program = gl.createProgram();
  sources.forEach((source, i) => {
    const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  });
  gl.linkProgram(program);
  return program;
}

function uniforms(gl, program) {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getAttachedShaders(program).map(s => gl.getShaderInfoLog(s));
    throw new Error(log.join('\n') + gl.getProgramInfoLog(program));
  }
  const slots = {};
  for (let i=0; i<gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const {name} = gl.getActiveUniform(program, i);
    slots[name] = gl.getUniformLocation(program, name);
  }
  gl.useProgram(program);
  if (slots.grain) gl.uniform1i(slots.grain, 1);
  return values => {
    gl.useProgram(program);
    for (const key in slots) {
      if (key === 'size') gl.uniform2fv(slots[key], values.size);
      else if (key in values) gl.uniform1f(slots[key], values[key]);
    }
  };
}

export function renderer(canvas) {
  const gl=canvas.getContext('webgl2', {alpha:false, antialias:false, depth:false});
  if (!gl) return null;
  const [flower, lake, dust]=programs.map(s=>pipeline(gl,s)).map(p=>uniforms(gl,p));
  const {vertices,indices}=mesh();
  const surface=gl.createVertexArray();
  gl.bindVertexArray(surface);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.enableVertexAttribArray(0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  const noise=crypto.getRandomValues(new Uint8Array(256*256));
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);

  // Oversample the petals separately so their fine edges survive on small displays.
  const target=gl.createFramebuffer();
  const n=Math.min(1024,Math.max(640,Math.ceil(Math.min(canvas.width,canvas.height)/64)*64));
  gl.activeTexture(gl.TEXTURE0);
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for (const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) {
    gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,
    texture,0);
  const depth=gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,n,n);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) return null;
  gl.blendFunc(gl.ONE,gl.ONE);

  return (time,progress,look) => {
    const frame=scene(canvas.width,canvas.height,time,progress,look);
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.viewport(0,0,n,n);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    flower(frame);
    gl.bindVertexArray(surface);
    gl.drawElementsInstanced(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0,petals);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);

    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.viewport(0,0,canvas.width,canvas.height);
    lake(frame);
    gl.drawArrays(gl.TRIANGLES,0,3);
    dust(frame);
    gl.enable(gl.BLEND);
    gl.drawArrays(gl.POINTS,0,progress>.38?830:590);
    gl.disable(gl.BLEND);
  };
}
