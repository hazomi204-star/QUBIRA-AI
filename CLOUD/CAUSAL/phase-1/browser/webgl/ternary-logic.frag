#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uA;
uniform sampler2D uB;
uniform int uCount;
out vec4 outValue;
// Consensus: equal inputs retain their value; zero yields to nonzero;
// opposing nonzero inputs resolve to neutral with conflict flag in green.
void main() {
  int i = int(gl_FragCoord.x);
  if (i >= uCount) { outValue = vec4(0.0); return; }
  ivec2 p = ivec2(i, 0);
  float a = texelFetch(uA, p, 0).r;
  float b = texelFetch(uB, p, 0).r;
  bool conflict = (a == -b && a != 0.0);
  float consensus = conflict ? 0.0 : (a == 0.0 ? b : (b == 0.0 ? a : a));
  outValue = vec4(consensus, conflict ? 1.0 : 0.0, 0.0, 1.0);
}