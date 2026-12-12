import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { getPaletteById, getWallpaperById, hexToRgbNormalized } from '../data/wallpapers';
import { FRAGMENT_SHADER_SOURCE, VERTEX_SHADER_SOURCE } from '../shaders/wallpaperShaders';
import { PowerOptimizerSnapshot, WallpaperParams } from '../types/wallpaper';

export interface WallpaperCanvasHandle {
  capturePngDataUrl: (width: number, height: number) => string | null;
  captureThumbnailDataUrl: () => string | null;
  getCanvasElement: () => HTMLCanvasElement | null;
}

interface WallpaperCanvasProps {
  params: WallpaperParams;
  power: PowerOptimizerSnapshot;
  onReportMetrics: (
    actualFps: number,
    frameTimeMs: number,
    renderWidth: number,
    renderHeight: number
  ) => void;
}

interface UniformLocations {
  u_resolution: WebGLUniformLocation | null;
  u_time: WebGLUniformLocation | null;
  u_mouse: WebGLUniformLocation | null;
  u_mouseActive: WebGLUniformLocation | null;
  u_pulse: WebGLUniformLocation | null;
  u_mode: WebGLUniformLocation | null;
  u_intensity: WebGLUniformLocation | null;
  u_complexity: WebGLUniformLocation | null;
  u_quality: WebGLUniformLocation | null;
  u_luminanceCap: WebGLUniformLocation | null;
  u_col0: WebGLUniformLocation | null;
  u_col1: WebGLUniformLocation | null;
  u_col2: WebGLUniformLocation | null;
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('Shader compile error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Program link error:', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }

  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return program;
}

export const WallpaperCanvas = React.forwardRef<WallpaperCanvasHandle, WallpaperCanvasProps>(
  ({ params, power, onReportMetrics }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const glRef = useRef<WebGLRenderingContext | null>(null);
    const programRef = useRef<WebGLProgram | null>(null);
    const uniformsRef = useRef<UniformLocations | null>(null);
    const [webglUnavailable, setWebglUnavailable] = useState(false);

    // Live mutable refs so the RAF loop reads latest params without tearing down WebGL
    const paramsRef = useRef(params);
    const powerRef = useRef(power);
    const reportRef = useRef(onReportMetrics);

    paramsRef.current = params;
    powerRef.current = power;
    reportRef.current = onReportMetrics;

    const simTimeRef = useRef(0);
    const mouseTargetRef = useRef({ x: 0.5, y: 0.5 });
    const mouseSmoothRef = useRef({ x: 0.5, y: 0.5 });
    const pulseRef = useRef(0);

    const drawScene = (
      gl: WebGLRenderingContext,
      uniforms: UniformLocations,
      width: number,
      height: number,
      timeVal: number,
      forceFullQuality = false
    ) => {
      const curParams = paramsRef.current;
      const curPower = powerRef.current;
      const def = getWallpaperById(curParams.shaderId);
      const pal = getPaletteById(curParams.paletteId);
      const [c0, c1, c2] = pal.colors.map(hexToRgbNormalized);

      gl.viewport(0, 0, width, height);
      gl.uniform2f(uniforms.u_resolution, width, height);
      gl.uniform1f(uniforms.u_time, timeVal);
      gl.uniform2f(uniforms.u_mouse, mouseSmoothRef.current.x, mouseSmoothRef.current.y);
      gl.uniform1f(uniforms.u_mouseActive, curParams.cursorReactive ? 1.0 : 0.0);
      gl.uniform1f(uniforms.u_pulse, pulseRef.current);
      gl.uniform1i(uniforms.u_mode, def.shaderIndex);
      gl.uniform1f(uniforms.u_intensity, curParams.intensity);
      gl.uniform1f(uniforms.u_complexity, curParams.complexity);
      gl.uniform1f(uniforms.u_quality, forceFullQuality ? 1.0 : curPower.shaderQuality);
      gl.uniform1f(uniforms.u_luminanceCap, forceFullQuality ? 1.0 : curPower.luminanceCap);
      gl.uniform3fv(uniforms.u_col0, c0);
      gl.uniform3fv(uniforms.u_col1, c1);
      gl.uniform3fv(uniforms.u_col2, c2);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    useImperativeHandle(ref, () => ({
      getCanvasElement: () => canvasRef.current,
      captureThumbnailDataUrl: () => {
        const offscreen = document.createElement('canvas');
        offscreen.width = 320;
        offscreen.height = 180;
        const ogl = offscreen.getContext('webgl', { preserveDrawingBuffer: true });
        if (!ogl) return null;
        const prog = createProgram(ogl);
        if (!prog) return null;

        ogl.useProgram(prog);
        const buf = ogl.createBuffer();
        ogl.bindBuffer(ogl.ARRAY_BUFFER, buf);
        ogl.bufferData(
          ogl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          ogl.STATIC_DRAW
        );
        const posLoc = ogl.getAttribLocation(prog, 'a_position');
        ogl.enableVertexAttribArray(posLoc);
        ogl.vertexAttribPointer(posLoc, 2, ogl.FLOAT, false, 0, 0);

        const uLocs: UniformLocations = {
          u_resolution: ogl.getUniformLocation(prog, 'u_resolution'),
          u_time: ogl.getUniformLocation(prog, 'u_time'),
          u_mouse: ogl.getUniformLocation(prog, 'u_mouse'),
          u_mouseActive: ogl.getUniformLocation(prog, 'u_mouseActive'),
          u_pulse: ogl.getUniformLocation(prog, 'u_pulse'),
          u_mode: ogl.getUniformLocation(prog, 'u_mode'),
          u_intensity: ogl.getUniformLocation(prog, 'u_intensity'),
          u_complexity: ogl.getUniformLocation(prog, 'u_complexity'),
          u_quality: ogl.getUniformLocation(prog, 'u_quality'),
          u_luminanceCap: ogl.getUniformLocation(prog, 'u_luminanceCap'),
          u_col0: ogl.getUniformLocation(prog, 'u_col0'),
          u_col1: ogl.getUniformLocation(prog, 'u_col1'),
          u_col2: ogl.getUniformLocation(prog, 'u_col2'),
        };

        drawScene(ogl, uLocs, 320, 180, simTimeRef.current, true);
        const url = offscreen.toDataURL('image/jpeg', 0.82);
        ogl.deleteBuffer(buf);
        ogl.deleteProgram(prog);
        return url;
      },
      capturePngDataUrl: (width: number, height: number) => {
        const offscreen = document.createElement('canvas');
        offscreen.width = width;
        offscreen.height = height;
        const ogl = offscreen.getContext('webgl', { preserveDrawingBuffer: true, antialias: true });
        if (!ogl) return null;
        const prog = createProgram(ogl);
        if (!prog) return null;

        ogl.useProgram(prog);
        const buf = ogl.createBuffer();
        ogl.bindBuffer(ogl.ARRAY_BUFFER, buf);
        ogl.bufferData(
          ogl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          ogl.STATIC_DRAW
        );
        const posLoc = ogl.getAttribLocation(prog, 'a_position');
        ogl.enableVertexAttribArray(posLoc);
        ogl.vertexAttribPointer(posLoc, 2, ogl.FLOAT, false, 0, 0);

        const uLocs: UniformLocations = {
          u_resolution: ogl.getUniformLocation(prog, 'u_resolution'),
          u_time: ogl.getUniformLocation(prog, 'u_time'),
          u_mouse: ogl.getUniformLocation(prog, 'u_mouse'),
          u_mouseActive: ogl.getUniformLocation(prog, 'u_mouseActive'),
          u_pulse: ogl.getUniformLocation(prog, 'u_pulse'),
          u_mode: ogl.getUniformLocation(prog, 'u_mode'),
          u_intensity: ogl.getUniformLocation(prog, 'u_intensity'),
          u_complexity: ogl.getUniformLocation(prog, 'u_complexity'),
          u_quality: ogl.getUniformLocation(prog, 'u_quality'),
          u_luminanceCap: ogl.getUniformLocation(prog, 'u_luminanceCap'),
          u_col0: ogl.getUniformLocation(prog, 'u_col0'),
          u_col1: ogl.getUniformLocation(prog, 'u_col1'),
          u_col2: ogl.getUniformLocation(prog, 'u_col2'),
        };

        drawScene(ogl, uLocs, width, height, simTimeRef.current, true);
        const dataUrl = offscreen.toDataURL('image/png');
        ogl.deleteBuffer(buf);
        ogl.deleteProgram(prog);
        return dataUrl;
      },
    }));

    // Main WebGL initialization + adaptive power-saving render loop
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      let gl: WebGLRenderingContext | null = null;
      let buffer: WebGLBuffer | null = null;
      let rafId = 0;

      const initWebGL = () => {
        gl = canvas.getContext('webgl', {
          alpha: false,
          antialias: false,
          powerPreference: 'low-power',
          preserveDrawingBuffer: false,
        });

        if (!gl) {
          setWebglUnavailable(true);
          return false;
        }

        const program = createProgram(gl);
        if (!program) {
          setWebglUnavailable(true);
          return false;
        }

        gl.useProgram(program);
        buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW
        );

        const posLoc = gl.getAttribLocation(program, 'a_position');
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

        glRef.current = gl;
        programRef.current = program;
        uniformsRef.current = {
          u_resolution: gl.getUniformLocation(program, 'u_resolution'),
          u_time: gl.getUniformLocation(program, 'u_time'),
          u_mouse: gl.getUniformLocation(program, 'u_mouse'),
          u_mouseActive: gl.getUniformLocation(program, 'u_mouseActive'),
          u_pulse: gl.getUniformLocation(program, 'u_pulse'),
          u_mode: gl.getUniformLocation(program, 'u_mode'),
          u_intensity: gl.getUniformLocation(program, 'u_intensity'),
          u_complexity: gl.getUniformLocation(program, 'u_complexity'),
          u_quality: gl.getUniformLocation(program, 'u_quality'),
          u_luminanceCap: gl.getUniformLocation(program, 'u_luminanceCap'),
          u_col0: gl.getUniformLocation(program, 'u_col0'),
          u_col1: gl.getUniformLocation(program, 'u_col1'),
          u_col2: gl.getUniformLocation(program, 'u_col2'),
        };
        setWebglUnavailable(false);
        return true;
      };

      const ok = initWebGL();
      if (!ok) return;

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        window.cancelAnimationFrame(rafId);
        setWebglUnavailable(true);
      };

      const handleContextRestored = () => {
        if (initWebGL()) {
          lastDrawTime = performance.now();
          rafId = window.requestAnimationFrame(tick);
        }
      };

      canvas.addEventListener('webglcontextlost', handleContextLost);
      canvas.addEventListener('webglcontextrestored', handleContextRestored);

      let lastDrawTime = performance.now();
      let lastMetricReport = performance.now();
      let frameCount = 0;
      let accumFrameMs = 0;

      const tick = (now: number) => {
        rafId = window.requestAnimationFrame(tick);

        const curPower = powerRef.current;
        if (curPower.targetFps <= 0 || curPower.effectiveTier === 'paused') {
          lastDrawTime = now;
          return;
        }

        const minInterval = 1000 / curPower.targetFps;
        const deltaMs = now - lastDrawTime;

        // Skip frame cleanly when under target FPS interval to let GPU rest
        if (deltaMs < minInterval - 1.5) {
          return;
        }

        lastDrawTime = now;
        const dtSec = Math.min(deltaMs / 1000, 0.12);
        simTimeRef.current += dtSec * paramsRef.current.speed;

        // Smooth pointer interpolation
        mouseSmoothRef.current.x += (mouseTargetRef.current.x - mouseSmoothRef.current.x) * 0.12;
        mouseSmoothRef.current.y += (mouseTargetRef.current.y - mouseSmoothRef.current.y) * 0.12;
        pulseRef.current *= Math.pow(0.06, dtSec);

        const scale = curPower.renderScale;
        const targetW = Math.max(160, Math.floor(window.innerWidth * scale));
        const targetH = Math.max(160, Math.floor(window.innerHeight * scale));

        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        if (glRef.current && uniformsRef.current) {
          const t0 = performance.now();
          drawScene(glRef.current, uniformsRef.current, targetW, targetH, simTimeRef.current);
          const renderCost = performance.now() - t0;
          frameCount++;
          accumFrameMs += Math.max(renderCost, 0.2);
        }

        if (now - lastMetricReport >= 750) {
          const elapsedSec = (now - lastMetricReport) / 1000;
          const actualFps = Math.round(frameCount / elapsedSec);
          const avgFrameMs = frameCount > 0 ? Number((accumFrameMs / frameCount).toFixed(1)) : 0;
          reportRef.current(actualFps, avgFrameMs, targetW, targetH);
          frameCount = 0;
          accumFrameMs = 0;
          lastMetricReport = now;
        }
      };

      // Draw initial frame immediately so first paint is never blank
      if (glRef.current && uniformsRef.current) {
        const scale = powerRef.current.renderScale;
        const initW = Math.max(160, Math.floor(window.innerWidth * scale));
        const initH = Math.max(160, Math.floor(window.innerHeight * scale));
        canvas.width = initW;
        canvas.height = initH;
        drawScene(glRef.current, uniformsRef.current, initW, initH, simTimeRef.current);
      }

      rafId = window.requestAnimationFrame(tick);

      return () => {
        window.cancelAnimationFrame(rafId);
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);
        if (glRef.current) {
          if (buffer) glRef.current.deleteBuffer(buffer);
          if (programRef.current) glRef.current.deleteProgram(programRef.current);
        }
      };
    }, []);

    // Redraw a single frame immediately if parameters change while paused
    useEffect(() => {
      if (power.effectiveTier === 'paused' && glRef.current && uniformsRef.current && canvasRef.current) {
        drawScene(
          glRef.current,
          uniformsRef.current,
          canvasRef.current.width,
          canvasRef.current.height,
          simTimeRef.current
        );
      }
    }, [params, power.effectiveTier, power.luminanceCap, power.shaderQuality]);

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      mouseTargetRef.current = {
        x: e.clientX / Math.max(window.innerWidth, 1),
        y: 1.0 - e.clientY / Math.max(window.innerHeight, 1),
      };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      mouseTargetRef.current = {
        x: e.clientX / Math.max(window.innerWidth, 1),
        y: 1.0 - e.clientY / Math.max(window.innerHeight, 1),
      };
      pulseRef.current = 1.0;
    };

    if (webglUnavailable) {
      const pal = getPaletteById(params.paletteId);
      return (
        <div
          className="fixed inset-0 z-0 transition-colors duration-500"
          style={{
            background: `radial-gradient(circle at 30% 30%, ${pal.colors[2]}33, transparent 55%), radial-gradient(circle at 75% 70%, ${pal.colors[1]}44, transparent 60%), ${pal.colors[0]}`,
          }}
        />
      );
    }

    return (
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        className="fixed inset-0 z-0 h-full w-full block cursor-crosshair touch-none"
        aria-label="Interactive live generative wallpaper canvas"
      />
    );
  }
);

WallpaperCanvas.displayName = 'WallpaperCanvas';
