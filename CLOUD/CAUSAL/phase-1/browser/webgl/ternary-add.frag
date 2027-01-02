#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uA;
uniform sampler2D uB;
uniform int uCount;
out vec4 outValue;
// Inputs are encoded as exact float values -1, 0, +1 in the red channel.
// Output red is saturating ternary sum clamp(a+b, -1, +1).
void main() {
  int i = int(gl_FragCoord.x);
  if (i >= uCount) { outValue = vec4(0.0); return; }
  ivec2 p = ivec2(i, 0);
  float a = texelFetch(uA, p, 0).r;
  float b = texelFetch(uB, p, 0).r;
  outValue = vec4(clamp(a + b, -1.0, 1.0), 0.0, 0.0, 1.0);
}