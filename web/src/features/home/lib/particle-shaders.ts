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
import { TRAIL_LENGTH } from './pointer-trail'

/** Distance from the viewer to the page, in half screen heights. */
const CAMERA = 3.2

export const SWARM_VERTEX_SHADER = `#version 300 es
precision highp float;

in vec3 aCorner;
in vec3 aEdge;
in vec3 aBrain;
in vec3 aBrainNormal;
in vec3 aBrainColor;
in float aBrainSize;
in vec3 aBulb;
in vec3 aBulbNormal;
in vec3 aBulbColor;
in vec3 aField;
in float aLoose;
in vec4 aRandom;

uniform float uTime;
uniform float uAspect;
uniform float uPixels;     // half the screen height in device pixels
uniform float uRatio;      // device pixels per CSS pixel
uniform float uScroll;     // screens scrolled
uniform float uVisible;    // brightness of the whole swarm
uniform vec2 uForm;        // how complete the brain and the bulb are
uniform vec3 uBrainPlace;  // x, y, size
uniform vec3 uBulbPlace;
uniform vec2 uTurn;        // yaw and pitch
uniform bool uStill;
uniform vec3 uTrail[${TRAIL_LENGTH}];
uniform vec2 uTrailSpeed[${TRAIL_LENGTH}];

out vec3 vEdge;
out vec3 vColor;
out float vAlpha;
out float vLine;
out float vSoft;

mat2 turn(float angle) {
  float s = sin(angle), c = cos(angle);
  return mat2(c, s, -s, c);
}

vec3 orient(vec3 p, float yaw, float pitch) {
  p.xz = turn(yaw) * p.xz;
  p.yz = turn(pitch) * p.yz;
  return p;
}

// Particles leave and arrive one after another instead of all at once.
float stagger(float form, float delay) {
  float t = clamp(form * 1.7 - delay * 0.7, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

void main() {
  float brain = stagger(uForm.x, aRandom.x) * (1.0 - aLoose);
  float bulb = stagger(uForm.y, aRandom.x) * (1.0 - aLoose);
  if (uStill) {
    brain = uForm.x >= uForm.y ? 1.0 - aLoose : 0.0;
    bulb = 1.0 - aLoose - brain;
  }
  float formed = max(brain, bulb);

  // Loose field: slow drift, nearer particles scroll faster.
  float near = aField.z * 0.5 + 0.5;
  vec3 field = vec3(
    aField.x * (uAspect + 0.5),
    aField.y * 2.1 + aLoose * uScroll * (0.08 + 0.16 * near),
    aLoose > 0.5 ? mix(-0.6, 2.1, near * near) : mix(-1.6, 1.3, near)
  );
  vec4 phase = aRandom * 6.2832;
  field += 0.09 * vec3(
    sin(uTime * 0.21 + phase.x),
    sin(uTime * 0.17 + phase.y),
    cos(uTime * 0.13 + phase.z)
  );

  // The swarm gathers from around its formation and comes apart there, so it
  // never crosses the text; only the few loose ones float over the page.
  if (aLoose < 0.5) {
    vec3 home = uForm.y > 0.0 ? uBulbPlace : uBrainPlace;
    field = vec3(home.xy, 0.0) + (field * vec3(0.55, 0.5, 0.6)) * home.z;
  }

  // Formations breathe a little and turn with time and the pointer.
  float breathe = 1.0 + 0.012 * sin(uTime * 0.9);
  vec3 jitter = 0.012 * sin(vec3(uTime * 0.8) + phase.xyz);
  vec3 brainAt = orient(aBrain * breathe + jitter, uTurn.x + 0.72, uTurn.y);
  vec3 bulbAt = orient(aBulb * breathe + jitter, uTurn.x * 1.6 + uTime * 0.12, uTurn.y);
  vec3 brainNormal = orient(aBrainNormal, uTurn.x + 0.72, uTurn.y);
  vec3 bulbNormal = orient(aBulbNormal, uTurn.x * 1.6 + uTime * 0.12, uTurn.y);
  brainAt = brainAt * uBrainPlace.z + vec3(uBrainPlace.xy, 0.0);
  bulbAt = bulbAt * uBulbPlace.z + vec3(uBulbPlace.xy, 0.0);

  vec3 center = mix(mix(field, brainAt, brain), bulbAt, bulb);
  // Travel along an arc between two places.
  float travel = uStill
    ? 0.0
    : 4.0 * max(formed * (1.0 - formed), bulb * (1.0 - bulb));
  center += travel * 0.22 * vec3(
    sin(phase.y + uTime * 0.6),
    cos(phase.z + uTime * 0.5),
    sin(phase.w + uTime * 0.4)
  );

  // Which shape a particle belongs to: 0 brain, 1 bulb.
  float kind = uForm.y > 0.0 ? clamp(bulb + 1.0 - brain, 0.0, 1.0) : 0.0;
  float facing = mix(brainNormal.z, bulbNormal.z, kind);

  // Coming apart, most of the swarm goes out and the rest drifts away.
  float fieldAlpha = aRandom.w < 0.3 ? 0.5 : 0.0;
  float shapeAlpha = 0.95 * smoothstep(-0.2, 0.5, facing);
  // The bulb is glass: bright at the outline, clear in the middle.
  if (kind > 0.5 && length(aBulb.xz) > 0.2 && aBulb.y > -0.3) {
    shapeAlpha *= mix(1.0, 0.5, smoothstep(0.35, 0.95, facing));
  }
  float alpha = mix(fieldAlpha, shapeAlpha, smoothstep(0.0, 0.45, formed));
  alpha = mix(alpha, 0.42, aLoose) * uVisible;
  if (uStill && aLoose < 0.5) alpha *= max(uForm.x, uForm.y);
  // Too faint to see: no further work and nothing to draw.
  if (alpha < 0.05) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  // Pointer: pushed away from the wake, towards the viewer, and enlarged.
  vec2 seen = center.xy * ${CAMERA.toFixed(1)} / (${CAMERA.toFixed(1)} - center.z);
  float hover = 0.0;
  vec2 push = vec2(0.0);
  for (int i = 0; i < ${TRAIL_LENGTH}; i++) {
    float strength = uTrail[i].z;
    if (strength <= 0.0) continue;
    vec2 away = seen - uTrail[i].xy;
    float reach = strength * exp(-dot(away, away) / 0.05);
    hover += reach;
    push += reach * (normalize(away + 1e-4) * 0.042 + uTrailSpeed[i] * 0.035);
  }
  hover = min(hover, 1.0);
  center.xy += push / max(1.0, length(push) / 0.16);
  center.z += hover * 0.3;

  // Facing away from the viewer: small and faint, so the shape reads as solid.
  float front = smoothstep(-0.1, 0.75, facing);
  float shapeSize = mix(aBrainSize, 0.85, kind)
    * mix(0.42, 1.0, front) * (0.8 + 0.4 * aRandom.y);
  float place = mix(uBrainPlace.z, uBulbPlace.z, kind);
  float size = mix(
    0.007 + 0.011 * aRandom.y * aRandom.y,
    0.0138 * place * shapeSize,
    formed
  );
  size = mix(size, 0.014 + 0.02 * aRandom.z, aLoose) * (1.0 + 1.9 * hover);

  float tumble = uStill ? 0.0 : uTime * (aRandom.z - 0.5);
  float settled = formed * 0.85;
  float yaw = mix(phase.z + tumble, uTurn.x * 0.6 + (aRandom.z - 0.5) * 1.4, settled);
  float roll = mix(phase.w + tumble * 0.7, (aRandom.w - 0.5) * 0.7, settled);
  vec3 corner = aCorner;
  corner.xy = turn(roll + hover * 0.5) * corner.xy;
  corner = orient(corner, yaw + hover * 0.9, 0.25);

  vec3 world = center + corner * size;
  float depth = ${CAMERA.toFixed(1)} - world.z;
  gl_Position = vec4(
    world.x * ${CAMERA.toFixed(1)} / uAspect,
    world.y * ${CAMERA.toFixed(1)},
    0.0,
    depth
  );

  vAlpha = min(1.0, alpha + hover * 0.6 * uVisible);

  vColor = mix(aBrainColor, aBulbColor, bulb);
  vColor = mix(vColor, vec3(0.97, 0.95, 1.0), hover * 0.45);
  vEdge = aEdge;
  float pixels = size * uPixels * ${CAMERA.toFixed(1)} / depth;
  vLine = max(0.42 * uRatio, pixels * 0.06);
  // Large pyramids close to the viewer are out of focus.
  vSoft = 0.6 + aLoose * max(0.0, center.z - 0.3) * pixels * 0.045;
}
`

export const SWARM_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec3 vEdge;
in vec3 vColor;
in float vAlpha;
in float vLine;
in float vSoft;
out vec4 color;

void main() {
  vec3 pixels = vEdge / max(fwidth(vEdge), vec3(1e-5));
  float edge = min(pixels.x, min(pixels.y, pixels.z));
  float line = 1.0 - smoothstep(vLine - vSoft, vLine + vSoft, edge);
  float alpha = line * vAlpha;
  if (alpha < 0.004) discard;
  color = vec4(vColor * alpha, alpha);
}
`

export const SCREEN_VERTEX_SHADER = `#version 300 es
out vec2 vPlace;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vPlace = corner;
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`

/** One direction of a Gaussian blur; two passes make the glow. */
export const BLUR_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vPlace;
uniform sampler2D uImage;
uniform vec2 uStep;
out vec4 color;
void main() {
  vec3 sum = texture(uImage, vPlace).rgb * 0.1964;
  sum += (texture(uImage, vPlace + uStep * 1.41).rgb
    + texture(uImage, vPlace - uStep * 1.41).rgb) * 0.2969;
  sum += (texture(uImage, vPlace + uStep * 3.29).rgb
    + texture(uImage, vPlace - uStep * 3.29).rgb) * 0.0945;
  sum += (texture(uImage, vPlace + uStep * 5.18).rgb
    + texture(uImage, vPlace - uStep * 5.18).rgb) * 0.0104;
  color = vec4(sum, 1.0);
}
`

export const FINISH_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vPlace;
uniform sampler2D uImage;
uniform sampler2D uGlow;
uniform sampler2D uWideGlow;
uniform float uGrain;
out vec4 color;
void main() {
  vec3 light = texture(uImage, vPlace).rgb;
  light += texture(uGlow, vPlace).rgb * 0.3;
  light += texture(uWideGlow, vPlace).rgb * 0.42;
  float grain = fract(
    sin(dot(gl_FragCoord.xy + uGrain, vec2(12.9898, 78.233))) * 43758.5453
  );
  light *= 0.93 + 0.14 * grain;
  // Keep the hue where many lines overlap instead of clipping to yellow.
  light /= max(1.0, max(light.r, max(light.g, light.b)));
  color = vec4(light, 1.0);
}
`
