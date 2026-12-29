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

/** Routes the shader can follow, and the points it knows of each. */
export const MAX_ROUTES = 8
export const ROUTE_POINTS = 16

/** Distance from the viewer to the page, in half screen heights. */
const CAMERA = 3.2

export const SWARM_VERTEX_SHADER = `#version 300 es
precision highp float;

in vec3 aCorner;
in vec3 aEdge;
in vec3 aBear;
in vec3 aNormal;
in vec3 aColor;
in float aSize;
in vec4 aFigure;     // x, y, z and the size of the block in the figure
in vec3 aField;
in float aLoose;
in vec4 aRandom;

uniform float uTime;
uniform float uAspect;
uniform float uPixels;     // half the screen height in device pixels
uniform float uRatio;      // device pixels per CSS pixel
uniform float uScroll;     // screens scrolled
uniform vec3 uForm;        // how complete the bear, the routes and the figure are
uniform vec3 uBearPlace;   // x, y, size
uniform vec3 uFigurePlace;
uniform int uRouteCount;
uniform vec2 uRoutes[${MAX_ROUTES * ROUTE_POINTS}];
uniform vec2 uTurn;        // yaw and pitch
uniform bool uStill;
uniform sampler2D uQuiet;  // where the page has text, from its top to its end
uniform vec2 uQuietSpan;   // screens that this picture covers, each way
uniform int uTrailCount;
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

// Particles leave and arrive one after another instead of all at once: those
// with the longest delay leave first and arrive last.
float stagger(float form, float delay) {
  float t = clamp(form * 1.7 - delay * 0.7, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

// A place on the block's own route, spread a little to its sides.
vec3 followRoute(float along) {
  int route = int(aRandom.y * float(uRouteCount)) * ${ROUTE_POINTS};
  float place = along * ${(ROUTE_POINTS - 1).toFixed(1)};
  int point = min(int(place), ${ROUTE_POINTS - 2});
  vec2 from = uRoutes[route + point];
  vec2 to = uRoutes[route + point + 1];
  vec2 way = normalize(to - from + 1e-5);
  float side = (fract(aRandom.x * 7.0) - 0.5) * 0.016 * sin(along * 3.1416);
  return vec3(mix(from, to, place - float(point)) + vec2(-way.y, way.x) * side, 0.0);
}

void main() {
  // How much each formation holds the block: the bear, a route, the figure.
  // A formation comes apart in order, not everywhere at once: the bear from
  // its chin up, the figure from its last letter back.
  vec3 hold = vec3(
    stagger(uForm.x, mix(0.5 - aBear.y * 0.45, aRandom.x, 0.25)),
    uRouteCount > 0 ? stagger(uForm.y, aRandom.x) : 0.0,
    stagger(uForm.z, mix(aFigure.x * 0.5 + 0.5, aRandom.x, 0.25))
  );
  if (uStill) {
    float strongest = max(uForm.x, max(uForm.y, uForm.z));
    hold = strongest <= 0.0 ? vec3(0.0)
      : uForm.x == strongest ? vec3(1.0, 0.0, 0.0)
      : uForm.y == strongest ? vec3(0.0, 1.0, 0.0)
      : vec3(0.0, 0.0, 1.0);
  }
  hold *= 1.0 - aLoose;
  hold /= max(1.0, hold.x + hold.y + hold.z);
  float formed = hold.x + hold.y + hold.z;
  float loose = 1.0 - formed;

  // Burst: all over the screen at every depth, drifting slowly. Nearer blocks
  // scroll faster and come back at the other edge.
  float near = aField.z * 0.5 + 0.5;
  near *= near;
  float depthAt = mix(-1.5, 1.7, near);
  vec4 phase = aRandom * 6.2832;
  vec2 spread = vec2(
    aField.x * (uAspect + 0.1),
    mod(aField.y * 1.15 + uScroll * (0.12 + 0.5 * near) + 1.15, 2.3) - 1.15
  );
  spread += 0.05 * sin(vec2(uTime * 0.21, uTime * 0.17) + phase.xy);
  // They follow the turn of the bear, the near ones more than the far ones,
  // so that the whole scene moves as one.
  spread += uTurn * (0.08 + 0.5 * near);
  vec3 field = vec3(
    spread * (${CAMERA.toFixed(1)} - depthAt) / ${CAMERA.toFixed(1)},
    depthAt
  );

  // The bear breathes a little and turns with time and the pointer; its head
  // leans to one side, as in the mark.
  // The blocks keep their distances: a slow wave runs over the surface instead
  // of each block trembling by itself. A block that arrives swings in.
  float wave = 0.011 * sin(uTime * 0.9 + aBear.y * 3.1 + aBear.x * 2.2);
  float swing = uStill ? 0.0
    : 0.22 * sin(hold.x * 9.42) * (1.0 - hold.x) * (1.0 - hold.x);
  vec3 bearAt = aBear + aNormal * (wave + swing);
  vec3 normal = aNormal;
  bearAt.xy = turn(0.12) * bearAt.xy;
  normal.xy = turn(0.12) * normal.xy;
  bearAt = orient(bearAt, uTurn.x, uTurn.y);
  float facing = orient(normal, uTurn.x, uTurn.y).z;
  bearAt = bearAt * uBearPlace.z + vec3(uBearPlace.xy, 0.0);

  // Requests on their way to a model, each at its own pace.
  float along = fract(aRandom.z + uTime * (0.07 + 0.09 * aRandom.w));
  vec3 routeAt = uRouteCount > 0 ? followRoute(along) : bearAt;

  vec3 figureAt = orient(aFigure.xyz, uTurn.x * 0.8, uTurn.y * 0.8);
  figureAt = figureAt * uFigurePlace.z + vec3(uFigurePlace.xy, 0.0);

  vec3 center = field * loose
    + bearAt * hold.x + routeAt * hold.y + figureAt * hold.z;
  // Coming apart is a burst: out from the middle and towards the viewer.
  float burst = uStill ? 0.0 : 4.0 * formed * loose * (1.0 - aLoose);
  center.z += burst * aRandom.y * 0.9;
  center.xy += burst * 0.3 * vec2(cos(phase.w), sin(phase.w)) * aRandom.z;

  // In a burst and on the routes some of the blocks go out: fewer say more.
  float traveller = aRandom.w < 0.1 ? 1.0 : 0.0;
  // A burst is a background: few blocks and faint ones, fewer still on a
  // narrow screen, so that the text in front of them stays easy to read.
  float scattered = aRandom.w < clamp(0.125 * uAspect, 0.12, 0.22) ? 1.0 : 0.0;
  float ends = smoothstep(0.0, 0.06, along) * smoothstep(1.0, 0.94, along);
  float alpha = loose * max(aLoose * 0.3, scattered * mix(0.16, 0.42, near))
    + hold.x * 0.95 * smoothstep(-0.2, 0.4, facing)
    + hold.y * 0.95 * traveller * ends
    + hold.z * 0.95;
  if (uStill && aLoose < 0.5) alpha *= max(uForm.x, max(uForm.y, uForm.z));

  // Blocks that are not in their place in a formation fade where the page has
  // text: those lying about, and those flying apart or together.
  vec2 seen = center.xy * ${CAMERA.toFixed(1)} / (${CAMERA.toFixed(1)} - center.z);
  vec2 onPage = vec2(seen.x / (2.0 * uAspect) + 0.5, (1.0 - seen.y) * 0.5 + uScroll);
  float quiet = textureLod(uQuiet, onPage / uQuietSpan, 0.0).r;
  float adrift = min(1.0, loose + 4.0 * formed * loose);
  alpha *= 1.0 - 0.9 * quiet * adrift;
  // Too faint to see: no further work and nothing to draw.
  if (alpha < 0.05) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  // Pointer: pushed away from the wake, towards the viewer, and enlarged.
  float hover = 0.0;
  vec2 push = vec2(0.0);
  for (int i = 0; i < ${TRAIL_LENGTH}; i++) {
    if (i >= uTrailCount) break;
    float strength = uTrail[i].z;
    vec2 away = seen - uTrail[i].xy;
    float reach = strength * exp(-dot(away, away) / 0.05);
    hover += reach;
    push += reach * (normalize(away + 1e-4) * 0.042 + uTrailSpeed[i] * 0.035);
  }
  hover = min(hover, 1.0);
  center.xy += push / max(1.0, length(push) / 0.16);
  center.z += hover * 0.3;

  // Facing away from the viewer: small and faint, so the bear reads as solid.
  float front = smoothstep(-0.1, 0.75, facing);
  float varied = aRandom.y * aRandom.y;
  float size = loose * (0.006 + 0.02 * varied * aRandom.y)
    + hold.x * 0.026 * uBearPlace.z * aSize * mix(0.45, 1.0, front)
    + hold.y * 0.0095
    + hold.z * 0.026 * uFigurePlace.z * aFigure.w;
  size = mix(size, 0.014 + 0.02 * aRandom.z, aLoose) * (1.0 + 1.6 * hover);

  float tumble = uStill ? 0.0 : uTime * (aRandom.z - 0.5) * 0.5;
  // In a formation the blocks point the same way, turning a little from one
  // neighbour to the next.
  float settled = hold.x + hold.z;
  float lean = sin(aBear.x * 2.4 + aBear.y * 1.7) * hold.x
    + sin(aFigure.x * 5.0 + aFigure.y * 3.0) * hold.z;
  float yaw = mix(phase.z + tumble, uTurn.x * 0.6 + lean * 0.35 + (aRandom.z - 0.5) * 0.3, settled);
  float roll = mix(phase.w + tumble * 0.7, lean * 0.3 + (aRandom.w - 0.5) * 0.16, settled);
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

  vAlpha = min(1.0, alpha + hover * 0.6);

  // Away from the bear the dark blocks of its screen light up. The figure is
  // lit as the bear is: white at its upper left, over violet to a deep violet
  // at its lower right, with a band of amber in the shade.
  // Adrift they are a background, darker than any formation.
  vec3 lit = max(aColor, vec3(0.5, 0.32, 0.9)) * mix(0.68, 1.0, hold.y);
  float shine = aFigure.y * 1.9 - aFigure.x * 0.5
    + 0.1 * sin(aFigure.x * 9.0 + aFigure.y * 4.0);
  vec3 figure = mix(vec3(0.36, 0.2, 0.9), vec3(0.5, 0.32, 1.0), smoothstep(-0.5, -0.4, shine));
  figure = mix(figure, vec3(0.78, 0.69, 1.0), smoothstep(-0.12, -0.02, shine));
  figure = mix(figure, vec3(0.97, 0.96, 1.0), smoothstep(0.22, 0.32, shine));
  if (shine < -0.52 && shine > -0.68) figure = vec3(1.0, 0.72, 0.16);
  vColor = aColor * hold.x + lit * (loose + hold.y) + figure * hold.z;
  vColor = mix(vColor, vec3(0.97, 0.95, 1.0), hover * 0.45);
  vEdge = aEdge;
  float pixels = size * uPixels * ${CAMERA.toFixed(1)} / depth;
  vLine = max(0.5 * uRatio, pixels * 0.095);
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
precision mediump float;
in highp vec2 vPlace;
uniform sampler2D uImage;
uniform sampler2D uGlow;
uniform float uGrain;      // device pixels between the dots of the ground
out vec4 color;
void main() {
  vec3 light = texture(uImage, vPlace).rgb;
  // A little glow softens the lines. No haze: between the blocks it is dark.
  light += texture(uGlow, vPlace).rgb * 0.22;
  // Keep the hue where many lines overlap instead of clipping to yellow.
  light /= max(1.0, max(light.r, max(light.g, light.b)));
  // The ground is not flat black: faint dots, as on printed paper.
  vec2 cell = fract(gl_FragCoord.xy / uGrain) - 0.5;
  light += vec3(0.03, 0.028, 0.042) * smoothstep(0.3, 0.1, length(cell));
  color = vec4(light, 1.0);
}
`
