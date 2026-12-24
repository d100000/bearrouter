/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import {
  BLUR_FRAGMENT_SHADER,
  FINISH_FRAGMENT_SHADER,
  SCREEN_VERTEX_SHADER,
  SWARM_FRAGMENT_SHADER,
  SWARM_VERTEX_SHADER,
} from './particle-shaders'
import type { ParticleTargets } from './particle-targets'

/** Where a formation sits: center and size in half screen heights. */
export type FormationPlace = { x: number; y: number; size: number }

export type ParticleFrame = {
  seconds: number
  scroll: number
  /** Brightness of the whole swarm. */
  visible: number
  brain: FormationPlace & { form: number }
  bulb: FormationPlace & { form: number }
  yaw: number
  pitch: number
  /** Reduced motion: formations fade instead of flying apart. */
  still: boolean
  trail: Float32Array
  trailSpeed: Float32Array
}

type Surface = {
  texture: WebGLTexture
  buffer: WebGLFramebuffer
  width: number
  height: number
}

/** Corners of a square pyramid with its tip up. */
const TIP = [0, 1, 0]
const BASE = [
  [-0.85, -0.6, 0.85],
  [0.85, -0.6, 0.85],
  [0.85, -0.6, -0.85],
  [-0.85, -0.6, -0.85],
]
/** Distances to the three sides; a constant 1 hides the side it belongs to. */
const SIDE_EDGES = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]
/** Half of the base: the diagonal lies opposite its second corner. */
const BASE_EDGES = [
  [1, 1, 0],
  [0, 1, 0],
  [0, 1, 1],
]

/** x, y, z and the edge distances of every corner. */
function createPyramid(): Float32Array {
  const values: number[] = []
  for (let side = 0; side < 4; side += 1) {
    const corners = [TIP, BASE[side], BASE[(side + 1) % 4]]
    for (const [index, corner] of corners.entries()) {
      values.push(...corner, ...SIDE_EDGES[index])
    }
  }
  for (const half of [
    [0, 1, 2],
    [2, 3, 0],
  ]) {
    for (const [index, corner] of half.entries()) {
      values.push(...BASE[corner], ...BASE_EDGES[index])
    }
  }
  return new Float32Array(values)
}

const PYRAMID = createPyramid()
const PYRAMID_CORNERS = PYRAMID.length / 6

/**
 * Draws the swarm of outlined pyramids with a glow. Plain WebGL 2: one
 * instanced draw call, two blurs and a finishing pass.
 */
export class ParticleRenderer {
  private readonly swarm: WebGLProgram
  private readonly blur: WebGLProgram
  private readonly finish: WebGLProgram
  private readonly swarmVertices: WebGLVertexArrayObject
  private readonly screenVertices: WebGLVertexArrayObject
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>()
  private surfaces: Surface[] = []
  private ratio = 1

  private constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly targets: ParticleTargets
  ) {
    this.swarm = this.createProgram(SWARM_VERTEX_SHADER, SWARM_FRAGMENT_SHADER)
    this.blur = this.createProgram(SCREEN_VERTEX_SHADER, BLUR_FRAGMENT_SHADER)
    this.finish = this.createProgram(
      SCREEN_VERTEX_SHADER,
      FINISH_FRAGMENT_SHADER
    )
    this.swarmVertices = gl.createVertexArray()
    this.screenVertices = gl.createVertexArray()
    this.uploadSwarm()
  }

  /** Null when the browser has no WebGL 2 or refuses the shaders. */
  static create(
    canvas: HTMLCanvasElement,
    targets: ParticleTargets
  ): ParticleRenderer | null {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    })
    if (!gl) return null
    try {
      return new ParticleRenderer(gl, targets)
    } catch {
      return null
    }
  }

  resize(width: number, height: number, ratio: number) {
    const canvas = this.gl.canvas
    canvas.width = Math.max(1, Math.round(width * ratio))
    canvas.height = Math.max(1, Math.round(height * ratio))
    this.ratio = ratio
    this.releaseSurfaces()
    const size = (divisor: number) =>
      this.createSurface(
        Math.max(1, Math.round(canvas.width / divisor)),
        Math.max(1, Math.round(canvas.height / divisor))
      )
    this.surfaces = [size(1), size(4), size(4), size(12), size(12)]
  }

  draw(frame: ParticleFrame, count: number) {
    if (this.surfaces.length === 0) return
    const [scene, glow, glowSwap, wide, wideSwap] = this.surfaces
    this.drawSwarm(scene, frame, Math.min(count, this.targets.count))
    this.gl.bindVertexArray(this.screenVertices)
    this.drawBlur(scene, glowSwap, 1, 0)
    this.drawBlur(glowSwap, glow, 0, 1)
    this.drawBlur(glow, wideSwap, 1, 0)
    this.drawBlur(wideSwap, wide, 0, 1)
    this.drawFinish(scene, glow, wide, frame.still ? 0 : frame.seconds)
  }

  dispose() {
    this.releaseSurfaces()
    for (const program of [this.swarm, this.blur, this.finish]) {
      this.gl.deleteProgram(program)
    }
    this.gl.deleteVertexArray(this.swarmVertices)
    this.gl.deleteVertexArray(this.screenVertices)
  }

  private createProgram(vertex: string, fragment: string): WebGLProgram {
    const gl = this.gl
    const program = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)
      if (!shader) throw new Error('No shader')
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? 'Shader link failed')
    }
    return program
  }

  private uploadSwarm() {
    const gl = this.gl
    gl.bindVertexArray(this.swarmVertices)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, PYRAMID, gl.STATIC_DRAW)
    for (const [index, name] of ['aCorner', 'aEdge'].entries()) {
      const place = gl.getAttribLocation(this.swarm, name)
      gl.enableVertexAttribArray(place)
      gl.vertexAttribPointer(place, 3, gl.FLOAT, false, 24, index * 12)
    }
    const targets = this.targets
    for (const [name, size, data] of [
      ['aBrain', 3, targets.brain],
      ['aBrainNormal', 3, targets.brainNormal],
      ['aBrainColor', 3, targets.brainColor],
      ['aBrainSize', 1, targets.brainSize],
      ['aBulb', 3, targets.bulb],
      ['aBulbNormal', 3, targets.bulbNormal],
      ['aBulbColor', 3, targets.bulbColor],
      ['aField', 3, targets.field],
      ['aLoose', 1, targets.loose],
      ['aRandom', 4, targets.random],
    ] as const) {
      const place = gl.getAttribLocation(this.swarm, name)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      gl.enableVertexAttribArray(place)
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, 0, 0)
      gl.vertexAttribDivisor(place, 1)
    }
    gl.bindVertexArray(null)
  }

  private createSurface(width: number, height: number): Surface {
    const gl = this.gl
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height)
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) {
      gl.texParameteri(gl.TEXTURE_2D, name, value)
    }
    const buffer = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0
    )
    return { texture, buffer, width, height }
  }

  private releaseSurfaces() {
    for (const surface of this.surfaces) {
      this.gl.deleteTexture(surface.texture)
      this.gl.deleteFramebuffer(surface.buffer)
    }
    this.surfaces = []
  }

  private uniform(program: WebGLProgram, name: string) {
    // Names differ between the programs, except uImage which is always unit 0.
    let location = this.uniforms.get(name)
    if (location === undefined) {
      location = this.gl.getUniformLocation(program, name)
      this.uniforms.set(name, location)
    }
    return location
  }

  private drawSwarm(target: Surface, frame: ParticleFrame, count: number) {
    const gl = this.gl
    const program = this.swarm
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer)
    gl.viewport(0, 0, target.width, target.height)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.useProgram(program)
    gl.uniform1f(this.uniform(program, 'uTime'), frame.seconds)
    gl.uniform1f(this.uniform(program, 'uAspect'), target.width / target.height)
    gl.uniform1f(this.uniform(program, 'uPixels'), target.height / 2)
    gl.uniform1f(this.uniform(program, 'uRatio'), this.ratio)
    gl.uniform1f(this.uniform(program, 'uScroll'), frame.scroll)
    gl.uniform1f(this.uniform(program, 'uVisible'), frame.visible)
    gl.uniform2f(
      this.uniform(program, 'uForm'),
      frame.brain.form,
      frame.bulb.form
    )
    gl.uniform3f(
      this.uniform(program, 'uBrainPlace'),
      frame.brain.x,
      frame.brain.y,
      frame.brain.size
    )
    gl.uniform3f(
      this.uniform(program, 'uBulbPlace'),
      frame.bulb.x,
      frame.bulb.y,
      frame.bulb.size
    )
    gl.uniform2f(this.uniform(program, 'uTurn'), frame.yaw, frame.pitch)
    gl.uniform1i(this.uniform(program, 'uStill'), frame.still ? 1 : 0)
    gl.uniform3fv(this.uniform(program, 'uTrail'), frame.trail)
    gl.uniform2fv(this.uniform(program, 'uTrailSpeed'), frame.trailSpeed)
    gl.bindVertexArray(this.swarmVertices)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, PYRAMID_CORNERS, count)
    gl.disable(gl.BLEND)
  }

  private drawBlur(from: Surface, to: Surface, x: number, y: number) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.buffer)
    gl.viewport(0, 0, to.width, to.height)
    gl.useProgram(this.blur)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, from.texture)
    gl.uniform2f(this.uniform(this.blur, 'uStep'), x / to.width, y / to.height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  private drawFinish(
    scene: Surface,
    glow: Surface,
    wide: Surface,
    seconds: number
  ) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, scene.width, scene.height)
    gl.useProgram(this.finish)
    for (const [unit, surface] of [scene, glow, wide].entries()) {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, surface.texture)
    }
    gl.uniform1i(this.uniform(this.finish, 'uGlow'), 1)
    gl.uniform1i(this.uniform(this.finish, 'uWideGlow'), 2)
    gl.uniform1f(this.uniform(this.finish, 'uGrain'), (seconds * 24) % 61)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
